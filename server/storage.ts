import { db } from "./db";
import { eq, desc, and } from "drizzle-orm";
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
  budgets,
  bankStatements,
  bankTransactions,
  closeCycles,
  closeTasks,
  closeEvidence,
  approvalRequests,
  auditLogs,
  financeChatMessages,
  roles,
  userRoles,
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
  type Payment,
  type InsertPayment,
  type JournalHeader,
  type InsertJournalHeader,
  type Budget,
  type InsertBudget,
  type BankTransaction,
  type InsertBankTransaction,
  type CloseCycle,
  type InsertCloseCycle,
  type CloseTask,
  type InsertCloseTask,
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
  type Document,
  type InsertDocument,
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
  
  // Journals
  getJournals(): Promise<JournalHeader[]>;
  getJournalById(id: number): Promise<JournalHeader | undefined>;
  createJournal(journal: InsertJournalHeader): Promise<JournalHeader>;
  updateJournal(id: number, journal: Partial<InsertJournalHeader>): Promise<JournalHeader>;
  
  // Budgets
  getBudgets(): Promise<Budget[]>;
  getBudgetById(id: number): Promise<Budget | undefined>;
  createBudget(budget: InsertBudget): Promise<Budget>;
  updateBudget(id: number, budget: Partial<InsertBudget>): Promise<Budget>;
  
  // Bank Transactions
  getBankTransactions(): Promise<BankTransaction[]>;
  
  // Close Cycles
  getCloseCycles(): Promise<CloseCycle[]>;
  getCloseTasks(cycleId?: number): Promise<CloseTask[]>;
  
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
    const [updated] = await db.update(journalHeaders).set(journal).where(eq(journalHeaders.id, id)).returning();
    return updated;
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
  async getBankTransactions(): Promise<BankTransaction[]> {
    return db.select().from(bankTransactions).orderBy(desc(bankTransactions.transactionDate));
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
}

export const storage = new DatabaseStorage();
