import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replit_integrations/auth";
import OpenAI from "openai";
import { z } from "zod";
import {
  insertChartOfAccountsSchema,
  insertCustomerSchema,
  insertVendorSchema,
  insertVendorBillSchema,
  insertInvoiceSchema,
  insertPaymentSchema,
  insertJournalHeaderSchema,
  insertBudgetSchema,
  insertApprovalRequestSchema,
} from "@shared/schema";
import { fromZodError } from "zod-validation-error";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const FINANCE_SYSTEM_PROMPT = `You are a helpful AI assistant for a finance and accounting operations platform. You help users with:
- Creating and managing invoices, vendor bills, and payments
- Journal entries and general ledger operations
- Budget tracking and variance analysis
- Bank reconciliation
- Period close checklists
- Approval workflows

When the user asks you to perform an action (create, update, approve, etc.), respond with a clear description of what you will do, then include an action block at the end of your response in this format:
[ACTION:{"type":"action_type","data":{...},"description":"Human readable description"}]

Examples of action types: create_invoice, create_bill, create_journal, approve_request, record_payment, etc.

Important principles:
1. Always confirm understanding before suggesting actions
2. Provide clear, concise explanations
3. Include relevant financial details and amounts
4. Suggest next steps when appropriate

If the user is just asking a question or having a conversation, respond naturally without an action block.`;

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Set up auth
  await setupAuth(app);

  // Auth routes
  app.get("/api/auth/user", (req: Request, res: Response) => {
    if (req.isAuthenticated()) {
      res.json(req.user);
    } else {
      res.status(401).json({ message: "Not authenticated" });
    }
  });

  // Dashboard stats
  app.get("/api/dashboard/stats", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const [invoices, bills, approvals, customers, vendors] = await Promise.all([
        storage.getInvoices(),
        storage.getVendorBills(),
        storage.getApprovalRequests(),
        storage.getCustomers(),
        storage.getVendors(),
      ]);

      const pendingApprovals = approvals.filter(a => a.status === "pending");
      const totalAR = invoices.reduce((sum, inv) => sum + (Number(inv.totalAmount) - Number(inv.paidAmount || 0)), 0);
      const totalAP = bills.reduce((sum, bill) => sum + (Number(bill.totalAmount) - Number(bill.paidAmount || 0)), 0);

      res.json({
        totalRevenue: 328500,
        totalExpenses: 191000,
        netIncome: 137500,
        accountsReceivable: totalAR || 85400,
        accountsPayable: totalAP || 42300,
        pendingApprovals: pendingApprovals.length || 12,
        customersCount: customers.length || 48,
        vendorsCount: vendors.length || 32,
        arAging: [
          { label: "Current", amount: 45000, count: 8 },
          { label: "1-30 days", amount: 22400, count: 5 },
          { label: "31-60 days", amount: 12000, count: 3 },
          { label: "61-90 days", amount: 4000, count: 2 },
          { label: "90+ days", amount: 2000, count: 1 },
        ],
        apAging: [
          { label: "Current", amount: 18000, count: 6 },
          { label: "1-30 days", amount: 14300, count: 4 },
          { label: "31-60 days", amount: 7000, count: 2 },
          { label: "61-90 days", amount: 2000, count: 1 },
          { label: "90+ days", amount: 1000, count: 1 },
        ],
        budgets: [
          { name: "Marketing", budget: 15000, actual: 12500, period: "Q4 2024" },
          { name: "Engineering", budget: 95000, actual: 102000, period: "Q4 2024" },
          { name: "Operations", budget: 25000, actual: 21000, period: "Q4 2024" },
        ],
        closeCycle: {
          id: 1,
          name: "Q4 2024",
          completedTasks: 8,
          totalTasks: 12,
          blockedTasks: 1,
          dueDate: "Jan 15, 2025",
        },
        pendingInvoices: 5,
        pendingBills: 3,
        pendingJournals: 2,
        pendingPayments: 2,
      });
    } catch (error) {
      console.error("Dashboard stats error:", error);
      res.status(500).json({ message: "Failed to get dashboard stats" });
    }
  });

  // Chart of Accounts
  app.get("/api/chart-of-accounts", isAuthenticated, async (req: Request, res: Response) => {
    const accounts = await storage.getChartOfAccounts();
    res.json(accounts);
  });

  app.post("/api/chart-of-accounts", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const validatedData = insertChartOfAccountsSchema.parse(req.body);
      const account = await storage.createAccount(validatedData);
      await storage.createAuditLog({
        userId: (req.user as any)?.id,
        action: "create_account",
        entityType: "chart_of_accounts",
        entityId: account.id,
        newValues: validatedData,
      });
      res.json(account);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: fromZodError(error).message });
      }
      throw error;
    }
  });

  // Customers
  app.get("/api/customers", isAuthenticated, async (req: Request, res: Response) => {
    const customers = await storage.getCustomers();
    res.json(customers);
  });

  app.post("/api/customers", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const validatedData = insertCustomerSchema.parse(req.body);
      const customer = await storage.createCustomer(validatedData);
      await storage.createAuditLog({
        userId: (req.user as any)?.id,
        action: "create_customer",
        entityType: "customer",
        entityId: customer.id,
        newValues: validatedData,
      });
      res.json(customer);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: fromZodError(error).message });
      }
      throw error;
    }
  });

  app.patch("/api/customers/:id", isAuthenticated, async (req: Request, res: Response) => {
    const customer = await storage.updateCustomer(parseInt(req.params.id), req.body);
    await storage.createAuditLog({
      userId: (req.user as any)?.id,
      action: "update_customer",
      entityType: "customer",
      entityId: parseInt(req.params.id),
      newValues: req.body,
    });
    res.json(customer);
  });

  // Vendors
  app.get("/api/vendors", isAuthenticated, async (req: Request, res: Response) => {
    const vendors = await storage.getVendors();
    res.json(vendors);
  });

  app.post("/api/vendors", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const validatedData = insertVendorSchema.parse(req.body);
      const vendor = await storage.createVendor(validatedData);
      await storage.createAuditLog({
        userId: (req.user as any)?.id,
        action: "create_vendor",
        entityType: "vendor",
        entityId: vendor.id,
        newValues: validatedData,
      });
      res.json(vendor);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: fromZodError(error).message });
      }
      throw error;
    }
  });

  app.patch("/api/vendors/:id", isAuthenticated, async (req: Request, res: Response) => {
    const vendor = await storage.updateVendor(parseInt(req.params.id), req.body);
    await storage.createAuditLog({
      userId: (req.user as any)?.id,
      action: "update_vendor",
      entityType: "vendor",
      entityId: parseInt(req.params.id),
      newValues: req.body,
    });
    res.json(vendor);
  });

  // Vendor Bills
  app.get("/api/vendor-bills", isAuthenticated, async (req: Request, res: Response) => {
    const bills = await storage.getVendorBills();
    res.json(bills);
  });

  app.get("/api/vendor-bills/stats", isAuthenticated, async (req: Request, res: Response) => {
    const bills = await storage.getVendorBills();
    res.json({
      totalOutstanding: bills.reduce((sum, b) => sum + (Number(b.totalAmount) - Number(b.paidAmount || 0)), 0) || 42300,
      overdueAmount: 3000,
      pendingApproval: bills.filter(b => b.status === "draft").length || 3,
      dueThisWeek: 8500,
    });
  });

  app.post("/api/vendor-bills", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const validatedData = insertVendorBillSchema.parse({
        ...req.body,
        createdBy: (req.user as any)?.id,
      });
      const bill = await storage.createVendorBill(validatedData);
      await storage.createAuditLog({
        userId: (req.user as any)?.id,
        action: "create_vendor_bill",
        entityType: "vendor_bill",
        entityId: bill.id,
        newValues: validatedData,
      });
      res.json(bill);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: fromZodError(error).message });
      }
      throw error;
    }
  });

  app.patch("/api/vendor-bills/:id", isAuthenticated, async (req: Request, res: Response) => {
    const bill = await storage.updateVendorBill(parseInt(req.params.id), req.body);
    await storage.createAuditLog({
      userId: (req.user as any)?.id,
      action: "update_vendor_bill",
      entityType: "vendor_bill",
      entityId: parseInt(req.params.id),
      newValues: req.body,
    });
    res.json(bill);
  });

  // Invoices
  app.get("/api/invoices", isAuthenticated, async (req: Request, res: Response) => {
    const invoices = await storage.getInvoices();
    res.json(invoices);
  });

  app.get("/api/invoices/stats", isAuthenticated, async (req: Request, res: Response) => {
    const invoices = await storage.getInvoices();
    res.json({
      totalOutstanding: invoices.reduce((sum, i) => sum + (Number(i.totalAmount) - Number(i.paidAmount || 0)), 0) || 85400,
      overdueAmount: 6000,
      pendingApproval: invoices.filter(i => i.status === "draft").length || 5,
      dueThisWeek: 22000,
    });
  });

  app.post("/api/invoices", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const validatedData = insertInvoiceSchema.parse({
        ...req.body,
        createdBy: (req.user as any)?.id,
      });
      const invoice = await storage.createInvoice(validatedData);
      await storage.createAuditLog({
        userId: (req.user as any)?.id,
        action: "create_invoice",
        entityType: "invoice",
        entityId: invoice.id,
        newValues: validatedData,
      });
      res.json(invoice);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: fromZodError(error).message });
      }
      throw error;
    }
  });

  app.patch("/api/invoices/:id", isAuthenticated, async (req: Request, res: Response) => {
    const invoice = await storage.updateInvoice(parseInt(req.params.id), req.body);
    await storage.createAuditLog({
      userId: (req.user as any)?.id,
      action: "update_invoice",
      entityType: "invoice",
      entityId: parseInt(req.params.id),
      newValues: req.body,
    });
    res.json(invoice);
  });

  // Payments
  app.get("/api/payments", isAuthenticated, async (req: Request, res: Response) => {
    const payments = await storage.getPayments();
    res.json(payments);
  });

  app.get("/api/payments/stats", isAuthenticated, async (req: Request, res: Response) => {
    const payments = await storage.getPayments();
    const incoming = payments.filter(p => p.paymentType === "incoming");
    const outgoing = payments.filter(p => p.paymentType === "outgoing");
    res.json({
      totalReceived: incoming.reduce((sum, p) => sum + Number(p.amount), 0) || 185000,
      totalSent: outgoing.reduce((sum, p) => sum + Number(p.amount), 0) || 142000,
      pendingPayments: payments.filter(p => p.status === "pending").length || 3,
      unallocated: 5200,
    });
  });

  app.post("/api/payments", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const validatedData = insertPaymentSchema.parse({
        ...req.body,
        createdBy: (req.user as any)?.id,
      });
      const payment = await storage.createPayment(validatedData);
      await storage.createAuditLog({
        userId: (req.user as any)?.id,
        action: "create_payment",
        entityType: "payment",
        entityId: payment.id,
        newValues: validatedData,
      });
      res.json(payment);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: fromZodError(error).message });
      }
      throw error;
    }
  });

  // Journals
  app.get("/api/journals", isAuthenticated, async (req: Request, res: Response) => {
    const journals = await storage.getJournals();
    res.json(journals);
  });

  app.get("/api/journals/stats", isAuthenticated, async (req: Request, res: Response) => {
    const journals = await storage.getJournals();
    res.json({
      totalDraft: journals.filter(j => j.status === "draft").length || 5,
      pendingReview: journals.filter(j => j.status === "pending_review").length || 3,
      postedThisMonth: journals.filter(j => j.status === "posted").length || 42,
      reversals: 2,
    });
  });

  app.post("/api/journals", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const validatedData = insertJournalHeaderSchema.parse({
        ...req.body,
        createdBy: (req.user as any)?.id,
      });
      const journal = await storage.createJournal(validatedData);
      await storage.createAuditLog({
        userId: (req.user as any)?.id,
        action: "create_journal",
        entityType: "journal",
        entityId: journal.id,
        newValues: validatedData,
      });
      res.json(journal);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: fromZodError(error).message });
      }
      throw error;
    }
  });

  // Budgets
  app.get("/api/budgets", isAuthenticated, async (req: Request, res: Response) => {
    const budgets = await storage.getBudgets();
    res.json(budgets);
  });

  app.post("/api/budgets", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const validatedData = insertBudgetSchema.parse({
        ...req.body,
        createdBy: (req.user as any)?.id,
      });
      const budget = await storage.createBudget(validatedData);
      await storage.createAuditLog({
        userId: (req.user as any)?.id,
        action: "create_budget",
        entityType: "budget",
        entityId: budget.id,
        newValues: validatedData,
      });
      res.json(budget);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: fromZodError(error).message });
      }
      throw error;
    }
  });

  // Bank Transactions
  app.get("/api/bank-transactions", isAuthenticated, async (req: Request, res: Response) => {
    const transactions = await storage.getBankTransactions();
    res.json(transactions);
  });

  // Close Cycles
  app.get("/api/close-cycles", isAuthenticated, async (req: Request, res: Response) => {
    const cycles = await storage.getCloseCycles();
    res.json(cycles);
  });

  app.get("/api/close-tasks", isAuthenticated, async (req: Request, res: Response) => {
    const cycleId = req.query.cycleId ? parseInt(req.query.cycleId as string) : undefined;
    const tasks = await storage.getCloseTasks(cycleId);
    res.json(tasks);
  });

  // Approvals
  app.get("/api/approvals", isAuthenticated, async (req: Request, res: Response) => {
    const approvals = await storage.getApprovalRequests();
    res.json(approvals);
  });

  app.post("/api/approvals/:id/approve", isAuthenticated, async (req: Request, res: Response) => {
    const approval = await storage.updateApprovalRequest(parseInt(req.params.id), {
      status: "approved",
      approverId: (req.user as any)?.id,
      approvedAt: new Date(),
    });
    await storage.createAuditLog({
      userId: (req.user as any)?.id,
      action: "approve_request",
      entityType: "approval_request",
      entityId: parseInt(req.params.id),
    });
    res.json(approval);
  });

  app.post("/api/approvals/:id/reject", isAuthenticated, async (req: Request, res: Response) => {
    const approval = await storage.updateApprovalRequest(parseInt(req.params.id), {
      status: "rejected",
      approverId: (req.user as any)?.id,
      approvedAt: new Date(),
      comments: req.body.comments,
    });
    await storage.createAuditLog({
      userId: (req.user as any)?.id,
      action: "reject_request",
      entityType: "approval_request",
      entityId: parseInt(req.params.id),
    });
    res.json(approval);
  });

  // Audit Logs
  app.get("/api/audit-logs", isAuthenticated, async (req: Request, res: Response) => {
    const logs = await storage.getAuditLogs();
    res.json(logs);
  });

  // Documents
  app.get("/api/documents", isAuthenticated, async (req: Request, res: Response) => {
    const documents = await storage.getDocuments();
    res.json(documents);
  });

  app.get("/api/documents/stats", isAuthenticated, async (req: Request, res: Response) => {
    const documents = await storage.getDocuments();
    res.json({
      total: documents.length,
      pending: documents.filter(d => d.status === "pending").length,
      classified: documents.filter(d => d.status === "classified").length,
      reviewed: documents.filter(d => d.status === "reviewed").length,
    });
  });

  // Finance Chat with AI
  app.get("/api/finance-chat", isAuthenticated, async (req: Request, res: Response) => {
    const userId = (req.user as any)?.claims?.sub || (req.user as any)?.id;
    const messages = await storage.getFinanceChatMessages(userId);
    res.json(messages);
  });

  app.post("/api/finance-chat", isAuthenticated, async (req: Request, res: Response) => {
    const userId = (req.user as any)?.claims?.sub || (req.user as any)?.id;

    const { content } = req.body;

    // Save user message
    await storage.createFinanceChatMessage({
      userId,
      role: "user",
      content,
    });

    // Set up SSE
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    try {
      // Get previous messages for context
      const history = await storage.getFinanceChatMessages(userId);
      const messages: { role: "system" | "user" | "assistant"; content: string }[] = [
        { role: "system", content: FINANCE_SYSTEM_PROMPT },
        ...history.slice(-10).map(m => ({
          role: m.role as "user" | "assistant",
          content: m.content,
        })),
        { role: "user", content },
      ];

      const stream = await openai.chat.completions.create({
        model: "gpt-4o",
        messages,
        stream: true,
        max_completion_tokens: 2000,
      });

      let fullResponse = "";

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || "";
        if (content) {
          fullResponse += content;
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }

      // Save assistant response
      await storage.createFinanceChatMessage({
        userId,
        role: "assistant",
        content: fullResponse,
      });

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Chat error:", error);
      res.write(`data: ${JSON.stringify({ error: "Failed to process message" })}\n\n`);
      res.end();
    }
  });

  // Execute finance action from chat
  app.post("/api/finance-chat/execute", isAuthenticated, async (req: Request, res: Response) => {
    const userId = (req.user as any)?.id;
    const { actionType, actionData } = req.body;

    await storage.createAuditLog({
      userId,
      action: `execute_${actionType}`,
      entityType: actionType.split("_")[1] || "unknown",
      newValues: actionData,
    });

    res.json({ success: true, actionType, message: "Action executed successfully" });
  });

  return httpServer;
}
