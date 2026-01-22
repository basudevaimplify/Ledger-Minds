import { db } from "./db";
import { eq, desc, and, sql, gte, lte, between } from "drizzle-orm";
import {
  users,
  chartOfAccounts,
  costCenters,
  taxCodes,
  customers,
  vendors,
  documents,
  vendorBills,
  invoices,
  lineItems,
  payments,
  paymentAllocations,
  journalHeaders,
  journalLines,
  ledgerBalances,
  budgets,
  bankStatements,
  bankTransactions,
  closeCycles,
  closeTasks,
  closeEvidence,
  complianceCategories,
  complianceItems,
  complianceEvidence,
  complianceReminders,
  approvalRequests,
  auditLogs,
  financeChatMessages,
  roles,
  userRoles,
  invoiceFollowUps,
  type User,
  type UpsertUser,
  type ChartOfAccount,
  type InsertChartOfAccount,
  type Customer,
  type InsertCustomer,
  type Vendor,
  type InsertVendor,
  type VendorBill,
  type InsertVendorBill,
  type Invoice,
  type InsertInvoice,
  type LineItem,
  type InsertLineItem,
  type Payment,
  type InsertPayment,
  type JournalHeader,
  type InsertJournalHeader,
  type JournalLine,
  type InsertJournalLine,
  type LedgerBalance,
  type InsertLedgerBalance,
  type Budget,
  type InsertBudget,
  type BankStatement,
  type InsertBankStatement,
  type BankTransaction,
  type InsertBankTransaction,
  type CloseCycle,
  type InsertCloseCycle,
  type CloseTask,
  type InsertCloseTask,
  type CloseEvidence,
  type InsertCloseEvidence,
  type ComplianceCategory,
  type InsertComplianceCategory,
  type ComplianceItem,
  type InsertComplianceItem,
  type ComplianceEvidence,
  type InsertComplianceEvidence,
  type ComplianceReminder,
  type InsertComplianceReminder,
  type ApprovalRequest,
  type InsertApprovalRequest,
  type ApprovalRule,
  type InsertApprovalRule,
  type FiscalPeriod,
  type InsertFiscalPeriod,
  type InvoiceTemplate,
  type InsertInvoiceTemplate,
  type CostCenter,
  type InsertCostCenter,
  type TaxCode,
  type InsertTaxCode,
  type AuditLog,
  type InsertAuditLog,
  type FinanceChatMessage,
  type InsertFinanceChatMessage,
  type InvoiceFollowUp,
  type InsertInvoiceFollowUp,
  type Document,
  type InsertDocument,
  type PaymentAllocation,
  type InsertPaymentAllocation,
  approvalRules,
  fiscalPeriods,
  invoiceTemplates,
} from "@shared/schema";

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  
  // Chart of Accounts
  getChartOfAccounts(): Promise<ChartOfAccount[]>;
  getAccountById(id: number): Promise<ChartOfAccount | undefined>;
  createAccount(account: InsertChartOfAccount): Promise<ChartOfAccount>;
  updateAccount(id: number, account: Partial<InsertChartOfAccount>): Promise<ChartOfAccount>;
  
  // Customers
  getCustomers(): Promise<Customer[]>;
  getCustomerById(id: number): Promise<Customer | undefined>;
  createCustomer(customer: InsertCustomer): Promise<Customer>;
  updateCustomer(id: number, customer: Partial<InsertCustomer>): Promise<Customer>;
  
  // Vendors
  getVendors(): Promise<Vendor[]>;
  getVendorById(id: number): Promise<Vendor | undefined>;
  createVendor(vendor: InsertVendor): Promise<Vendor>;
  updateVendor(id: number, vendor: Partial<InsertVendor>): Promise<Vendor>;
  
  // Vendor Bills
  getVendorBills(): Promise<VendorBill[]>;
  getVendorBillById(id: number): Promise<VendorBill | undefined>;
  createVendorBill(bill: InsertVendorBill): Promise<VendorBill>;
  updateVendorBill(id: number, bill: Partial<InsertVendorBill>): Promise<VendorBill>;
  
  // Invoices
  getInvoices(): Promise<Invoice[]>;
  getInvoiceById(id: number): Promise<Invoice | undefined>;
  createInvoice(invoice: InsertInvoice): Promise<Invoice>;
  updateInvoice(id: number, invoice: Partial<InsertInvoice>): Promise<Invoice>;
  
  // Payments
  getPayments(): Promise<Payment[]>;
  getPaymentById(id: number): Promise<Payment | undefined>;
  createPayment(payment: InsertPayment): Promise<Payment>;
  updatePayment(id: number, data: Partial<InsertPayment>): Promise<Payment>;
  
  // Journals
  getJournals(): Promise<JournalHeader[]>;
  getJournalById(id: number): Promise<JournalHeader | undefined>;
  createJournal(journal: InsertJournalHeader): Promise<JournalHeader>;
  updateJournal(id: number, journal: Partial<InsertJournalHeader>): Promise<JournalHeader>;
  deleteJournal(id: number): Promise<void>;
  
  // Journal Lines
  getJournalLines(journalId: number): Promise<JournalLine[]>;
  createJournalLine(line: InsertJournalLine): Promise<JournalLine>;
  createJournalLines(lines: InsertJournalLine[]): Promise<JournalLine[]>;
  deleteJournalLines(journalId: number): Promise<void>;
  
  // Ledger Balances
  getLedgerBalance(accountId: number, periodId: number): Promise<LedgerBalance | undefined>;
  updateLedgerBalance(accountId: number, periodId: number, debit: string, credit: string): Promise<LedgerBalance>;
  getTrialBalance(periodId?: number): Promise<Array<{ account: ChartOfAccount; debit: string; credit: string }>>;
  
  // Period Lock Check
  getFiscalPeriodForDate(date: Date): Promise<FiscalPeriod | undefined>;
  canPostToDate(date: Date): Promise<{ allowed: boolean; reason?: string; period?: FiscalPeriod }>;
  
  // Budgets
  getBudgets(): Promise<Budget[]>;
  getBudgetById(id: number): Promise<Budget | undefined>;
  createBudget(budget: InsertBudget): Promise<Budget>;
  updateBudget(id: number, budget: Partial<InsertBudget>): Promise<Budget>;
  
  // Bank Statements
  getBankStatements(): Promise<BankStatement[]>;
  getBankStatementById(id: number): Promise<BankStatement | undefined>;
  createBankStatement(statement: InsertBankStatement): Promise<BankStatement>;
  updateBankStatement(id: number, data: Partial<InsertBankStatement>): Promise<BankStatement>;
  
  // Bank Transactions
  getBankTransactions(statementId?: number): Promise<BankTransaction[]>;
  getBankTransactionById(id: number): Promise<BankTransaction | undefined>;
  createBankTransaction(transaction: InsertBankTransaction): Promise<BankTransaction>;
  createBankTransactions(transactions: InsertBankTransaction[]): Promise<BankTransaction[]>;
  updateBankTransaction(id: number, data: Partial<InsertBankTransaction>): Promise<BankTransaction>;
  getUnmatchedBankTransactions(): Promise<BankTransaction[]>;
  
  // Close Cycles
  getCloseCycles(): Promise<CloseCycle[]>;
  getCloseCycleById(id: number): Promise<CloseCycle | undefined>;
  createCloseCycle(cycle: InsertCloseCycle): Promise<CloseCycle>;
  updateCloseCycle(id: number, cycle: Partial<InsertCloseCycle>): Promise<CloseCycle>;
  getCloseTasks(cycleId?: number): Promise<CloseTask[]>;
  getCloseTaskById(id: number): Promise<CloseTask | undefined>;
  createCloseTask(task: InsertCloseTask): Promise<CloseTask>;
  updateCloseTask(id: number, task: Partial<InsertCloseTask>): Promise<CloseTask>;
  getCloseEvidence(taskId: number): Promise<CloseEvidence[]>;
  createCloseEvidence(evidence: InsertCloseEvidence): Promise<CloseEvidence>;
  
  // Compliance
  getComplianceCategories(): Promise<ComplianceCategory[]>;
  createComplianceCategory(category: InsertComplianceCategory): Promise<ComplianceCategory>;
  updateComplianceCategory(id: number, category: Partial<InsertComplianceCategory>): Promise<ComplianceCategory>;
  getComplianceItems(): Promise<ComplianceItem[]>;
  getComplianceItemById(id: number): Promise<ComplianceItem | undefined>;
  createComplianceItem(item: InsertComplianceItem): Promise<ComplianceItem>;
  updateComplianceItem(id: number, item: Partial<InsertComplianceItem>): Promise<ComplianceItem>;
  getComplianceEvidence(itemId: number): Promise<ComplianceEvidence[]>;
  createComplianceEvidence(evidence: InsertComplianceEvidence): Promise<ComplianceEvidence>;
  getComplianceReminders(itemId?: number): Promise<ComplianceReminder[]>;
  createComplianceReminder(reminder: InsertComplianceReminder): Promise<ComplianceReminder>;
  updateComplianceReminder(id: number, reminder: Partial<InsertComplianceReminder>): Promise<ComplianceReminder>;
  
  // Approvals
  getApprovalRequests(): Promise<ApprovalRequest[]>;
  createApprovalRequest(request: InsertApprovalRequest): Promise<ApprovalRequest>;
  updateApprovalRequest(id: number, request: Partial<InsertApprovalRequest>): Promise<ApprovalRequest>;
  
  // Audit Logs
  getAuditLogs(): Promise<AuditLog[]>;
  createAuditLog(log: InsertAuditLog): Promise<AuditLog>;
  
  // Documents
  getDocuments(): Promise<Document[]>;
  getDocumentById(id: number): Promise<Document | undefined>;
  getDocumentByHash(hash: string): Promise<Document | undefined>;
  createDocument(doc: InsertDocument): Promise<Document>;
  updateDocument(id: number, doc: Partial<InsertDocument>): Promise<Document>;
  getDocumentsByStatus(status: string): Promise<Document[]>;
  
  // Finance Chat
  getFinanceChatMessages(userId: string): Promise<FinanceChatMessage[]>;
  createFinanceChatMessage(message: InsertFinanceChatMessage): Promise<FinanceChatMessage>;
  
  // Cost Centers
  getCostCenters(): Promise<CostCenter[]>;
  getCostCenterById(id: number): Promise<CostCenter | undefined>;
  createCostCenter(costCenter: InsertCostCenter): Promise<CostCenter>;
  updateCostCenter(id: number, costCenter: Partial<InsertCostCenter>): Promise<CostCenter>;
  
  // Tax Codes
  getTaxCodes(): Promise<TaxCode[]>;
  getTaxCodeById(id: number): Promise<TaxCode | undefined>;
  createTaxCode(taxCode: InsertTaxCode): Promise<TaxCode>;
  updateTaxCode(id: number, taxCode: Partial<InsertTaxCode>): Promise<TaxCode>;
  
  // Approval Rules
  getApprovalRules(): Promise<ApprovalRule[]>;
  getApprovalRuleById(id: number): Promise<ApprovalRule | undefined>;
  createApprovalRule(rule: InsertApprovalRule): Promise<ApprovalRule>;
  updateApprovalRule(id: number, rule: Partial<InsertApprovalRule>): Promise<ApprovalRule>;
  
  // Fiscal Periods
  getFiscalPeriods(): Promise<FiscalPeriod[]>;
  getFiscalPeriodById(id: number): Promise<FiscalPeriod | undefined>;
  createFiscalPeriod(period: InsertFiscalPeriod): Promise<FiscalPeriod>;
  updateFiscalPeriod(id: number, period: Partial<InsertFiscalPeriod>): Promise<FiscalPeriod>;
  
  // Invoice Templates
  getInvoiceTemplates(): Promise<InvoiceTemplate[]>;
  getInvoiceTemplateById(id: number): Promise<InvoiceTemplate | undefined>;
  createInvoiceTemplate(template: InsertInvoiceTemplate): Promise<InvoiceTemplate>;
  updateInvoiceTemplate(id: number, template: Partial<InsertInvoiceTemplate>): Promise<InvoiceTemplate>;
  
  // Line Items
  getLineItemsForInvoice(invoiceId: number): Promise<LineItem[]>;
  createLineItem(item: InsertLineItem): Promise<LineItem>;
  updateLineItem(id: number, item: Partial<InsertLineItem>): Promise<LineItem>;
  deleteLineItem(id: number): Promise<void>;
  deleteLineItemsForInvoice(invoiceId: number): Promise<void>;
  
  // Invoice Follow-ups
  getFollowUpsForInvoice(invoiceId: number): Promise<InvoiceFollowUp[]>;
  createFollowUp(followUp: InsertInvoiceFollowUp): Promise<InvoiceFollowUp>;
  updateFollowUp(id: number, followUp: Partial<InsertInvoiceFollowUp>): Promise<InvoiceFollowUp>;
  
  // AR Aging Report
  getARAging(): Promise<Array<{
    customer: Customer;
    current: string;
    days1to30: string;
    days31to60: string;
    days61to90: string;
    over90: string;
    total: string;
  }>>;
  
  // Payment Allocations
  getPaymentAllocations(paymentId: number): Promise<PaymentAllocation[]>;
  getAllocationsForBill(vendorBillId: number): Promise<PaymentAllocation[]>;
  getAllocationsForInvoice(invoiceId: number): Promise<PaymentAllocation[]>;
  createPaymentAllocation(allocation: InsertPaymentAllocation): Promise<PaymentAllocation>;
  
  // AP Aging Report
  getAPAging(): Promise<Array<{
    vendor: Vendor;
    current: string;
    days1to30: string;
    days31to60: string;
    days61to90: string;
    over90: string;
    total: string;
  }>>;
}

export class DatabaseStorage implements IStorage {
  // Users
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  // Chart of Accounts
  async getChartOfAccounts(): Promise<ChartOfAccount[]> {
    return db.select().from(chartOfAccounts).orderBy(chartOfAccounts.code);
  }

  async getAccountById(id: number): Promise<ChartOfAccount | undefined> {
    const [account] = await db.select().from(chartOfAccounts).where(eq(chartOfAccounts.id, id));
    return account;
  }

  async createAccount(account: InsertChartOfAccount): Promise<ChartOfAccount> {
    const [created] = await db.insert(chartOfAccounts).values(account).returning();
    return created;
  }

  async updateAccount(id: number, account: Partial<InsertChartOfAccount>): Promise<ChartOfAccount> {
    const [updated] = await db.update(chartOfAccounts).set(account).where(eq(chartOfAccounts.id, id)).returning();
    return updated;
  }

  // Customers
  async getCustomers(): Promise<Customer[]> {
    return db.select().from(customers).orderBy(customers.name);
  }

  async getCustomerById(id: number): Promise<Customer | undefined> {
    const [customer] = await db.select().from(customers).where(eq(customers.id, id));
    return customer;
  }

  async createCustomer(customer: InsertCustomer): Promise<Customer> {
    const [created] = await db.insert(customers).values(customer).returning();
    return created;
  }

  async updateCustomer(id: number, customer: Partial<InsertCustomer>): Promise<Customer> {
    const [updated] = await db.update(customers).set(customer).where(eq(customers.id, id)).returning();
    return updated;
  }

  // Vendors
  async getVendors(): Promise<Vendor[]> {
    return db.select().from(vendors).orderBy(vendors.name);
  }

  async getVendorById(id: number): Promise<Vendor | undefined> {
    const [vendor] = await db.select().from(vendors).where(eq(vendors.id, id));
    return vendor;
  }

  async createVendor(vendor: InsertVendor): Promise<Vendor> {
    const [created] = await db.insert(vendors).values(vendor).returning();
    return created;
  }

  async updateVendor(id: number, vendor: Partial<InsertVendor>): Promise<Vendor> {
    const [updated] = await db.update(vendors).set(vendor).where(eq(vendors.id, id)).returning();
    return updated;
  }

  // Vendor Bills
  async getVendorBills(): Promise<VendorBill[]> {
    return db.select().from(vendorBills).orderBy(desc(vendorBills.createdAt));
  }

  async getVendorBillById(id: number): Promise<VendorBill | undefined> {
    const [bill] = await db.select().from(vendorBills).where(eq(vendorBills.id, id));
    return bill;
  }

  async createVendorBill(bill: InsertVendorBill): Promise<VendorBill> {
    const [created] = await db.insert(vendorBills).values(bill).returning();
    return created;
  }

  async updateVendorBill(id: number, bill: Partial<InsertVendorBill>): Promise<VendorBill> {
    const [updated] = await db.update(vendorBills).set(bill).where(eq(vendorBills.id, id)).returning();
    return updated;
  }

  // Invoices
  async getInvoices(): Promise<Invoice[]> {
    return db.select().from(invoices).orderBy(desc(invoices.createdAt));
  }

  async getInvoiceById(id: number): Promise<Invoice | undefined> {
    const [invoice] = await db.select().from(invoices).where(eq(invoices.id, id));
    return invoice;
  }

  async createInvoice(invoice: InsertInvoice): Promise<Invoice> {
    const [created] = await db.insert(invoices).values(invoice).returning();
    return created;
  }

  async updateInvoice(id: number, invoice: Partial<InsertInvoice>): Promise<Invoice> {
    const [updated] = await db.update(invoices).set(invoice).where(eq(invoices.id, id)).returning();
    return updated;
  }

  // Payments
  async getPayments(): Promise<Payment[]> {
    return db.select().from(payments).orderBy(desc(payments.createdAt));
  }

  async getPaymentById(id: number): Promise<Payment | undefined> {
    const [payment] = await db.select().from(payments).where(eq(payments.id, id));
    return payment;
  }

  async createPayment(payment: InsertPayment): Promise<Payment> {
    const [created] = await db.insert(payments).values(payment).returning();
    return created;
  }

  async updatePayment(id: number, data: Partial<InsertPayment>): Promise<Payment> {
    const [updated] = await db.update(payments).set(data).where(eq(payments.id, id)).returning();
    return updated;
  }

  // Journals
  async getJournals(): Promise<JournalHeader[]> {
    return db.select().from(journalHeaders).orderBy(desc(journalHeaders.createdAt));
  }

  async getJournalById(id: number): Promise<JournalHeader | undefined> {
    const [journal] = await db.select().from(journalHeaders).where(eq(journalHeaders.id, id));
    return journal;
  }

  async createJournal(journal: InsertJournalHeader): Promise<JournalHeader> {
    const [created] = await db.insert(journalHeaders).values(journal).returning();
    return created;
  }

  async updateJournal(id: number, journal: Partial<InsertJournalHeader>): Promise<JournalHeader> {
    const [updated] = await db.update(journalHeaders).set({ ...journal, updatedAt: new Date() }).where(eq(journalHeaders.id, id)).returning();
    return updated;
  }

  async deleteJournal(id: number): Promise<void> {
    await db.delete(journalLines).where(eq(journalLines.journalId, id));
    await db.delete(journalHeaders).where(eq(journalHeaders.id, id));
  }

  // Journal Lines
  async getJournalLines(journalId: number): Promise<JournalLine[]> {
    return db.select().from(journalLines).where(eq(journalLines.journalId, journalId)).orderBy(journalLines.lineNumber);
  }

  async createJournalLine(line: InsertJournalLine): Promise<JournalLine> {
    const [created] = await db.insert(journalLines).values(line).returning();
    return created;
  }

  async createJournalLines(lines: InsertJournalLine[]): Promise<JournalLine[]> {
    if (lines.length === 0) return [];
    return db.insert(journalLines).values(lines).returning();
  }

  async deleteJournalLines(journalId: number): Promise<void> {
    await db.delete(journalLines).where(eq(journalLines.journalId, journalId));
  }

  // Ledger Balances
  async getLedgerBalance(accountId: number, periodId: number): Promise<LedgerBalance | undefined> {
    const [balance] = await db.select().from(ledgerBalances)
      .where(and(eq(ledgerBalances.accountId, accountId), eq(ledgerBalances.periodId, periodId)));
    return balance;
  }

  async updateLedgerBalance(accountId: number, periodId: number, debit: string, credit: string): Promise<LedgerBalance> {
    const existing = await this.getLedgerBalance(accountId, periodId);
    if (existing) {
      const newDebit = (parseFloat(existing.periodDebit || "0") + parseFloat(debit)).toFixed(2);
      const newCredit = (parseFloat(existing.periodCredit || "0") + parseFloat(credit)).toFixed(2);
      const closingDebit = (parseFloat(existing.openingDebit || "0") + parseFloat(newDebit)).toFixed(2);
      const closingCredit = (parseFloat(existing.openingCredit || "0") + parseFloat(newCredit)).toFixed(2);
      const [updated] = await db.update(ledgerBalances)
        .set({ periodDebit: newDebit, periodCredit: newCredit, closingDebit, closingCredit, updatedAt: new Date() })
        .where(eq(ledgerBalances.id, existing.id))
        .returning();
      return updated;
    } else {
      const [created] = await db.insert(ledgerBalances).values({
        accountId,
        periodId,
        openingDebit: "0",
        openingCredit: "0",
        periodDebit: debit,
        periodCredit: credit,
        closingDebit: debit,
        closingCredit: credit,
      }).returning();
      return created;
    }
  }

  async getTrialBalance(periodId?: number): Promise<Array<{ account: ChartOfAccount; debit: string; credit: string }>> {
    const accounts = await this.getChartOfAccounts();
    const result: Array<{ account: ChartOfAccount; debit: string; credit: string }> = [];
    
    for (const account of accounts) {
      if (!account.isActive) continue;
      
      let totalDebit = "0";
      let totalCredit = "0";
      
      if (periodId) {
        const balance = await this.getLedgerBalance(account.id, periodId);
        if (balance) {
          totalDebit = balance.closingDebit || "0";
          totalCredit = balance.closingCredit || "0";
        }
      } else {
        const balances = await db.select().from(ledgerBalances).where(eq(ledgerBalances.accountId, account.id));
        for (const b of balances) {
          totalDebit = (parseFloat(totalDebit) + parseFloat(b.closingDebit || "0")).toFixed(2);
          totalCredit = (parseFloat(totalCredit) + parseFloat(b.closingCredit || "0")).toFixed(2);
        }
      }
      
      if (parseFloat(totalDebit) !== 0 || parseFloat(totalCredit) !== 0) {
        result.push({ account, debit: totalDebit, credit: totalCredit });
      }
    }
    
    return result;
  }

  // Period Lock Check
  async getFiscalPeriodForDate(date: Date): Promise<FiscalPeriod | undefined> {
    const [period] = await db.select().from(fiscalPeriods)
      .where(and(
        lte(fiscalPeriods.startDate, date),
        gte(fiscalPeriods.endDate, date)
      ));
    return period;
  }

  async canPostToDate(date: Date): Promise<{ allowed: boolean; reason?: string; period?: FiscalPeriod }> {
    const period = await this.getFiscalPeriodForDate(date);
    
    if (!period) {
      return { allowed: true };
    }
    
    if (period.status === "hard_close") {
      return { allowed: false, reason: "Period is hard closed. No transactions allowed.", period };
    }
    
    if (period.status === "soft_close" && !period.allowPostingAfterSoftClose) {
      return { allowed: false, reason: "Period is soft closed and posting is disabled.", period };
    }
    
    return { allowed: true, period };
  }

  // Budgets
  async getBudgets(): Promise<Budget[]> {
    return db.select().from(budgets).orderBy(budgets.name);
  }

  async getBudgetById(id: number): Promise<Budget | undefined> {
    const [budget] = await db.select().from(budgets).where(eq(budgets.id, id));
    return budget;
  }

  async createBudget(budget: InsertBudget): Promise<Budget> {
    const [created] = await db.insert(budgets).values(budget).returning();
    return created;
  }

  async updateBudget(id: number, budget: Partial<InsertBudget>): Promise<Budget> {
    const [updated] = await db.update(budgets).set(budget).where(eq(budgets.id, id)).returning();
    return updated;
  }

  // Bank Transactions
  // Bank Statements
  async getBankStatements(): Promise<BankStatement[]> {
    return db.select().from(bankStatements).orderBy(desc(bankStatements.statementDate));
  }

  async getBankStatementById(id: number): Promise<BankStatement | undefined> {
    const [statement] = await db.select().from(bankStatements).where(eq(bankStatements.id, id));
    return statement;
  }

  async createBankStatement(statement: InsertBankStatement): Promise<BankStatement> {
    const [created] = await db.insert(bankStatements).values(statement).returning();
    return created;
  }

  async updateBankStatement(id: number, data: Partial<InsertBankStatement>): Promise<BankStatement> {
    const [updated] = await db.update(bankStatements).set(data).where(eq(bankStatements.id, id)).returning();
    return updated;
  }

  // Bank Transactions
  async getBankTransactions(statementId?: number): Promise<BankTransaction[]> {
    if (statementId) {
      return db.select().from(bankTransactions)
        .where(eq(bankTransactions.statementId, statementId))
        .orderBy(desc(bankTransactions.transactionDate));
    }
    return db.select().from(bankTransactions).orderBy(desc(bankTransactions.transactionDate));
  }

  async getBankTransactionById(id: number): Promise<BankTransaction | undefined> {
    const [transaction] = await db.select().from(bankTransactions).where(eq(bankTransactions.id, id));
    return transaction;
  }

  async createBankTransaction(transaction: InsertBankTransaction): Promise<BankTransaction> {
    const [created] = await db.insert(bankTransactions).values(transaction).returning();
    return created;
  }

  async createBankTransactions(transactions: InsertBankTransaction[]): Promise<BankTransaction[]> {
    if (transactions.length === 0) return [];
    return db.insert(bankTransactions).values(transactions).returning();
  }

  async updateBankTransaction(id: number, data: Partial<InsertBankTransaction>): Promise<BankTransaction> {
    const [updated] = await db.update(bankTransactions).set(data).where(eq(bankTransactions.id, id)).returning();
    return updated;
  }

  async getUnmatchedBankTransactions(): Promise<BankTransaction[]> {
    return db.select().from(bankTransactions)
      .where(eq(bankTransactions.matchStatus, "unmatched"))
      .orderBy(desc(bankTransactions.transactionDate));
  }

  // Close Cycles
  async getCloseCycles(): Promise<CloseCycle[]> {
    return db.select().from(closeCycles).orderBy(desc(closeCycles.periodStart));
  }

  async getCloseTasks(cycleId?: number): Promise<CloseTask[]> {
    if (cycleId) {
      return db.select().from(closeTasks).where(eq(closeTasks.cycleId, cycleId)).orderBy(closeTasks.order);
    }
    return db.select().from(closeTasks).orderBy(closeTasks.order);
  }

  async getCloseCycleById(id: number): Promise<CloseCycle | undefined> {
    const [cycle] = await db.select().from(closeCycles).where(eq(closeCycles.id, id));
    return cycle;
  }

  async createCloseCycle(cycle: InsertCloseCycle): Promise<CloseCycle> {
    const [created] = await db.insert(closeCycles).values(cycle).returning();
    return created;
  }

  async updateCloseCycle(id: number, cycle: Partial<InsertCloseCycle>): Promise<CloseCycle> {
    const [updated] = await db.update(closeCycles).set(cycle).where(eq(closeCycles.id, id)).returning();
    return updated;
  }

  async getCloseTaskById(id: number): Promise<CloseTask | undefined> {
    const [task] = await db.select().from(closeTasks).where(eq(closeTasks.id, id));
    return task;
  }

  async createCloseTask(task: InsertCloseTask): Promise<CloseTask> {
    const [created] = await db.insert(closeTasks).values(task).returning();
    return created;
  }

  async updateCloseTask(id: number, task: Partial<InsertCloseTask>): Promise<CloseTask> {
    const [updated] = await db.update(closeTasks).set(task).where(eq(closeTasks.id, id)).returning();
    return updated;
  }

  async getCloseEvidence(taskId: number): Promise<CloseEvidence[]> {
    return db.select().from(closeEvidence).where(eq(closeEvidence.taskId, taskId)).orderBy(desc(closeEvidence.createdAt));
  }

  async createCloseEvidence(evidence: InsertCloseEvidence): Promise<CloseEvidence> {
    const [created] = await db.insert(closeEvidence).values(evidence).returning();
    return created;
  }

  // Compliance
  async getComplianceCategories(): Promise<ComplianceCategory[]> {
    return db.select().from(complianceCategories).orderBy(complianceCategories.name);
  }

  async createComplianceCategory(category: InsertComplianceCategory): Promise<ComplianceCategory> {
    const [created] = await db.insert(complianceCategories).values(category).returning();
    return created;
  }

  async updateComplianceCategory(id: number, category: Partial<InsertComplianceCategory>): Promise<ComplianceCategory> {
    const [updated] = await db.update(complianceCategories).set(category).where(eq(complianceCategories.id, id)).returning();
    return updated;
  }

  async getComplianceItems(): Promise<ComplianceItem[]> {
    return db.select().from(complianceItems).orderBy(complianceItems.dueDate);
  }

  async getComplianceItemById(id: number): Promise<ComplianceItem | undefined> {
    const [item] = await db.select().from(complianceItems).where(eq(complianceItems.id, id));
    return item;
  }

  async createComplianceItem(item: InsertComplianceItem): Promise<ComplianceItem> {
    const [created] = await db.insert(complianceItems).values(item).returning();
    return created;
  }

  async updateComplianceItem(id: number, item: Partial<InsertComplianceItem>): Promise<ComplianceItem> {
    const [updated] = await db.update(complianceItems).set({ ...item, updatedAt: new Date() }).where(eq(complianceItems.id, id)).returning();
    return updated;
  }

  async getComplianceEvidence(itemId: number): Promise<ComplianceEvidence[]> {
    return db.select().from(complianceEvidence).where(eq(complianceEvidence.complianceItemId, itemId)).orderBy(desc(complianceEvidence.createdAt));
  }

  async createComplianceEvidence(evidence: InsertComplianceEvidence): Promise<ComplianceEvidence> {
    const [created] = await db.insert(complianceEvidence).values(evidence).returning();
    return created;
  }

  async getComplianceReminders(itemId?: number): Promise<ComplianceReminder[]> {
    if (itemId) {
      return db.select().from(complianceReminders).where(eq(complianceReminders.complianceItemId, itemId)).orderBy(complianceReminders.scheduledFor);
    }
    return db.select().from(complianceReminders).orderBy(complianceReminders.scheduledFor);
  }

  async createComplianceReminder(reminder: InsertComplianceReminder): Promise<ComplianceReminder> {
    const [created] = await db.insert(complianceReminders).values(reminder).returning();
    return created;
  }

  async updateComplianceReminder(id: number, reminder: Partial<InsertComplianceReminder>): Promise<ComplianceReminder> {
    const [updated] = await db.update(complianceReminders).set(reminder).where(eq(complianceReminders.id, id)).returning();
    return updated;
  }

  // Approvals
  async getApprovalRequests(): Promise<ApprovalRequest[]> {
    return db.select().from(approvalRequests).orderBy(desc(approvalRequests.requestedAt));
  }

  async createApprovalRequest(request: InsertApprovalRequest): Promise<ApprovalRequest> {
    const [created] = await db.insert(approvalRequests).values(request).returning();
    return created;
  }

  async updateApprovalRequest(id: number, request: Partial<InsertApprovalRequest>): Promise<ApprovalRequest> {
    const [updated] = await db.update(approvalRequests).set(request).where(eq(approvalRequests.id, id)).returning();
    return updated;
  }

  // Audit Logs
  async getAuditLogs(): Promise<AuditLog[]> {
    return db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(500);
  }

  async createAuditLog(log: InsertAuditLog): Promise<AuditLog> {
    const [created] = await db.insert(auditLogs).values(log).returning();
    return created;
  }

  // Documents
  async getDocuments(): Promise<Document[]> {
    return db.select().from(documents).orderBy(desc(documents.createdAt));
  }

  async getDocumentById(id: number): Promise<Document | undefined> {
    const [doc] = await db.select().from(documents).where(eq(documents.id, id));
    return doc;
  }

  async getDocumentByHash(hash: string): Promise<Document | undefined> {
    const [doc] = await db.select().from(documents).where(eq(documents.fileHash, hash));
    return doc;
  }

  async createDocument(doc: InsertDocument): Promise<Document> {
    const [created] = await db.insert(documents).values(doc).returning();
    return created;
  }

  async updateDocument(id: number, doc: Partial<InsertDocument>): Promise<Document> {
    const [updated] = await db.update(documents).set(doc).where(eq(documents.id, id)).returning();
    return updated;
  }

  async getDocumentsByStatus(status: string): Promise<Document[]> {
    return db.select().from(documents).where(eq(documents.status, status)).orderBy(desc(documents.createdAt));
  }

  // Finance Chat
  async getFinanceChatMessages(userId: string): Promise<FinanceChatMessage[]> {
    return db.select().from(financeChatMessages).where(eq(financeChatMessages.userId, userId)).orderBy(financeChatMessages.createdAt);
  }

  async createFinanceChatMessage(message: InsertFinanceChatMessage): Promise<FinanceChatMessage> {
    const [created] = await db.insert(financeChatMessages).values(message).returning();
    return created;
  }

  // Cost Centers
  async getCostCenters(): Promise<CostCenter[]> {
    return db.select().from(costCenters).orderBy(costCenters.code);
  }

  async getCostCenterById(id: number): Promise<CostCenter | undefined> {
    const [center] = await db.select().from(costCenters).where(eq(costCenters.id, id));
    return center;
  }

  async createCostCenter(costCenter: InsertCostCenter): Promise<CostCenter> {
    const [created] = await db.insert(costCenters).values(costCenter).returning();
    return created;
  }

  async updateCostCenter(id: number, costCenter: Partial<InsertCostCenter>): Promise<CostCenter> {
    const [updated] = await db.update(costCenters).set(costCenter).where(eq(costCenters.id, id)).returning();
    return updated;
  }

  // Tax Codes
  async getTaxCodes(): Promise<TaxCode[]> {
    return db.select().from(taxCodes).orderBy(taxCodes.code);
  }

  async getTaxCodeById(id: number): Promise<TaxCode | undefined> {
    const [code] = await db.select().from(taxCodes).where(eq(taxCodes.id, id));
    return code;
  }

  async createTaxCode(taxCode: InsertTaxCode): Promise<TaxCode> {
    const [created] = await db.insert(taxCodes).values(taxCode).returning();
    return created;
  }

  async updateTaxCode(id: number, taxCode: Partial<InsertTaxCode>): Promise<TaxCode> {
    const [updated] = await db.update(taxCodes).set(taxCode).where(eq(taxCodes.id, id)).returning();
    return updated;
  }

  // Approval Rules
  async getApprovalRules(): Promise<ApprovalRule[]> {
    return db.select().from(approvalRules).orderBy(approvalRules.priority);
  }

  async getApprovalRuleById(id: number): Promise<ApprovalRule | undefined> {
    const [rule] = await db.select().from(approvalRules).where(eq(approvalRules.id, id));
    return rule;
  }

  async createApprovalRule(rule: InsertApprovalRule): Promise<ApprovalRule> {
    const [created] = await db.insert(approvalRules).values(rule).returning();
    return created;
  }

  async updateApprovalRule(id: number, rule: Partial<InsertApprovalRule>): Promise<ApprovalRule> {
    const [updated] = await db.update(approvalRules).set({ ...rule, updatedAt: new Date() }).where(eq(approvalRules.id, id)).returning();
    return updated;
  }

  // Fiscal Periods
  async getFiscalPeriods(): Promise<FiscalPeriod[]> {
    return db.select().from(fiscalPeriods).orderBy(desc(fiscalPeriods.startDate));
  }

  async getFiscalPeriodById(id: number): Promise<FiscalPeriod | undefined> {
    const [period] = await db.select().from(fiscalPeriods).where(eq(fiscalPeriods.id, id));
    return period;
  }

  async createFiscalPeriod(period: InsertFiscalPeriod): Promise<FiscalPeriod> {
    const [created] = await db.insert(fiscalPeriods).values(period).returning();
    return created;
  }

  async updateFiscalPeriod(id: number, period: Partial<InsertFiscalPeriod>): Promise<FiscalPeriod> {
    const [updated] = await db.update(fiscalPeriods).set(period).where(eq(fiscalPeriods.id, id)).returning();
    return updated;
  }

  // Invoice Templates
  async getInvoiceTemplates(): Promise<InvoiceTemplate[]> {
    return db.select().from(invoiceTemplates).orderBy(invoiceTemplates.name);
  }

  async getInvoiceTemplateById(id: number): Promise<InvoiceTemplate | undefined> {
    const [template] = await db.select().from(invoiceTemplates).where(eq(invoiceTemplates.id, id));
    return template;
  }

  async createInvoiceTemplate(template: InsertInvoiceTemplate): Promise<InvoiceTemplate> {
    const [created] = await db.insert(invoiceTemplates).values(template).returning();
    return created;
  }

  async updateInvoiceTemplate(id: number, template: Partial<InsertInvoiceTemplate>): Promise<InvoiceTemplate> {
    const [updated] = await db.update(invoiceTemplates).set({ ...template, updatedAt: new Date() }).where(eq(invoiceTemplates.id, id)).returning();
    return updated;
  }

  // Payment Allocations
  async getPaymentAllocations(paymentId: number): Promise<PaymentAllocation[]> {
    return db.select().from(paymentAllocations).where(eq(paymentAllocations.paymentId, paymentId));
  }

  async getAllocationsForBill(vendorBillId: number): Promise<PaymentAllocation[]> {
    return db.select().from(paymentAllocations).where(eq(paymentAllocations.vendorBillId, vendorBillId));
  }

  async getAllocationsForInvoice(invoiceId: number): Promise<PaymentAllocation[]> {
    return db.select().from(paymentAllocations).where(eq(paymentAllocations.invoiceId, invoiceId));
  }

  async createPaymentAllocation(allocation: InsertPaymentAllocation): Promise<PaymentAllocation> {
    const [created] = await db.insert(paymentAllocations).values(allocation).returning();
    return created;
  }

  // AP Aging Report
  async getAPAging(): Promise<Array<{
    vendor: Vendor;
    current: string;
    days1to30: string;
    days31to60: string;
    days61to90: string;
    over90: string;
    total: string;
  }>> {
    const allVendors = await this.getVendors();
    const bills = await this.getVendorBills();
    const today = new Date();
    
    const result: Array<{
      vendor: Vendor;
      current: string;
      days1to30: string;
      days31to60: string;
      days61to90: string;
      over90: string;
      total: string;
    }> = [];

    for (const vendor of allVendors) {
      const vendorBills = bills.filter(b => 
        b.vendorId === vendor.id && 
        b.status !== "paid" &&
        b.status !== "draft"
      );

      let current = 0;
      let days1to30 = 0;
      let days31to60 = 0;
      let days61to90 = 0;
      let over90 = 0;

      for (const bill of vendorBills) {
        const outstanding = parseFloat(bill.totalAmount) - parseFloat(bill.paidAmount || "0");
        if (outstanding <= 0) continue;

        const dueDate = new Date(bill.dueDate);
        const daysPastDue = Math.floor((today.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));

        if (daysPastDue <= 0) {
          current += outstanding;
        } else if (daysPastDue <= 30) {
          days1to30 += outstanding;
        } else if (daysPastDue <= 60) {
          days31to60 += outstanding;
        } else if (daysPastDue <= 90) {
          days61to90 += outstanding;
        } else {
          over90 += outstanding;
        }
      }

      const total = current + days1to30 + days31to60 + days61to90 + over90;
      if (total > 0) {
        result.push({
          vendor,
          current: current.toFixed(2),
          days1to30: days1to30.toFixed(2),
          days31to60: days31to60.toFixed(2),
          days61to90: days61to90.toFixed(2),
          over90: over90.toFixed(2),
          total: total.toFixed(2),
        });
      }
    }

    return result;
  }

  // Line Items
  async getLineItemsForInvoice(invoiceId: number): Promise<LineItem[]> {
    return db.select().from(lineItems).where(eq(lineItems.invoiceId, invoiceId)).orderBy(lineItems.id);
  }

  async createLineItem(item: InsertLineItem): Promise<LineItem> {
    const [created] = await db.insert(lineItems).values(item).returning();
    return created;
  }

  async updateLineItem(id: number, item: Partial<InsertLineItem>): Promise<LineItem> {
    const [updated] = await db.update(lineItems).set(item).where(eq(lineItems.id, id)).returning();
    return updated;
  }

  async deleteLineItem(id: number): Promise<void> {
    await db.delete(lineItems).where(eq(lineItems.id, id));
  }

  async deleteLineItemsForInvoice(invoiceId: number): Promise<void> {
    await db.delete(lineItems).where(eq(lineItems.invoiceId, invoiceId));
  }

  // Invoice Follow-ups
  async getFollowUpsForInvoice(invoiceId: number): Promise<InvoiceFollowUp[]> {
    return db.select().from(invoiceFollowUps).where(eq(invoiceFollowUps.invoiceId, invoiceId)).orderBy(desc(invoiceFollowUps.createdAt));
  }

  async createFollowUp(followUp: InsertInvoiceFollowUp): Promise<InvoiceFollowUp> {
    const [created] = await db.insert(invoiceFollowUps).values(followUp).returning();
    return created;
  }

  async updateFollowUp(id: number, followUp: Partial<InsertInvoiceFollowUp>): Promise<InvoiceFollowUp> {
    const [updated] = await db.update(invoiceFollowUps).set(followUp).where(eq(invoiceFollowUps.id, id)).returning();
    return updated;
  }

  // AR Aging Report
  async getARAging(): Promise<Array<{
    customer: Customer;
    current: string;
    days1to30: string;
    days31to60: string;
    days61to90: string;
    over90: string;
    total: string;
  }>> {
    const allCustomers = await this.getCustomers();
    const allInvoices = await this.getInvoices();
    const today = new Date();
    
    const result: Array<{
      customer: Customer;
      current: string;
      days1to30: string;
      days31to60: string;
      days61to90: string;
      over90: string;
      total: string;
    }> = [];

    for (const customer of allCustomers) {
      const customerInvoices = allInvoices.filter(i => 
        i.customerId === customer.id && 
        i.status !== "paid" &&
        i.status !== "draft"
      );

      let current = 0;
      let days1to30 = 0;
      let days31to60 = 0;
      let days61to90 = 0;
      let over90 = 0;

      for (const invoice of customerInvoices) {
        const outstanding = parseFloat(invoice.totalAmount) - parseFloat(invoice.paidAmount || "0");
        if (outstanding <= 0) continue;

        const dueDate = new Date(invoice.dueDate);
        const daysPastDue = Math.floor((today.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));

        if (daysPastDue <= 0) {
          current += outstanding;
        } else if (daysPastDue <= 30) {
          days1to30 += outstanding;
        } else if (daysPastDue <= 60) {
          days31to60 += outstanding;
        } else if (daysPastDue <= 90) {
          days61to90 += outstanding;
        } else {
          over90 += outstanding;
        }
      }

      const total = current + days1to30 + days31to60 + days61to90 + over90;
      if (total > 0) {
        result.push({
          customer,
          current: current.toFixed(2),
          days1to30: days1to30.toFixed(2),
          days31to60: days31to60.toFixed(2),
          days61to90: days61to90.toFixed(2),
          over90: over90.toFixed(2),
          total: total.toFixed(2),
        });
      }
    }

    return result;
  }
}

export const storage = new DatabaseStorage();
