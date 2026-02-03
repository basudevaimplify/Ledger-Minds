import { db } from "../../config/db";
import { eq, desc, and, sql, gte, lte, between, ne } from "drizzle-orm";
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
  financialStatements,
  statementVersions,
  statementLines,
  statementPacks,
  notifications,
  scheduledJobs,
  billUploadBatches,
  billUploadItems,
  gstReturns,
  gstReturnInvoices,
  gstReconciliations,
  gstReconciliationItems,
  gstMatchingConfig,
  gstPortalCredentials,
  gstAuditLog,
  externalSyncIntegrations,
  syncLogs,
  bankLedgerAccounts,
  misMonthlySnapshots,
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
  type FinancialStatement,
  type InsertFinancialStatement,
  type StatementVersion,
  type InsertStatementVersion,
  type StatementLine,
  type InsertStatementLine,
  type StatementPack,
  type InsertStatementPack,
  type StatementData,
  type Notification,
  type InsertNotification,
  type ScheduledJob,
  type InsertScheduledJob,
  type BillUploadBatch,
  type InsertBillUploadBatch,
  type BillUploadItem,
  type InsertBillUploadItem,
  type GstReturn,
  type InsertGstReturn,
  type GstReturnInvoice,
  type InsertGstReturnInvoice,
  type GstReconciliation,
  type InsertGstReconciliation,
  type GstReconciliationItem,
  type InsertGstReconciliationItem,
  type GstMatchingConfig,
  type InsertGstMatchingConfig,
  type GstPortalCredentials,
  type InsertGstPortalCredentials,
  type GstAuditLog,
  type InsertGstAuditLog,
  type ExternalSyncIntegration,
  type InsertExternalSyncIntegration,
  type SyncLog,
  type InsertSyncLog,
  type BankLedgerAccount,
  type InsertBankLedgerAccount,
  type MisMonthlySnapshot,
  type InsertMisMonthlySnapshot,
  approvalRules,
  fiscalPeriods,
  invoiceTemplates,
} from "@shared/schema";

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUsers(): Promise<User[]>;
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
  deleteFinanceChatMessages(userId: string): Promise<void>;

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

  // Financial Statements
  getFinancialStatements(): Promise<FinancialStatement[]>;
  getFinancialStatementById(id: number): Promise<FinancialStatement | undefined>;
  createFinancialStatement(statement: InsertFinancialStatement): Promise<FinancialStatement>;
  updateFinancialStatement(id: number, statement: Partial<InsertFinancialStatement>): Promise<FinancialStatement>;
  deleteFinancialStatement(id: number): Promise<void>;

  // Statement Versions
  getStatementVersions(statementId: number): Promise<StatementVersion[]>;
  getStatementVersionById(id: number): Promise<StatementVersion | undefined>;
  createStatementVersion(version: InsertStatementVersion): Promise<StatementVersion>;
  updateStatementVersion(id: number, version: Partial<InsertStatementVersion>): Promise<StatementVersion>;
  getLatestVersion(statementId: number): Promise<StatementVersion | undefined>;

  // Statement Lines
  getStatementLines(versionId: number): Promise<StatementLine[]>;
  createStatementLines(lines: InsertStatementLine[]): Promise<StatementLine[]>;
  deleteStatementLines(versionId: number): Promise<void>;

  // Statement Packs
  getStatementPacks(versionId: number): Promise<StatementPack[]>;
  getStatementPackById(id: number): Promise<StatementPack | undefined>;
  createStatementPack(pack: InsertStatementPack): Promise<StatementPack>;
  updateStatementPack(id: number, pack: Partial<InsertStatementPack>): Promise<StatementPack>;
  deleteStatementPack(id: number): Promise<void>;

  // Statement Generation Helpers
  generateProfitLossData(periodId?: number): Promise<StatementData>;
  generateBalanceSheetData(periodId?: number): Promise<StatementData>;
  generateCashFlowData(periodId?: number): Promise<StatementData>;

  // Notifications
  getNotifications(userId: string): Promise<Notification[]>;
  getUnreadNotifications(userId: string): Promise<Notification[]>;
  getNotificationById(id: number): Promise<Notification | undefined>;
  createNotification(notification: InsertNotification): Promise<Notification>;
  markNotificationRead(id: number): Promise<Notification>;
  markAllNotificationsRead(userId: string): Promise<void>;
  dismissNotification(id: number): Promise<Notification>;
  getUnreadCount(userId: string): Promise<number>;

  // Scheduled Jobs
  getScheduledJobs(): Promise<ScheduledJob[]>;
  getScheduledJobByName(jobName: string): Promise<ScheduledJob | undefined>;
  createScheduledJob(job: InsertScheduledJob): Promise<ScheduledJob>;
  updateScheduledJob(jobName: string, job: Partial<InsertScheduledJob>): Promise<ScheduledJob>;
  recordJobRun(jobName: string, result: 'success' | 'failed', error?: string): Promise<void>;

  // Bill Upload Batches
  getBillUploadBatches(): Promise<BillUploadBatch[]>;
  getBillUploadBatchById(id: number): Promise<BillUploadBatch | undefined>;
  createBillUploadBatch(batch: InsertBillUploadBatch): Promise<BillUploadBatch>;
  updateBillUploadBatch(id: number, batch: Partial<InsertBillUploadBatch>): Promise<BillUploadBatch>;

  // Bill Upload Items
  getBillUploadItems(batchId: number): Promise<BillUploadItem[]>;
  getBillUploadItemById(id: number): Promise<BillUploadItem | undefined>;
  createBillUploadItem(item: InsertBillUploadItem): Promise<BillUploadItem>;
  updateBillUploadItem(id: number, item: Partial<InsertBillUploadItem>): Promise<BillUploadItem>;
  getPendingReviewItems(): Promise<BillUploadItem[]>;
}

export class DatabaseStorage implements IStorage {
  // Users
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUsers(): Promise<User[]> {
    return db.select().from(users);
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

  async getJournalsByAccountId(accountId: number): Promise<{ journal: JournalHeader; lines: JournalLine[] }[]> {
    // Get all journal lines for this account in one query
    const accountLines = await db.select()
      .from(journalLines)
      .where(eq(journalLines.accountId, accountId));

    if (accountLines.length === 0) return [];

    // Get unique journal IDs
    const journalIds = Array.from(new Set(accountLines.map(l => l.journalId)));

    // Get all relevant journals in one query
    const journals = await db.select()
      .from(journalHeaders)
      .where(sql`${journalHeaders.id} IN (${sql.join(journalIds.map(id => sql`${id}`), sql`, `)})`)
      .orderBy(desc(journalHeaders.journalDate));

    // Group results
    return journals.map(journal => ({
      journal,
      lines: accountLines.filter(line => line.journalId === journal.id),
    }));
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

  async deleteFinanceChatMessages(userId: string): Promise<void> {
    await db.delete(financeChatMessages).where(eq(financeChatMessages.userId, userId));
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

  // ============================================
  // Financial Statements
  // ============================================
  async getFinancialStatements(): Promise<FinancialStatement[]> {
    return db.select().from(financialStatements).orderBy(desc(financialStatements.createdAt));
  }

  async getFinancialStatementById(id: number): Promise<FinancialStatement | undefined> {
    const [statement] = await db.select().from(financialStatements).where(eq(financialStatements.id, id));
    return statement;
  }

  async createFinancialStatement(statement: InsertFinancialStatement): Promise<FinancialStatement> {
    const [created] = await db.insert(financialStatements).values(statement).returning();
    return created;
  }

  async updateFinancialStatement(id: number, data: Partial<InsertFinancialStatement>): Promise<FinancialStatement> {
    const [updated] = await db.update(financialStatements).set({ ...data, updatedAt: new Date() }).where(eq(financialStatements.id, id)).returning();
    return updated;
  }

  async deleteFinancialStatement(id: number): Promise<void> {
    await db.delete(financialStatements).where(eq(financialStatements.id, id));
  }

  // ============================================
  // Statement Versions
  // ============================================
  async getStatementVersions(statementId: number): Promise<StatementVersion[]> {
    return db.select().from(statementVersions).where(eq(statementVersions.statementId, statementId)).orderBy(desc(statementVersions.versionNumber));
  }

  async getStatementVersionById(id: number): Promise<StatementVersion | undefined> {
    const [version] = await db.select().from(statementVersions).where(eq(statementVersions.id, id));
    return version;
  }

  async createStatementVersion(version: InsertStatementVersion): Promise<StatementVersion> {
    const [created] = await db.insert(statementVersions).values(version).returning();
    return created;
  }

  async updateStatementVersion(id: number, data: Partial<InsertStatementVersion>): Promise<StatementVersion> {
    const [updated] = await db.update(statementVersions).set(data).where(eq(statementVersions.id, id)).returning();
    return updated;
  }

  async getLatestVersion(statementId: number): Promise<StatementVersion | undefined> {
    const [version] = await db.select().from(statementVersions)
      .where(eq(statementVersions.statementId, statementId))
      .orderBy(desc(statementVersions.versionNumber))
      .limit(1);
    return version;
  }

  // ============================================
  // Statement Lines
  // ============================================
  async getStatementLines(versionId: number): Promise<StatementLine[]> {
    return db.select().from(statementLines).where(eq(statementLines.versionId, versionId)).orderBy(statementLines.lineNumber);
  }

  async createStatementLines(lines: InsertStatementLine[]): Promise<StatementLine[]> {
    if (lines.length === 0) return [];
    return db.insert(statementLines).values(lines).returning();
  }

  async deleteStatementLines(versionId: number): Promise<void> {
    await db.delete(statementLines).where(eq(statementLines.versionId, versionId));
  }

  // ============================================
  // Statement Packs
  // ============================================
  async getStatementPacks(versionId: number): Promise<StatementPack[]> {
    return db.select().from(statementPacks).where(eq(statementPacks.versionId, versionId));
  }

  async getStatementPackById(id: number): Promise<StatementPack | undefined> {
    const [pack] = await db.select().from(statementPacks).where(eq(statementPacks.id, id));
    return pack;
  }

  async createStatementPack(pack: InsertStatementPack): Promise<StatementPack> {
    const [created] = await db.insert(statementPacks).values(pack).returning();
    return created;
  }

  async updateStatementPack(id: number, data: Partial<InsertStatementPack>): Promise<StatementPack> {
    const [updated] = await db.update(statementPacks).set(data).where(eq(statementPacks.id, id)).returning();
    return updated;
  }

  async deleteStatementPack(id: number): Promise<void> {
    await db.delete(statementPacks).where(eq(statementPacks.id, id));
  }

  // ============================================
  // Statement Generation Helpers
  // ============================================
  async generateProfitLossData(periodId?: number): Promise<StatementData> {
    const accounts = await this.getChartOfAccounts();
    const revenueAccounts = accounts.filter(a => a.type === "revenue");
    const expenseAccounts = accounts.filter(a => a.type === "expense");

    const lines: StatementData["lines"] = [];
    let lineNumber = 1;
    let totalRevenue = 0;
    let totalExpenses = 0;

    // Revenue Section
    lines.push({ lineNumber: lineNumber++, label: "Revenue", lineType: "header", amount: "0", isBold: true });

    for (const account of revenueAccounts) {
      let amount = 0;
      if (periodId) {
        const balance = await this.getLedgerBalance(account.id, periodId);
        if (balance) {
          amount = parseFloat(balance.closingCredit || "0") - parseFloat(balance.closingDebit || "0");
        }
      } else {
        const balances = await db.select().from(ledgerBalances).where(eq(ledgerBalances.accountId, account.id));
        for (const b of balances) {
          amount += parseFloat(b.closingCredit || "0") - parseFloat(b.closingDebit || "0");
        }
      }
      if (amount !== 0) {
        totalRevenue += amount;
        lines.push({
          lineNumber: lineNumber++,
          label: account.name,
          lineType: "account",
          accountId: account.id,
          accountCode: account.code,
          accountName: account.name,
          amount: amount.toFixed(2),
          indentLevel: 1,
        });
      }
    }

    lines.push({ lineNumber: lineNumber++, label: "Total Revenue", lineType: "subtotal", amount: totalRevenue.toFixed(2), isBold: true });
    lines.push({ lineNumber: lineNumber++, label: "", lineType: "spacer", amount: "0" });

    // Expenses Section
    lines.push({ lineNumber: lineNumber++, label: "Expenses", lineType: "header", amount: "0", isBold: true });

    for (const account of expenseAccounts) {
      let amount = 0;
      if (periodId) {
        const balance = await this.getLedgerBalance(account.id, periodId);
        if (balance) {
          amount = parseFloat(balance.closingDebit || "0") - parseFloat(balance.closingCredit || "0");
        }
      } else {
        const balances = await db.select().from(ledgerBalances).where(eq(ledgerBalances.accountId, account.id));
        for (const b of balances) {
          amount += parseFloat(b.closingDebit || "0") - parseFloat(b.closingCredit || "0");
        }
      }
      if (amount !== 0) {
        totalExpenses += amount;
        lines.push({
          lineNumber: lineNumber++,
          label: account.name,
          lineType: "account",
          accountId: account.id,
          accountCode: account.code,
          accountName: account.name,
          amount: amount.toFixed(2),
          isNegated: true,
          indentLevel: 1,
        });
      }
    }

    lines.push({ lineNumber: lineNumber++, label: "Total Expenses", lineType: "subtotal", amount: totalExpenses.toFixed(2), isBold: true });
    lines.push({ lineNumber: lineNumber++, label: "", lineType: "spacer", amount: "0" });

    // Net Income
    const netIncome = totalRevenue - totalExpenses;
    lines.push({ lineNumber: lineNumber++, label: "Net Income", lineType: "total", amount: netIncome.toFixed(2), isBold: true });

    return {
      generatedAt: new Date().toISOString(),
      lines,
      totals: {
        totalRevenue: totalRevenue.toFixed(2),
        totalExpenses: totalExpenses.toFixed(2),
        netIncome: netIncome.toFixed(2),
      },
    };
  }

  async generateBalanceSheetData(periodId?: number): Promise<StatementData> {
    const accounts = await this.getChartOfAccounts();
    const assetAccounts = accounts.filter(a => a.type === "asset");
    const liabilityAccounts = accounts.filter(a => a.type === "liability");
    const equityAccounts = accounts.filter(a => a.type === "equity");

    const lines: StatementData["lines"] = [];
    let lineNumber = 1;
    let totalAssets = 0;
    let totalLiabilities = 0;
    let totalEquity = 0;

    // Assets Section
    lines.push({ lineNumber: lineNumber++, label: "Assets", lineType: "header", amount: "0", isBold: true });

    for (const account of assetAccounts) {
      let amount = 0;
      if (periodId) {
        const balance = await this.getLedgerBalance(account.id, periodId);
        if (balance) {
          amount = parseFloat(balance.closingDebit || "0") - parseFloat(balance.closingCredit || "0");
        }
      } else {
        const balances = await db.select().from(ledgerBalances).where(eq(ledgerBalances.accountId, account.id));
        for (const b of balances) {
          amount += parseFloat(b.closingDebit || "0") - parseFloat(b.closingCredit || "0");
        }
      }
      if (amount !== 0) {
        totalAssets += amount;
        lines.push({
          lineNumber: lineNumber++,
          label: account.name,
          lineType: "account",
          accountId: account.id,
          accountCode: account.code,
          accountName: account.name,
          amount: amount.toFixed(2),
          indentLevel: 1,
        });
      }
    }

    lines.push({ lineNumber: lineNumber++, label: "Total Assets", lineType: "subtotal", amount: totalAssets.toFixed(2), isBold: true });
    lines.push({ lineNumber: lineNumber++, label: "", lineType: "spacer", amount: "0" });

    // Liabilities Section
    lines.push({ lineNumber: lineNumber++, label: "Liabilities", lineType: "header", amount: "0", isBold: true });

    for (const account of liabilityAccounts) {
      let amount = 0;
      if (periodId) {
        const balance = await this.getLedgerBalance(account.id, periodId);
        if (balance) {
          amount = parseFloat(balance.closingCredit || "0") - parseFloat(balance.closingDebit || "0");
        }
      } else {
        const balances = await db.select().from(ledgerBalances).where(eq(ledgerBalances.accountId, account.id));
        for (const b of balances) {
          amount += parseFloat(b.closingCredit || "0") - parseFloat(b.closingDebit || "0");
        }
      }
      if (amount !== 0) {
        totalLiabilities += amount;
        lines.push({
          lineNumber: lineNumber++,
          label: account.name,
          lineType: "account",
          accountId: account.id,
          accountCode: account.code,
          accountName: account.name,
          amount: amount.toFixed(2),
          indentLevel: 1,
        });
      }
    }

    lines.push({ lineNumber: lineNumber++, label: "Total Liabilities", lineType: "subtotal", amount: totalLiabilities.toFixed(2), isBold: true });
    lines.push({ lineNumber: lineNumber++, label: "", lineType: "spacer", amount: "0" });

    // Equity Section
    lines.push({ lineNumber: lineNumber++, label: "Equity", lineType: "header", amount: "0", isBold: true });

    for (const account of equityAccounts) {
      let amount = 0;
      if (periodId) {
        const balance = await this.getLedgerBalance(account.id, periodId);
        if (balance) {
          amount = parseFloat(balance.closingCredit || "0") - parseFloat(balance.closingDebit || "0");
        }
      } else {
        const balances = await db.select().from(ledgerBalances).where(eq(ledgerBalances.accountId, account.id));
        for (const b of balances) {
          amount += parseFloat(b.closingCredit || "0") - parseFloat(b.closingDebit || "0");
        }
      }
      if (amount !== 0) {
        totalEquity += amount;
        lines.push({
          lineNumber: lineNumber++,
          label: account.name,
          lineType: "account",
          accountId: account.id,
          accountCode: account.code,
          accountName: account.name,
          amount: amount.toFixed(2),
          indentLevel: 1,
        });
      }
    }

    // Add retained earnings (net income from P&L)
    const pnlData = await this.generateProfitLossData(periodId);
    const retainedEarnings = parseFloat(pnlData.totals.netIncome || "0");
    if (retainedEarnings !== 0) {
      totalEquity += retainedEarnings;
      lines.push({
        lineNumber: lineNumber++,
        label: "Retained Earnings (Current Period)",
        lineType: "account",
        amount: retainedEarnings.toFixed(2),
        indentLevel: 1,
      });
    }

    lines.push({ lineNumber: lineNumber++, label: "Total Equity", lineType: "subtotal", amount: totalEquity.toFixed(2), isBold: true });
    lines.push({ lineNumber: lineNumber++, label: "", lineType: "spacer", amount: "0" });

    // Total Liabilities & Equity
    const totalLiabilitiesAndEquity = totalLiabilities + totalEquity;
    lines.push({ lineNumber: lineNumber++, label: "Total Liabilities & Equity", lineType: "total", amount: totalLiabilitiesAndEquity.toFixed(2), isBold: true });

    return {
      generatedAt: new Date().toISOString(),
      lines,
      totals: {
        totalAssets: totalAssets.toFixed(2),
        totalLiabilities: totalLiabilities.toFixed(2),
        totalEquity: totalEquity.toFixed(2),
      },
    };
  }

  async generateCashFlowData(periodId?: number): Promise<StatementData> {
    // Simple cash flow based on payment records
    const allPayments = await this.getPayments();
    const lines: StatementData["lines"] = [];
    let lineNumber = 1;

    let operatingCashIn = 0;
    let operatingCashOut = 0;

    // Filter payments by period if specified
    for (const payment of allPayments) {
      if (payment.status !== "completed") continue;
      const amount = parseFloat(payment.amount);

      if (payment.paymentType === "incoming") {
        operatingCashIn += amount;
      } else {
        operatingCashOut += amount;
      }
    }

    // Operating Activities
    lines.push({ lineNumber: lineNumber++, label: "Cash Flows from Operating Activities", lineType: "header", amount: "0", isBold: true });
    lines.push({ lineNumber: lineNumber++, label: "Cash received from customers", lineType: "account", amount: operatingCashIn.toFixed(2), indentLevel: 1 });
    lines.push({ lineNumber: lineNumber++, label: "Cash paid to vendors", lineType: "account", amount: (-operatingCashOut).toFixed(2), isNegated: true, indentLevel: 1 });

    const netOperating = operatingCashIn - operatingCashOut;
    lines.push({ lineNumber: lineNumber++, label: "Net Cash from Operating Activities", lineType: "subtotal", amount: netOperating.toFixed(2), isBold: true });
    lines.push({ lineNumber: lineNumber++, label: "", lineType: "spacer", amount: "0" });

    // Investing Activities (placeholder)
    lines.push({ lineNumber: lineNumber++, label: "Cash Flows from Investing Activities", lineType: "header", amount: "0", isBold: true });
    lines.push({ lineNumber: lineNumber++, label: "Net Cash from Investing Activities", lineType: "subtotal", amount: "0.00", isBold: true });
    lines.push({ lineNumber: lineNumber++, label: "", lineType: "spacer", amount: "0" });

    // Financing Activities (placeholder)
    lines.push({ lineNumber: lineNumber++, label: "Cash Flows from Financing Activities", lineType: "header", amount: "0", isBold: true });
    lines.push({ lineNumber: lineNumber++, label: "Net Cash from Financing Activities", lineType: "subtotal", amount: "0.00", isBold: true });
    lines.push({ lineNumber: lineNumber++, label: "", lineType: "spacer", amount: "0" });

    // Net Change in Cash
    lines.push({ lineNumber: lineNumber++, label: "Net Change in Cash", lineType: "total", amount: netOperating.toFixed(2), isBold: true });

    return {
      generatedAt: new Date().toISOString(),
      lines,
      totals: {},
    };
  }

  // Notifications
  async getNotifications(userId: string): Promise<Notification[]> {
    return db.select().from(notifications)
      .where(and(eq(notifications.userId, userId), eq(notifications.isDismissed, false)))
      .orderBy(desc(notifications.createdAt));
  }

  async getUnreadNotifications(userId: string): Promise<Notification[]> {
    return db.select().from(notifications)
      .where(and(
        eq(notifications.userId, userId),
        eq(notifications.isRead, false),
        eq(notifications.isDismissed, false)
      ))
      .orderBy(desc(notifications.createdAt));
  }

  async getNotificationById(id: number): Promise<Notification | undefined> {
    const [notification] = await db.select().from(notifications).where(eq(notifications.id, id));
    return notification;
  }

  async createNotification(notification: InsertNotification): Promise<Notification> {
    const [created] = await db.insert(notifications).values(notification).returning();
    return created;
  }

  async markNotificationRead(id: number): Promise<Notification> {
    const [updated] = await db.update(notifications)
      .set({ isRead: true, readAt: new Date() })
      .where(eq(notifications.id, id))
      .returning();
    return updated;
  }

  async markAllNotificationsRead(userId: string): Promise<void> {
    await db.update(notifications)
      .set({ isRead: true, readAt: new Date() })
      .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
  }

  async dismissNotification(id: number): Promise<Notification> {
    const [updated] = await db.update(notifications)
      .set({ isDismissed: true })
      .where(eq(notifications.id, id))
      .returning();
    return updated;
  }

  async getUnreadCount(userId: string): Promise<number> {
    const result = await db.select({ count: sql<number>`count(*)::int` })
      .from(notifications)
      .where(and(
        eq(notifications.userId, userId),
        eq(notifications.isRead, false),
        eq(notifications.isDismissed, false)
      ));
    return result[0]?.count ?? 0;
  }

  // Scheduled Jobs
  async getScheduledJobs(): Promise<ScheduledJob[]> {
    return db.select().from(scheduledJobs).orderBy(scheduledJobs.jobName);
  }

  async getScheduledJobByName(jobName: string): Promise<ScheduledJob | undefined> {
    const [job] = await db.select().from(scheduledJobs).where(eq(scheduledJobs.jobName, jobName));
    return job;
  }

  async createScheduledJob(job: InsertScheduledJob): Promise<ScheduledJob> {
    const [created] = await db.insert(scheduledJobs).values(job).returning();
    return created;
  }

  async updateScheduledJob(jobName: string, job: Partial<InsertScheduledJob>): Promise<ScheduledJob> {
    const [updated] = await db.update(scheduledJobs)
      .set({ ...job, updatedAt: new Date() })
      .where(eq(scheduledJobs.jobName, jobName))
      .returning();
    return updated;
  }

  async recordJobRun(jobName: string, result: 'success' | 'failed', error?: string): Promise<void> {
    await db.update(scheduledJobs)
      .set({
        lastRunAt: new Date(),
        lastResult: result,
        lastError: result === 'failed' ? error : null,
        runCount: sql`run_count + 1`,
        status: 'active',
        updatedAt: new Date(),
      })
      .where(eq(scheduledJobs.jobName, jobName));
  }

  // Bill Upload Batches
  async getBillUploadBatches(): Promise<BillUploadBatch[]> {
    return db.select().from(billUploadBatches).orderBy(desc(billUploadBatches.createdAt));
  }

  async getBillUploadBatchById(id: number): Promise<BillUploadBatch | undefined> {
    const [batch] = await db.select().from(billUploadBatches).where(eq(billUploadBatches.id, id));
    return batch;
  }

  async createBillUploadBatch(batch: InsertBillUploadBatch): Promise<BillUploadBatch> {
    const [created] = await db.insert(billUploadBatches).values(batch).returning();
    return created;
  }

  async updateBillUploadBatch(id: number, batch: Partial<InsertBillUploadBatch>): Promise<BillUploadBatch> {
    const [updated] = await db.update(billUploadBatches)
      .set(batch)
      .where(eq(billUploadBatches.id, id))
      .returning();
    return updated;
  }

  // Bill Upload Items
  async getBillUploadItems(batchId: number): Promise<BillUploadItem[]> {
    return db.select().from(billUploadItems)
      .where(eq(billUploadItems.batchId, batchId))
      .orderBy(billUploadItems.createdAt);
  }

  async getBillUploadItemById(id: number): Promise<BillUploadItem | undefined> {
    const [item] = await db.select().from(billUploadItems).where(eq(billUploadItems.id, id));
    return item;
  }

  async createBillUploadItem(item: InsertBillUploadItem): Promise<BillUploadItem> {
    const [created] = await db.insert(billUploadItems).values(item).returning();
    return created;
  }

  async updateBillUploadItem(id: number, item: Partial<InsertBillUploadItem>): Promise<BillUploadItem> {
    const [updated] = await db.update(billUploadItems)
      .set({ ...item, updatedAt: new Date() })
      .where(eq(billUploadItems.id, id))
      .returning();
    return updated;
  }

  async getPendingReviewItems(): Promise<BillUploadItem[]> {
    return db.select().from(billUploadItems)
      .where(eq(billUploadItems.status, "review"))
      .orderBy(desc(billUploadItems.createdAt));
  }

  // GST Returns
  async getGstReturns(gstin?: string): Promise<GstReturn[]> {
    if (gstin) {
      return db.select().from(gstReturns)
        .where(eq(gstReturns.gstin, gstin))
        .orderBy(desc(gstReturns.uploadedAt));
    }
    return db.select().from(gstReturns).orderBy(desc(gstReturns.uploadedAt));
  }

  async getGstReturnById(id: number): Promise<GstReturn | undefined> {
    const [ret] = await db.select().from(gstReturns).where(eq(gstReturns.id, id));
    return ret;
  }

  async createGstReturn(ret: InsertGstReturn): Promise<GstReturn> {
    const [created] = await db.insert(gstReturns).values(ret).returning();
    return created;
  }

  async updateGstReturn(id: number, ret: Partial<InsertGstReturn>): Promise<GstReturn> {
    const [updated] = await db.update(gstReturns)
      .set(ret)
      .where(eq(gstReturns.id, id))
      .returning();
    return updated;
  }

  // GST Return Invoices
  async getGstReturnInvoices(returnId: number): Promise<GstReturnInvoice[]> {
    return db.select().from(gstReturnInvoices)
      .where(eq(gstReturnInvoices.returnId, returnId))
      .orderBy(gstReturnInvoices.invoiceDate);
  }

  async getGstReturnInvoiceById(id: number): Promise<GstReturnInvoice | undefined> {
    const [inv] = await db.select().from(gstReturnInvoices).where(eq(gstReturnInvoices.id, id));
    return inv;
  }

  async createGstReturnInvoice(inv: InsertGstReturnInvoice): Promise<GstReturnInvoice> {
    const [created] = await db.insert(gstReturnInvoices).values(inv).returning();
    return created;
  }

  async createGstReturnInvoices(invs: InsertGstReturnInvoice[]): Promise<GstReturnInvoice[]> {
    if (invs.length === 0) return [];
    return db.insert(gstReturnInvoices).values(invs).returning();
  }

  // GST Reconciliations
  async getGstReconciliations(gstin?: string): Promise<GstReconciliation[]> {
    if (gstin) {
      return db.select().from(gstReconciliations)
        .where(eq(gstReconciliations.gstin, gstin))
        .orderBy(desc(gstReconciliations.createdAt));
    }
    return db.select().from(gstReconciliations).orderBy(desc(gstReconciliations.createdAt));
  }

  async getGstReconciliationById(id: number): Promise<GstReconciliation | undefined> {
    const [rec] = await db.select().from(gstReconciliations).where(eq(gstReconciliations.id, id));
    return rec;
  }

  async getGstReconciliationByPeriod(gstin: string, period: string): Promise<GstReconciliation | undefined> {
    const [rec] = await db.select().from(gstReconciliations)
      .where(and(eq(gstReconciliations.gstin, gstin), eq(gstReconciliations.returnPeriod, period)));
    return rec;
  }

  async createGstReconciliation(rec: InsertGstReconciliation): Promise<GstReconciliation> {
    const [created] = await db.insert(gstReconciliations).values(rec).returning();
    return created;
  }

  async updateGstReconciliation(id: number, rec: Partial<InsertGstReconciliation>): Promise<GstReconciliation> {
    const [updated] = await db.update(gstReconciliations)
      .set({ ...rec, updatedAt: new Date() })
      .where(eq(gstReconciliations.id, id))
      .returning();
    return updated;
  }

  // GST Reconciliation Items
  async getGstReconciliationItems(reconciliationId: number): Promise<GstReconciliationItem[]> {
    return db.select().from(gstReconciliationItems)
      .where(eq(gstReconciliationItems.reconciliationId, reconciliationId))
      .orderBy(gstReconciliationItems.matchStatus);
  }

  async getGstReconciliationItemById(id: number): Promise<GstReconciliationItem | undefined> {
    const [item] = await db.select().from(gstReconciliationItems).where(eq(gstReconciliationItems.id, id));
    return item;
  }

  async createGstReconciliationItem(item: InsertGstReconciliationItem): Promise<GstReconciliationItem> {
    const [created] = await db.insert(gstReconciliationItems).values(item).returning();
    return created;
  }

  async createGstReconciliationItems(items: InsertGstReconciliationItem[]): Promise<GstReconciliationItem[]> {
    if (items.length === 0) return [];
    return db.insert(gstReconciliationItems).values(items).returning();
  }

  async updateGstReconciliationItem(id: number, item: Partial<InsertGstReconciliationItem>): Promise<GstReconciliationItem> {
    const [updated] = await db.update(gstReconciliationItems)
      .set({ ...item, updatedAt: new Date() })
      .where(eq(gstReconciliationItems.id, id))
      .returning();
    return updated;
  }

  async bulkUpdateGstReconciliationItems(ids: number[], item: Partial<InsertGstReconciliationItem>): Promise<number> {
    const result = await db.update(gstReconciliationItems)
      .set({ ...item, updatedAt: new Date() })
      .where(sql`${gstReconciliationItems.id} = ANY(${ids})`);
    return ids.length;
  }

  // GST Matching Config
  async getGstMatchingConfigs(gstin?: string): Promise<GstMatchingConfig[]> {
    if (gstin) {
      return db.select().from(gstMatchingConfig)
        .where(eq(gstMatchingConfig.gstin, gstin));
    }
    return db.select().from(gstMatchingConfig);
  }

  async getDefaultGstMatchingConfig(): Promise<GstMatchingConfig | undefined> {
    const [config] = await db.select().from(gstMatchingConfig)
      .where(eq(gstMatchingConfig.isDefault, true));
    return config;
  }

  async createGstMatchingConfig(config: InsertGstMatchingConfig): Promise<GstMatchingConfig> {
    const [created] = await db.insert(gstMatchingConfig).values(config).returning();
    return created;
  }

  async updateGstMatchingConfig(id: number, config: Partial<InsertGstMatchingConfig>): Promise<GstMatchingConfig> {
    const [updated] = await db.update(gstMatchingConfig)
      .set({ ...config, updatedAt: new Date() })
      .where(eq(gstMatchingConfig.id, id))
      .returning();
    return updated;
  }

  // GST Portal Credentials
  async getGstPortalCredentials(gstin: string): Promise<GstPortalCredentials | undefined> {
    const [cred] = await db.select().from(gstPortalCredentials)
      .where(eq(gstPortalCredentials.gstin, gstin));
    return cred;
  }

  async getAllGstPortalCredentials(): Promise<GstPortalCredentials[]> {
    return db.select().from(gstPortalCredentials).where(eq(gstPortalCredentials.isActive, true));
  }

  async upsertGstPortalCredentials(cred: InsertGstPortalCredentials): Promise<GstPortalCredentials> {
    const existing = await this.getGstPortalCredentials(cred.gstin);
    if (existing) {
      const [updated] = await db.update(gstPortalCredentials)
        .set({ ...cred, updatedAt: new Date() })
        .where(eq(gstPortalCredentials.gstin, cred.gstin))
        .returning();
      return updated;
    }
    const [created] = await db.insert(gstPortalCredentials).values(cred).returning();
    return created;
  }

  // GST Audit Log
  async createGstAuditLog(log: InsertGstAuditLog): Promise<GstAuditLog> {
    const [created] = await db.insert(gstAuditLog).values(log).returning();
    return created;
  }

  async getGstAuditLogs(gstin?: string, limit = 100): Promise<GstAuditLog[]> {
    if (gstin) {
      return db.select().from(gstAuditLog)
        .where(eq(gstAuditLog.gstin, gstin))
        .orderBy(desc(gstAuditLog.createdAt))
        .limit(limit);
    }
    return db.select().from(gstAuditLog)
      .orderBy(desc(gstAuditLog.createdAt))
      .limit(limit);
  }

  // External Sync Integrations
  async getExternalSyncIntegrations(): Promise<ExternalSyncIntegration[]> {
    return db.select().from(externalSyncIntegrations);
  }

  async getExternalSyncIntegrationById(id: number): Promise<ExternalSyncIntegration | undefined> {
    const [integration] = await db.select().from(externalSyncIntegrations)
      .where(eq(externalSyncIntegrations.id, id));
    return integration;
  }

  async getExternalSyncIntegrationByName(name: string): Promise<ExternalSyncIntegration | undefined> {
    const [integration] = await db.select().from(externalSyncIntegrations)
      .where(eq(externalSyncIntegrations.name, name));
    return integration;
  }

  async createExternalSyncIntegration(integration: InsertExternalSyncIntegration): Promise<ExternalSyncIntegration> {
    const [created] = await db.insert(externalSyncIntegrations).values(integration).returning();
    return created;
  }

  async updateExternalSyncIntegration(id: number, integration: Partial<InsertExternalSyncIntegration>): Promise<ExternalSyncIntegration> {
    const [updated] = await db.update(externalSyncIntegrations)
      .set({ ...integration, updatedAt: new Date() })
      .where(eq(externalSyncIntegrations.id, id))
      .returning();
    return updated;
  }

  async deleteExternalSyncIntegration(id: number): Promise<void> {
    await db.delete(externalSyncIntegrations).where(eq(externalSyncIntegrations.id, id));
  }

  // Sync Logs
  async getSyncLogs(integrationId?: number, limit = 100): Promise<SyncLog[]> {
    if (integrationId) {
      return db.select().from(syncLogs)
        .where(eq(syncLogs.integrationId, integrationId))
        .orderBy(desc(syncLogs.startedAt))
        .limit(limit);
    }
    return db.select().from(syncLogs)
      .orderBy(desc(syncLogs.startedAt))
      .limit(limit);
  }

  async createSyncLog(log: InsertSyncLog): Promise<SyncLog> {
    const [created] = await db.insert(syncLogs).values(log).returning();
    return created;
  }

  async updateSyncLog(id: number, log: Partial<InsertSyncLog>): Promise<SyncLog> {
    const [updated] = await db.update(syncLogs)
      .set(log)
      .where(eq(syncLogs.id, id))
      .returning();
    return updated;
  }

  // Bank Ledger Accounts
  async getBankLedgerAccounts(): Promise<BankLedgerAccount[]> {
    return db.select().from(bankLedgerAccounts)
      .where(eq(bankLedgerAccounts.isActive, true));
  }

  async getBankLedgerAccountById(id: number): Promise<BankLedgerAccount | undefined> {
    const [account] = await db.select().from(bankLedgerAccounts)
      .where(eq(bankLedgerAccounts.id, id));
    return account;
  }

  async createBankLedgerAccount(account: InsertBankLedgerAccount): Promise<BankLedgerAccount> {
    const [created] = await db.insert(bankLedgerAccounts).values(account).returning();
    return created;
  }

  async updateBankLedgerAccount(id: number, account: Partial<InsertBankLedgerAccount>): Promise<BankLedgerAccount> {
    const [updated] = await db.update(bankLedgerAccounts)
      .set({ ...account, updatedAt: new Date() })
      .where(eq(bankLedgerAccounts.id, id))
      .returning();
    return updated;
  }

  async getTotalCashBalance(): Promise<number> {
    const accounts = await this.getBankLedgerAccounts();
    return accounts.reduce((sum, acc) => sum + parseFloat(acc.currentBalance || "0"), 0);
  }

  // MIS Monthly Snapshots
  async getMisMonthlySnapshots(year?: number, limit = 12): Promise<MisMonthlySnapshot[]> {
    if (year) {
      return db.select().from(misMonthlySnapshots)
        .where(eq(misMonthlySnapshots.year, year))
        .orderBy(desc(misMonthlySnapshots.year), desc(misMonthlySnapshots.month))
        .limit(limit);
    }
    return db.select().from(misMonthlySnapshots)
      .orderBy(desc(misMonthlySnapshots.year), desc(misMonthlySnapshots.month))
      .limit(limit);
  }

  async getMisMonthlySnapshot(year: number, month: number): Promise<MisMonthlySnapshot | undefined> {
    const [snapshot] = await db.select().from(misMonthlySnapshots)
      .where(and(
        eq(misMonthlySnapshots.year, year),
        eq(misMonthlySnapshots.month, month)
      ));
    return snapshot;
  }

  async createMisMonthlySnapshot(snapshot: InsertMisMonthlySnapshot): Promise<MisMonthlySnapshot> {
    const [created] = await db.insert(misMonthlySnapshots).values(snapshot).returning();
    return created;
  }

  async updateMisMonthlySnapshot(id: number, snapshot: Partial<InsertMisMonthlySnapshot>): Promise<MisMonthlySnapshot> {
    const [updated] = await db.update(misMonthlySnapshots)
      .set({ ...snapshot, lastUpdated: new Date() })
      .where(eq(misMonthlySnapshots.id, id))
      .returning();
    return updated;
  }

  async upsertMisMonthlySnapshot(snapshot: InsertMisMonthlySnapshot): Promise<MisMonthlySnapshot> {
    const existing = await this.getMisMonthlySnapshot(snapshot.year, snapshot.month);
    if (existing) {
      return this.updateMisMonthlySnapshot(existing.id, snapshot);
    }
    return this.createMisMonthlySnapshot(snapshot);
  }

  // MIS Dashboard Calculations
  async calculateMisMetrics(year: number, month: number): Promise<{
    revenue: number;
    expenses: number;
    netProfit: number;
    receivables: number;
    payables: number;
    dso: number;
    dpo: number;
    burnRate: number;
    expensesByCategory: { category: string; amount: number; percentage: number }[];
  }> {
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0);

    // Get invoices for revenue
    const invoiceList = await db.select().from(invoices)
      .where(and(
        gte(invoices.invoiceDate, startDate),
        lte(invoices.invoiceDate, endDate)
      ));
    const revenue = invoiceList.reduce((sum, inv) => sum + parseFloat(inv.totalAmount || "0"), 0);

    // Get bills for expenses
    const billList = await db.select().from(vendorBills)
      .where(and(
        gte(vendorBills.billDate, startDate),
        lte(vendorBills.billDate, endDate)
      ));
    const expenses = billList.reduce((sum, bill) => sum + parseFloat(bill.totalAmount || "0"), 0);

    // Net profit
    const netProfit = revenue - expenses;

    // Get outstanding receivables
    const arList = await db.select({
      total: invoices.totalAmount,
      paid: invoices.paidAmount
    }).from(invoices).where(
      and(
        ne(invoices.status, "draft"),
        ne(invoices.status, "pending_approval"),
        ne(invoices.status, "paid"),
        ne(invoices.status, "void")
      )
    );
    const receivables = arList.reduce((sum, inv) => sum + (parseFloat(inv.total || "0") - parseFloat(inv.paid || "0")), 0);

    // Get outstanding payables
    const apList = await db.select({
      total: vendorBills.totalAmount,
      paid: vendorBills.paidAmount
    }).from(vendorBills).where(
      and(
        ne(vendorBills.status, "draft"),
        ne(vendorBills.status, "pending_review"),
        ne(vendorBills.status, "paid"),
        ne(vendorBills.status, "void")
      )
    );
    const payables = apList.reduce((sum, bill) => sum + (parseFloat(bill.total || "0") - parseFloat(bill.paid || "0")), 0);

    // DSO = (Average Receivables / Revenue) * Days in Period
    const daysInMonth = endDate.getDate();
    const dso = revenue > 0 ? (receivables / revenue) * daysInMonth : 0;

    // DPO = (Average Payables / Expenses) * Days in Period
    const dpo = expenses > 0 ? (payables / expenses) * daysInMonth : 0;

    // Burn rate (monthly operating expenses)
    const burnRate = expenses;

    // Expenses by category (grouped by ledger account type)
    const expensesByCategory: { category: string; amount: number; percentage: number }[] = [];
    const categoryMap = new Map<string, number>();

    for (const bill of billList) {
      const category = bill.gstTreatment || "Other";
      categoryMap.set(category, (categoryMap.get(category) || 0) + parseFloat(bill.totalAmount || "0"));
    }

    for (const [category, amount] of Array.from(categoryMap.entries())) {
      expensesByCategory.push({
        category,
        amount,
        percentage: expenses > 0 ? (amount / expenses) * 100 : 0,
      });
    }

    expensesByCategory.sort((a, b) => b.amount - a.amount);

    return {
      revenue,
      expenses,
      netProfit,
      receivables,
      payables,
      dso: Math.round(dso * 10) / 10,
      dpo: Math.round(dpo * 10) / 10,
      burnRate,
      expensesByCategory,
    };
  }

  // Aging Report for Dashboard (Task 14B)
  async getAgingReport(type: "ar" | "ap"): Promise<{ label: string; amount: number; count: number }[]> {
    const today = new Date();
    // Buckets: Current (Not due), 1-30 days overdue, 31-60, 61-90, >90
    const resultBuckets = [
      { label: "Current", amount: 0, count: 0 },
      { label: "1-30 Days", amount: 0, count: 0 },
      { label: "31-60 Days", amount: 0, count: 0 },
      { label: "61-90 Days", amount: 0, count: 0 },
      { label: "Over 90 Days", amount: 0, count: 0 },
    ];

    let items: { dueDate: Date; totalAmount: string | null; paidAmount?: string | null }[] = [];

    if (type === "ar") {
      // Accounts Receivable (Invoices)
      // Statuses that owe money: approved, sent, partially_paid, overdue
      // Exclude: draft, pending_approval (not yet valid debt), paid, void
      items = await db.select({
        dueDate: invoices.dueDate,
        totalAmount: invoices.totalAmount,
        paidAmount: invoices.paidAmount
      }).from(invoices).where(
        and(
          ne(invoices.status, "draft"),
          ne(invoices.status, "pending_approval"),
          ne(invoices.status, "paid"),
          ne(invoices.status, "void")
        )
      );
    } else {
      // Accounts Payable (Vendor Bills)
      // Statuses that we owe: approved, posted, partially_paid
      // Exclude: draft, pending_review, paid, void
      items = await db.select({
        dueDate: vendorBills.dueDate,
        totalAmount: vendorBills.totalAmount,
        paidAmount: vendorBills.paidAmount
      }).from(vendorBills).where(
        and(
          ne(vendorBills.status, "draft"),
          ne(vendorBills.status, "pending_review"),
          ne(vendorBills.status, "paid"),
          ne(vendorBills.status, "void")
        )
      );
    }

    for (const item of items) {
      const total = parseFloat(item.totalAmount || "0");
      const paid = parseFloat(item.paidAmount || "0");
      const balance = total - paid;

      if (balance <= 0.01) continue; // Skip fully paid/negligible

      const due = new Date(item.dueDate);
      const diffTime = today.getTime() - due.getTime(); // Positive = Overdue
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays <= 0) {
        resultBuckets[0].amount += balance;
        resultBuckets[0].count++;
      } else if (diffDays <= 30) {
        resultBuckets[1].amount += balance;
        resultBuckets[1].count++;
      } else if (diffDays <= 60) {
        resultBuckets[2].amount += balance;
        resultBuckets[2].count++;
      } else if (diffDays <= 90) {
        resultBuckets[3].amount += balance;
        resultBuckets[3].count++;
      } else {
        resultBuckets[4].amount += balance;
        resultBuckets[4].count++;
      }
    }

    // Round amounts to 2 decimals
    return resultBuckets.map(b => ({
      ...b,
      amount: Math.round(b.amount * 100) / 100,
    }));
  }

  // Dashboard Helpers (Task 14C)
  async getPendingApprovalsCount(): Promise<number> {
    const result = await db.select({ count: sql<number>`count(*)` })
      .from(approvalRequests)
      .where(eq(approvalRequests.status, "pending"));
    return Number(result[0]?.count || 0);
  }

  async getActiveCustomersCount(): Promise<number> {
    const result = await db.select({ count: sql<number>`count(*)` })
      .from(customers)
      .where(eq(customers.isActive, true));
    return Number(result[0]?.count || 0);
  }

  async getActiveVendorsCount(): Promise<number> {
    const result = await db.select({ count: sql<number>`count(*)` })
      .from(vendors)
      .where(eq(vendors.isActive, true));
    return Number(result[0]?.count || 0);
  }
}

export const storage = new DatabaseStorage();
