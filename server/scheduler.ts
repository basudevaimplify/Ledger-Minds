import cron from "node-cron";
import { storage } from "./storage";
import { db } from "./db";
import { eq } from "drizzle-orm";
import type { InsertNotification, User } from "@shared/schema";
import { userRoles, roles } from "@shared/schema";

interface JobDefinition {
  name: string;
  schedule: string;
  description: string;
  handler: () => Promise<void>;
}

interface UserWithRoles extends User {
  roleNames: string[];
}

async function getUsersWithRoles(): Promise<UserWithRoles[]> {
  const allUsers = await storage.getUsers();
  
  const allUserRoles = await db.select({
    userId: userRoles.userId,
    roleName: roles.name,
  })
    .from(userRoles)
    .innerJoin(roles, eq(userRoles.roleId, roles.id));
  
  const rolesByUserId = new Map<string, string[]>();
  for (const ur of allUserRoles) {
    const existing = rolesByUserId.get(ur.userId) || [];
    existing.push(ur.roleName);
    rolesByUserId.set(ur.userId, existing);
  }
  
  return allUsers.map((user) => ({
    ...user,
    roleNames: rolesByUserId.get(user.id) || [],
  }));
}

const JOBS: JobDefinition[] = [
  {
    name: "check_overdue_invoices",
    schedule: "0 8 * * *", // Daily at 8 AM
    description: "Check for overdue invoices and create notifications",
    handler: checkOverdueInvoices,
  },
  {
    name: "check_pending_approvals",
    schedule: "0 9 * * *", // Daily at 9 AM
    description: "Check for pending approval requests and send reminders",
    handler: checkPendingApprovals,
  },
  {
    name: "check_compliance_deadlines",
    schedule: "0 7 * * *", // Daily at 7 AM
    description: "Check for upcoming compliance deadlines",
    handler: checkComplianceDeadlines,
  },
  {
    name: "check_close_task_deadlines",
    schedule: "0 10 * * *", // Daily at 10 AM
    description: "Check for overdue or upcoming close tasks",
    handler: checkCloseTaskDeadlines,
  },
  {
    name: "auto_match_reconciliation",
    schedule: "0 2 * * *", // Daily at 2 AM
    description: "Run automatic bank reconciliation matching",
    handler: autoMatchReconciliation,
  },
  {
    name: "check_budget_variances",
    schedule: "0 6 * * 1", // Weekly on Monday at 6 AM
    description: "Check for significant budget variances",
    handler: checkBudgetVariances,
  },
  {
    name: "detect_self_transfers",
    schedule: "30 2 * * *", // Daily at 2:30 AM (after auto-match)
    description: "Detect and pair self-transfers between company accounts",
    handler: detectSelfTransfers,
  },
  {
    name: "auto_categorize_tax",
    schedule: "0 3 * * *", // Daily at 3 AM
    description: "Auto-categorize bank transactions for TDS/GST compliance",
    handler: autoCategorizeTax,
  },
];

function filterByRoles(users: UserWithRoles[], allowedRoles: string[]): UserWithRoles[] {
  return users.filter((u) => 
    u.roleNames.some((role) => allowedRoles.includes(role))
  );
}

async function checkOverdueInvoices() {
  console.log("[Scheduler] Running check_overdue_invoices job");
  
  const invoices = await storage.getInvoices();
  const today = new Date();
  const overdueInvoices = invoices.filter((inv) => {
    if (inv.status !== "sent" && inv.status !== "overdue") return false;
    const dueDate = new Date(inv.dueDate);
    return dueDate < today;
  });

  const users = await getUsersWithRoles();
  const financeAdmins = filterByRoles(users, ["finance_admin", "finance_approver"]);

  for (const invoice of overdueInvoices) {
    const daysOverdue = Math.floor(
      (today.getTime() - new Date(invoice.dueDate).getTime()) / (1000 * 60 * 60 * 24)
    );

    await storage.updateInvoice(invoice.id, { status: "overdue" });

    for (const admin of financeAdmins) {
      const notification: InsertNotification = {
        userId: admin.id,
        type: "overdue_invoice",
        title: `Invoice ${invoice.invoiceNumber} is ${daysOverdue} days overdue`,
        message: `Invoice for $${invoice.totalAmount} is past due. Consider sending a reminder.`,
        priority: daysOverdue > 30 ? "urgent" : daysOverdue > 14 ? "high" : "normal",
        entityType: "invoice",
        entityId: invoice.id,
        actionUrl: `/ar`,
      };
      await storage.createNotification(notification);
    }
  }
  
  console.log(`[Scheduler] Processed ${overdueInvoices.length} overdue invoices`);
}

async function checkPendingApprovals() {
  console.log("[Scheduler] Running check_pending_approvals job");
  
  const approvals = await storage.getApprovalRequests();
  const pendingApprovals = approvals.filter((a) => a.status === "pending");
  const today = new Date();

  for (const approval of pendingApprovals) {
    const hoursOld = Math.floor(
      (today.getTime() - new Date(approval.requestedAt).getTime()) / (1000 * 60 * 60)
    );

    if (hoursOld > 24 && approval.approverId) {
      const notification: InsertNotification = {
        userId: approval.approverId,
        type: "approval_pending",
        title: `Approval request pending for ${hoursOld} hours`,
        message: `${approval.entityType} #${approval.entityId} needs your approval.`,
        priority: hoursOld > 72 ? "urgent" : hoursOld > 48 ? "high" : "normal",
        entityType: "approval",
        entityId: approval.id,
        actionUrl: `/approvals`,
      };
      await storage.createNotification(notification);
    }
  }
  
  console.log(`[Scheduler] Processed ${pendingApprovals.length} pending approvals`);
}

async function checkComplianceDeadlines() {
  console.log("[Scheduler] Running check_compliance_deadlines job");
  
  const items = await storage.getComplianceItems();
  const today = new Date();

  const users = await getUsersWithRoles();
  const financeAdmins = filterByRoles(users, ["finance_admin", "platform_admin"]);

  for (const item of items) {
    if (item.status === "completed" || item.status === "not_applicable") continue;
    if (!item.dueDate) continue;

    const dueDate = new Date(item.dueDate);
    const daysUntilDue = Math.floor(
      (dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
    );

    if (daysUntilDue <= 0 || daysUntilDue <= (item.reminderDays || 7)) {
      for (const admin of financeAdmins) {
        const notification: InsertNotification = {
          userId: admin.id,
          type: "compliance_due",
          title: daysUntilDue <= 0 
            ? `Compliance item "${item.name}" is overdue!` 
            : `Compliance item "${item.name}" due in ${daysUntilDue} days`,
          message: item.description || `Filing deadline approaching for ${item.name}`,
          priority: daysUntilDue <= 0 ? "urgent" : daysUntilDue <= 3 ? "high" : "normal",
          entityType: "compliance",
          entityId: item.id,
          actionUrl: `/compliance`,
        };
        await storage.createNotification(notification);
      }
    }
  }
  
  console.log("[Scheduler] Completed compliance deadline check");
}

async function checkCloseTaskDeadlines() {
  console.log("[Scheduler] Running check_close_task_deadlines job");
  
  const cycles = await storage.getCloseCycles();
  const activeCycles = cycles.filter((c) => c.status === "in_progress");
  const today = new Date();

  const users = await getUsersWithRoles();
  const financeAdmins = filterByRoles(users, ["finance_admin", "finance_approver"]);

  for (const cycle of activeCycles) {
    const tasks = await storage.getCloseTasks(cycle.id);
    
    for (const task of tasks) {
      if (task.status === "completed" || !task.dueDate) continue;

      const dueDate = new Date(task.dueDate);
      const daysUntilDue = Math.floor(
        (dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
      );

      if (daysUntilDue <= 2 || daysUntilDue <= 0) {
        const assigneeId = task.assigneeId || financeAdmins[0]?.id;
        if (assigneeId) {
          const notification: InsertNotification = {
            userId: assigneeId,
            type: "close_task_due",
            title: daysUntilDue <= 0 
              ? `Close task "${task.name}" is overdue!` 
              : `Close task "${task.name}" due in ${daysUntilDue} days`,
            message: `Period close task for ${cycle.name} needs attention.`,
            priority: daysUntilDue <= 0 ? "urgent" : "high",
            entityType: "close_task",
            entityId: task.id,
            actionUrl: `/close`,
          };
          await storage.createNotification(notification);
        }
      }
    }
  }
  
  console.log("[Scheduler] Completed close task deadline check");
}

async function autoMatchReconciliation() {
  console.log("[Scheduler] Running auto_match_reconciliation job");
  
  const transactions = await storage.getBankTransactions();
  const unmatchedTransactions = transactions.filter(
    (t) => t.matchStatus === "unmatched"
  );

  let matchCount = 0;
  
  for (const txn of unmatchedTransactions) {
    const payments = await storage.getPayments();
    
    for (const payment of payments) {
      if (payment.status !== "completed") continue;
      
      const txnAmount = Math.abs(parseFloat(txn.amount));
      const paymentAmount = parseFloat(payment.amount);
      
      if (Math.abs(txnAmount - paymentAmount) < 0.01) {
        const txnDate = new Date(txn.transactionDate);
        const paymentDate = new Date(payment.paymentDate);
        const dateDiff = Math.abs(txnDate.getTime() - paymentDate.getTime());
        const daysDiff = dateDiff / (1000 * 60 * 60 * 24);
        
        if (daysDiff <= 5) {
          await storage.updateBankTransaction(txn.id, {
            matchStatus: "matched",
            matchedPaymentId: payment.id,
          });
          matchCount++;
          break;
        }
      }
    }
  }

  const users = await getUsersWithRoles();
  const financeAdmins = filterByRoles(users, ["finance_admin"]);
  
  if (matchCount > 0) {
    for (const admin of financeAdmins) {
      const notification: InsertNotification = {
        userId: admin.id,
        type: "reconciliation_pending",
        title: `Auto-matched ${matchCount} transactions`,
        message: `${matchCount} bank transactions were auto-matched overnight. Please review.`,
        priority: "normal",
        entityType: "reconciliation",
        entityId: null,
        actionUrl: "/reconciliation",
      };
      await storage.createNotification(notification);
    }
  }
  
  console.log(`[Scheduler] Auto-matched ${matchCount} transactions`);
}

async function checkBudgetVariances() {
  console.log("[Scheduler] Running check_budget_variances job");
  
  const budgets = await storage.getBudgets();
  const users = await getUsersWithRoles();
  const financeAdmins = filterByRoles(users, ["finance_admin", "leadership"]);

  for (const budget of budgets) {
    if (!budget.actualAmount) continue;
    
    const budgetedAmount = parseFloat(budget.budgetAmount);
    const actualAmount = parseFloat(budget.actualAmount);
    const variance = actualAmount - budgetedAmount;
    const variancePercent = (variance / budgetedAmount) * 100;

    if (Math.abs(variancePercent) > 10) {
      for (const admin of financeAdmins) {
        const notification: InsertNotification = {
          userId: admin.id,
          type: "variance_alert",
          title: `Significant variance in ${budget.name}`,
          message: `${budget.name} is ${variancePercent > 0 ? "over" : "under"} budget by ${Math.abs(variancePercent).toFixed(1)}%`,
          priority: Math.abs(variancePercent) > 25 ? "high" : "normal",
          entityType: "budget",
          entityId: budget.id,
          actionUrl: "/budgets",
        };
        await storage.createNotification(notification);
      }
    }
  }
  
  console.log("[Scheduler] Completed budget variance check");
}

async function detectSelfTransfers() {
  console.log("[Scheduler] Running detect_self_transfers job");
  
  try {
    const { runSelfTransferDetection } = await import("./bookkeeping-automation");
    const result = await runSelfTransferDetection();
    
    if (result.pairsMade > 0) {
      const users = await getUsersWithRoles();
      const financeAdmins = filterByRoles(users, ["finance_admin"]);
      
      for (const admin of financeAdmins) {
        const notification: InsertNotification = {
          userId: admin.id,
          type: "reconciliation_pending",
          title: `${result.pairsMade} self-transfers detected`,
          message: `Found ${result.pairsFound} potential self-transfers, auto-paired ${result.pairsMade} high-confidence matches.`,
          priority: "normal",
          entityType: "system",
          entityId: 0,
          actionUrl: "/reconciliation",
        };
        await storage.createNotification(notification);
      }
    }
    
    console.log(`[Scheduler] Self-transfer detection complete: ${result.pairsFound} found, ${result.pairsMade} paired`);
  } catch (error) {
    console.error("[Scheduler] Self-transfer detection error:", error);
    throw error;
  }
}

async function autoCategorizeTax() {
  console.log("[Scheduler] Running auto_categorize_tax job");
  
  try {
    const { autoCategorizeTaxTransactions } = await import("./bookkeeping-automation");
    const result = await autoCategorizeTaxTransactions();
    
    if (result.categorized > 0 || result.suggestions.length > 0) {
      const users = await getUsersWithRoles();
      const financeAdmins = filterByRoles(users, ["finance_admin"]);
      
      for (const admin of financeAdmins) {
        const notification: InsertNotification = {
          userId: admin.id,
          type: "compliance_due",
          title: `Tax categorization: ${result.categorized} auto-applied`,
          message: `Auto-categorized ${result.categorized} transactions. ${result.suggestions.length} pending review for TDS/GST compliance.`,
          priority: result.suggestions.length > 10 ? "high" : "normal",
          entityType: "system",
          entityId: 0,
          actionUrl: "/reconciliation",
        };
        await storage.createNotification(notification);
      }
    }
    
    console.log(`[Scheduler] Tax categorization complete: ${result.categorized} auto-categorized, ${result.suggestions.length} suggestions`);
  } catch (error) {
    console.error("[Scheduler] Tax categorization error:", error);
    throw error;
  }
}

async function initializeJobsInDatabase() {
  for (const job of JOBS) {
    const existing = await storage.getScheduledJobByName(job.name);
    if (!existing) {
      await storage.createScheduledJob({
        jobName: job.name,
        schedule: job.schedule,
        isEnabled: true,
        status: "active",
      });
      console.log(`[Scheduler] Registered job: ${job.name}`);
    }
  }
}

export async function initScheduler() {
  console.log("[Scheduler] Initializing background job scheduler...");
  
  await initializeJobsInDatabase();

  for (const job of JOBS) {
    cron.schedule(job.schedule, async () => {
      const dbJob = await storage.getScheduledJobByName(job.name);
      if (!dbJob?.isEnabled) {
        console.log(`[Scheduler] Skipping disabled job: ${job.name}`);
        return;
      }
      
      console.log(`[Scheduler] Starting job: ${job.name}`);
      
      try {
        await storage.updateScheduledJob(job.name, { status: "running" });
        await job.handler();
        await storage.recordJobRun(job.name, "success");
        console.log(`[Scheduler] Completed job: ${job.name}`);
      } catch (error) {
        console.error(`[Scheduler] Job ${job.name} failed:`, error);
        await storage.recordJobRun(
          job.name, 
          "failed", 
          error instanceof Error ? error.message : String(error)
        );
      }
    });

    console.log(`[Scheduler] Scheduled job: ${job.name} (${job.schedule})`);
  }

  console.log("[Scheduler] Background job scheduler initialized");
}

export async function runJobManually(jobName: string): Promise<{ success: boolean; error?: string }> {
  const job = JOBS.find((j) => j.name === jobName);
  if (!job) {
    return { success: false, error: `Job not found: ${jobName}` };
  }

  try {
    await storage.updateScheduledJob(jobName, { status: "running" });
    await job.handler();
    await storage.recordJobRun(jobName, "success");
    return { success: true };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    await storage.recordJobRun(jobName, "failed", errorMessage);
    return { success: false, error: errorMessage };
  }
}

export function getJobDefinitions() {
  return JOBS.map(({ name, schedule, description }) => ({ name, schedule, description }));
}
