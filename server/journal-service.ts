import { storage } from "./storage";
import type { 
  JournalHeader, 
  InsertJournalHeader, 
  InsertJournalLine,
  VendorBill,
  Invoice,
  Payment,
  ChartOfAccount 
} from "@shared/schema";

interface JournalCreateParams {
  lines: Array<{
    accountId: number;
    debit: string;
    credit: string;
    description?: string;
    costCenterId?: number;
  }>;
  journalDate: Date;
  description: string;
  reference?: string;
  sourceType?: string;
  sourceId?: number;
  createdBy?: string;
  isAdjustment?: boolean;
}

export class JournalService {
  private async generateJournalNumber(): Promise<string> {
    const date = new Date();
    const prefix = `JE-${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}`;
    const journals = await storage.getJournals();
    const existingNumbers = journals
      .filter(j => j.journalNumber.startsWith(prefix))
      .map(j => parseInt(j.journalNumber.split("-").pop() || "0"))
      .filter(n => !isNaN(n));
    const nextNum = Math.max(0, ...existingNumbers) + 1;
    return `${prefix}-${String(nextNum).padStart(4, "0")}`;
  }

  async createJournalWithLines(params: JournalCreateParams): Promise<{ journal: JournalHeader; success: boolean; error?: string }> {
    const canPost = await storage.canPostToDate(params.journalDate);
    if (!canPost.allowed) {
      return { journal: null as any, success: false, error: canPost.reason };
    }

    let totalDebit = 0;
    let totalCredit = 0;
    for (const line of params.lines) {
      totalDebit += parseFloat(line.debit || "0");
      totalCredit += parseFloat(line.credit || "0");
    }

    if (Math.abs(totalDebit - totalCredit) > 0.01) {
      return { journal: null as any, success: false, error: `Journal is unbalanced. Debit: ${totalDebit.toFixed(2)}, Credit: ${totalCredit.toFixed(2)}` };
    }

    const journalNumber = await this.generateJournalNumber();
    const journal = await storage.createJournal({
      journalNumber,
      journalDate: params.journalDate,
      description: params.description,
      reference: params.reference,
      sourceType: params.sourceType || "manual",
      sourceId: params.sourceId,
      status: "draft",
      periodId: canPost.period?.id,
      totalDebit: totalDebit.toFixed(2),
      totalCredit: totalCredit.toFixed(2),
      createdBy: params.createdBy,
      isAdjustment: params.isAdjustment || false,
    });

    const journalLines: InsertJournalLine[] = params.lines.map((line, index) => ({
      journalId: journal.id,
      lineNumber: index + 1,
      accountId: line.accountId,
      debit: line.debit,
      credit: line.credit,
      description: line.description,
      costCenterId: line.costCenterId,
    }));

    await storage.createJournalLines(journalLines);

    return { journal, success: true };
  }

  async submitForReview(journalId: number, userId: string): Promise<{ success: boolean; error?: string }> {
    const journal = await storage.getJournalById(journalId);
    if (!journal) {
      return { success: false, error: "Journal not found" };
    }
    if (journal.status !== "draft") {
      return { success: false, error: `Cannot submit journal in '${journal.status}' status` };
    }

    await storage.updateJournal(journalId, {
      status: "pending_review",
      submittedBy: userId,
      submittedAt: new Date(),
    });

    await storage.createAuditLog({
      userId,
      action: "submit_for_review",
      entityType: "journal",
      entityId: journalId,
      newValues: { status: "pending_review" },
    });

    return { success: true };
  }

  async approveJournal(journalId: number, userId: string): Promise<{ success: boolean; error?: string }> {
    const journal = await storage.getJournalById(journalId);
    if (!journal) {
      return { success: false, error: "Journal not found" };
    }
    if (journal.status !== "pending_review") {
      return { success: false, error: `Cannot approve journal in '${journal.status}' status` };
    }

    await storage.updateJournal(journalId, {
      status: "approved",
      approvedBy: userId,
      approvedAt: new Date(),
    });

    await storage.createAuditLog({
      userId,
      action: "approve",
      entityType: "journal",
      entityId: journalId,
      oldValues: { status: journal.status },
      newValues: { status: "approved" },
    });

    return { success: true };
  }

  async postJournal(journalId: number, userId: string): Promise<{ success: boolean; error?: string }> {
    const journal = await storage.getJournalById(journalId);
    if (!journal) {
      return { success: false, error: "Journal not found" };
    }
    if (journal.status !== "approved") {
      return { success: false, error: `Cannot post journal in '${journal.status}' status. Must be approved first.` };
    }

    const canPost = await storage.canPostToDate(journal.journalDate);
    if (!canPost.allowed) {
      return { success: false, error: canPost.reason };
    }

    const lines = await storage.getJournalLines(journalId);
    if (!canPost.period) {
      return { success: false, error: "No fiscal period found for journal date" };
    }

    for (const line of lines) {
      await storage.updateLedgerBalance(
        line.accountId,
        canPost.period.id,
        line.debit || "0",
        line.credit || "0"
      );
    }

    await storage.updateJournal(journalId, {
      status: "posted",
      postedBy: userId,
      postedAt: new Date(),
      periodId: canPost.period.id,
    });

    await storage.createAuditLog({
      userId,
      action: "post",
      entityType: "journal",
      entityId: journalId,
      oldValues: { status: journal.status },
      newValues: { status: "posted" },
    });

    return { success: true };
  }

  async reverseJournal(journalId: number, userId: string, reason?: string): Promise<{ success: boolean; reversalJournal?: JournalHeader; error?: string }> {
    const journal = await storage.getJournalById(journalId);
    if (!journal) {
      return { success: false, error: "Journal not found" };
    }
    if (journal.status !== "posted") {
      return { success: false, error: "Only posted journals can be reversed" };
    }
    if (journal.reversedById) {
      return { success: false, error: "Journal has already been reversed" };
    }

    const lines = await storage.getJournalLines(journalId);
    const reversalLines = lines.map(line => ({
      accountId: line.accountId,
      debit: line.credit || "0",
      credit: line.debit || "0",
      description: `Reversal: ${line.description || ""}`,
      costCenterId: line.costCenterId || undefined,
    }));

    const result = await this.createJournalWithLines({
      lines: reversalLines,
      journalDate: new Date(),
      description: `Reversal of ${journal.journalNumber}${reason ? `: ${reason}` : ""}`,
      reference: journal.journalNumber,
      sourceType: "reversal",
      sourceId: journalId,
      createdBy: userId,
    });

    if (!result.success) {
      return { success: false, error: result.error };
    }

    await storage.updateJournal(result.journal.id, {
      status: "pending_review",
      reversalOfId: journalId,
      submittedBy: userId,
      submittedAt: new Date(),
    });

    await storage.updateJournal(journalId, {
      status: "reversed",
      reversedById: result.journal.id,
    });

    await storage.createAuditLog({
      userId,
      action: "reverse",
      entityType: "journal",
      entityId: journalId,
      newValues: { reversedById: result.journal.id, reason },
    });

    return { success: true, reversalJournal: result.journal };
  }

  async generateFromVendorBill(billId: number, userId: string): Promise<{ success: boolean; journal?: JournalHeader; error?: string }> {
    const bill = await storage.getVendorBillById(billId);
    if (!bill) {
      return { success: false, error: "Vendor bill not found" };
    }

    const accounts = await storage.getChartOfAccounts();
    const apAccount = accounts.find(a => a.type === "liability" && a.name.toLowerCase().includes("payable"));
    const expenseAccount = accounts.find(a => a.type === "expense");

    if (!apAccount || !expenseAccount) {
      return { success: false, error: "Required accounts (AP Payable, Expense) not found in chart of accounts" };
    }

    const result = await this.createJournalWithLines({
      lines: [
        { accountId: expenseAccount.id, debit: bill.totalAmount, credit: "0", description: `Expense from Bill ${bill.billNumber}`, costCenterId: bill.costCenterId || undefined },
        { accountId: apAccount.id, debit: "0", credit: bill.totalAmount, description: `AP from Bill ${bill.billNumber}` },
      ],
      journalDate: bill.billDate,
      description: `Vendor Bill: ${bill.billNumber}`,
      reference: bill.billNumber,
      sourceType: "bill",
      sourceId: billId,
      createdBy: userId,
    });

    if (result.success) {
      await storage.createAuditLog({
        userId,
        action: "generate_journal",
        entityType: "vendor_bill",
        entityId: billId,
        newValues: { journalId: result.journal.id },
      });
    }

    return { success: result.success, journal: result.journal, error: result.error };
  }

  async generateFromInvoice(invoiceId: number, userId: string): Promise<{ success: boolean; journal?: JournalHeader; error?: string }> {
    const invoice = await storage.getInvoiceById(invoiceId);
    if (!invoice) {
      return { success: false, error: "Invoice not found" };
    }

    const accounts = await storage.getChartOfAccounts();
    const arAccount = accounts.find(a => a.type === "asset" && a.name.toLowerCase().includes("receivable"));
    const revenueAccount = accounts.find(a => a.type === "revenue");

    if (!arAccount || !revenueAccount) {
      return { success: false, error: "Required accounts (AR Receivable, Revenue) not found in chart of accounts" };
    }

    const result = await this.createJournalWithLines({
      lines: [
        { accountId: arAccount.id, debit: invoice.totalAmount, credit: "0", description: `AR from Invoice ${invoice.invoiceNumber}` },
        { accountId: revenueAccount.id, debit: "0", credit: invoice.totalAmount, description: `Revenue from Invoice ${invoice.invoiceNumber}` },
      ],
      journalDate: invoice.invoiceDate,
      description: `Customer Invoice: ${invoice.invoiceNumber}`,
      reference: invoice.invoiceNumber,
      sourceType: "invoice",
      sourceId: invoiceId,
      createdBy: userId,
    });

    if (result.success) {
      await storage.createAuditLog({
        userId,
        action: "generate_journal",
        entityType: "invoice",
        entityId: invoiceId,
        newValues: { journalId: result.journal.id },
      });
    }

    return { success: result.success, journal: result.journal, error: result.error };
  }

  async generateFromPayment(paymentId: number, userId: string): Promise<{ success: boolean; journal?: JournalHeader; error?: string }> {
    const payment = await storage.getPaymentById(paymentId);
    if (!payment) {
      return { success: false, error: "Payment not found" };
    }

    const accounts = await storage.getChartOfAccounts();
    const cashAccount = accounts.find(a => a.type === "asset" && (a.name.toLowerCase().includes("cash") || a.name.toLowerCase().includes("bank")));
    const apAccount = accounts.find(a => a.type === "liability" && a.name.toLowerCase().includes("payable"));
    const arAccount = accounts.find(a => a.type === "asset" && a.name.toLowerCase().includes("receivable"));

    if (!cashAccount) {
      return { success: false, error: "Cash/Bank account not found in chart of accounts" };
    }

    let lines: Array<{ accountId: number; debit: string; credit: string; description: string }>;

    if (payment.paymentType === "outgoing") {
      if (!apAccount) {
        return { success: false, error: "AP Payable account not found" };
      }
      lines = [
        { accountId: apAccount.id, debit: payment.amount, credit: "0", description: `Pay AP ${payment.paymentNumber}` },
        { accountId: cashAccount.id, debit: "0", credit: payment.amount, description: `Cash out ${payment.paymentNumber}` },
      ];
    } else {
      if (!arAccount) {
        return { success: false, error: "AR Receivable account not found" };
      }
      lines = [
        { accountId: cashAccount.id, debit: payment.amount, credit: "0", description: `Cash in ${payment.paymentNumber}` },
        { accountId: arAccount.id, debit: "0", credit: payment.amount, description: `Receive AR ${payment.paymentNumber}` },
      ];
    }

    const result = await this.createJournalWithLines({
      lines,
      journalDate: payment.paymentDate,
      description: `Payment: ${payment.paymentNumber}`,
      reference: payment.paymentNumber,
      sourceType: "payment",
      sourceId: paymentId,
      createdBy: userId,
    });

    if (result.success) {
      await storage.createAuditLog({
        userId,
        action: "generate_journal",
        entityType: "payment",
        entityId: paymentId,
        newValues: { journalId: result.journal.id },
      });
    }

    return { success: result.success, journal: result.journal, error: result.error };
  }
}

export const journalService = new JournalService();
