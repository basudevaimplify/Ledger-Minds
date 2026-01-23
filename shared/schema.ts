import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, serial, integer, decimal, timestamp, boolean, jsonb, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Re-export auth models
export * from "./models/auth";
export * from "./models/chat";

// ============================================
// RBAC - Roles and Permissions
// ============================================
export const roles = pgTable("roles", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  description: text("description"),
  permissions: jsonb("permissions").$type<string[]>().default([]),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const userRoles = pgTable("user_roles", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  roleId: integer("role_id").notNull().references(() => roles.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ============================================
// Chart of Accounts
// ============================================
export const chartOfAccounts = pgTable("chart_of_accounts", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 20 }).notNull().unique(),
  name: text("name").notNull(),
  type: text("type").notNull(), // asset, liability, equity, revenue, expense
  parentId: integer("parent_id"),
  description: text("description"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ============================================
// Cost Centers / Departments
// ============================================
export const costCenters = pgTable("cost_centers", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 20 }).notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  managerId: varchar("manager_id"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ============================================
// Tax Codes
// ============================================
export const taxCodes = pgTable("tax_codes", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 20 }).notNull().unique(),
  name: text("name").notNull(),
  rate: decimal("rate", { precision: 5, scale: 2 }).notNull(),
  description: text("description"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ============================================
// Customers (AR)
// ============================================
export const customers = pgTable("customers", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 20 }).notNull().unique(),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  address: text("address"),
  taxId: text("tax_id"),
  paymentTerms: integer("payment_terms").default(30),
  creditLimit: decimal("credit_limit", { precision: 15, scale: 2 }),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ============================================
// Vendors (AP)
// ============================================
export const vendors = pgTable("vendors", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 20 }).notNull().unique(),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  address: text("address"),
  taxId: text("tax_id"),
  paymentTerms: integer("payment_terms").default(30),
  bankDetails: jsonb("bank_details"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ============================================
// Documents (uploaded files)
// ============================================
export const documents = pgTable("documents", {
  id: serial("id").primaryKey(),
  fileName: text("file_name").notNull(),
  fileType: text("file_type").notNull(),
  fileSize: integer("file_size"),
  filePath: text("file_path"),
  fileHash: text("file_hash"), // SHA-256 hash for duplicate detection
  documentType: text("document_type"), // vendor_invoice, receipt, bank_statement, credit_note, purchase_order, expense_receipt
  status: text("status").default("pending").notNull(), // pending, classifying, classified, extracted, exception, reviewed, linked
  extractedData: jsonb("extracted_data").$type<ExtractedDocumentData>(),
  confidenceScore: decimal("confidence_score", { precision: 5, scale: 2 }),
  classificationConfidence: decimal("classification_confidence", { precision: 5, scale: 2 }),
  extractionConfidence: decimal("extraction_confidence", { precision: 5, scale: 2 }),
  aiNotes: text("ai_notes"), // AI reasoning/clarification questions
  linkedEntityType: text("linked_entity_type"), // vendor_bill, invoice, payment, close_task, journal
  linkedEntityId: integer("linked_entity_id"),
  isDuplicate: boolean("is_duplicate").default(false),
  duplicateOfId: integer("duplicate_of_id"),
  uploadedBy: varchar("uploaded_by"),
  accessRoles: jsonb("access_roles").$type<string[]>().default([]), // Document ACL
  retentionDays: integer("retention_days").default(2555), // ~7 years default
  expiresAt: timestamp("expires_at"),
  processedAt: timestamp("processed_at"),
  reviewedBy: varchar("reviewed_by"),
  reviewedAt: timestamp("reviewed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Extracted document data structure
export interface ExtractedDocumentData {
  vendor?: { name?: string; taxId?: string; address?: string };
  customer?: { name?: string; taxId?: string; address?: string };
  invoiceNumber?: string;
  date?: string;
  dueDate?: string;
  subtotal?: number;
  taxAmount?: number;
  totalAmount?: number;
  currency?: string;
  lineItems?: Array<{
    description?: string;
    quantity?: number;
    unitPrice?: number;
    amount?: number;
  }>;
  bankDetails?: { accountNumber?: string; routingNumber?: string; bankName?: string };
  reference?: string;
  notes?: string;
  rawText?: string;
}

// ============================================
// Vendor Bills (AP)
// ============================================
export const vendorBills = pgTable("vendor_bills", {
  id: serial("id").primaryKey(),
  billNumber: varchar("bill_number", { length: 50 }).notNull().unique(),
  vendorId: integer("vendor_id").notNull().references(() => vendors.id),
  documentId: integer("document_id").references(() => documents.id),
  billDate: timestamp("bill_date").notNull(),
  dueDate: timestamp("due_date").notNull(),
  subtotal: decimal("subtotal", { precision: 15, scale: 2 }).notNull(),
  taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).default("0"),
  totalAmount: decimal("total_amount", { precision: 15, scale: 2 }).notNull(),
  paidAmount: decimal("paid_amount", { precision: 15, scale: 2 }).default("0"),
  status: text("status").default("draft").notNull(), // draft, pending_review, approved, posted, paid, partially_paid
  costCenterId: integer("cost_center_id").references(() => costCenters.id),
  notes: text("notes"),
  
  // GSTIN and Tax Compliance (India)
  vendorGstin: varchar("vendor_gstin", { length: 15 }),
  extractedGstin: varchar("extracted_gstin", { length: 15 }), // From document OCR
  gstinMismatch: boolean("gstin_mismatch").default(false),
  
  // GST Treatment
  gstTreatment: text("gst_treatment"), // registered, unregistered, composition, uin_holder, overseas, sez
  placeOfSupply: varchar("place_of_supply", { length: 50 }),
  isInterState: boolean("is_inter_state").default(false),
  
  // GST Amounts Breakdown
  cgstAmount: decimal("cgst_amount", { precision: 15, scale: 2 }).default("0"),
  sgstAmount: decimal("sgst_amount", { precision: 15, scale: 2 }).default("0"),
  igstAmount: decimal("igst_amount", { precision: 15, scale: 2 }).default("0"),
  cessAmount: decimal("cess_amount", { precision: 15, scale: 2 }).default("0"),
  
  // Self-TDS (TDS to be deducted by payer)
  isSelfTds: boolean("is_self_tds").default(false),
  tdsSection: varchar("tds_section", { length: 10 }), // 194C, 194J, etc.
  tdsRate: decimal("tds_rate", { precision: 5, scale: 2 }),
  tdsAmount: decimal("tds_amount", { precision: 15, scale: 2 }).default("0"),
  
  // Reverse Charge Mechanism (RCM)
  isRcm: boolean("is_rcm").default(false),
  rcmGstAmount: decimal("rcm_gst_amount", { precision: 15, scale: 2 }).default("0"),
  
  // Extracted data for review
  extractedVendorName: text("extracted_vendor_name"),
  extractedVendorAddress: text("extracted_vendor_address"),
  vendorNameMismatch: boolean("vendor_name_mismatch").default(false),
  vendorAddressMismatch: boolean("vendor_address_mismatch").default(false),
  
  // Ledger mapping
  expenseAccountId: integer("expense_account_id").references(() => chartOfAccounts.id),
  
  // Upload tracking
  uploadBatchId: integer("upload_batch_id"),
  
  createdBy: varchar("created_by"),
  approvedBy: varchar("approved_by"),
  approvedAt: timestamp("approved_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ============================================
// Bill Upload Batches (for tracking bulk uploads)
// ============================================
export const billUploadBatches = pgTable("bill_upload_batches", {
  id: serial("id").primaryKey(),
  batchName: text("batch_name"),
  uploadType: text("upload_type").notNull(), // file, excel, drag_drop
  totalFiles: integer("total_files").default(0),
  processedFiles: integer("processed_files").default(0),
  successCount: integer("success_count").default(0),
  failedCount: integer("failed_count").default(0),
  status: text("status").default("pending").notNull(), // pending, processing, completed, failed, review_pending
  errorLog: jsonb("error_log").$type<{ row?: number; file?: string; message: string; timestamp: string }[]>().default([]),
  processingLog: jsonb("processing_log").$type<{ file: string; status: string; message?: string; timestamp: string }[]>().default([]),
  createdBy: varchar("created_by"),
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ============================================
// Bill Upload Items (individual files in a batch)
// ============================================
export const billUploadItems = pgTable("bill_upload_items", {
  id: serial("id").primaryKey(),
  batchId: integer("batch_id").notNull().references(() => billUploadBatches.id),
  fileName: text("file_name").notNull(),
  fileSize: integer("file_size"),
  fileType: text("file_type"),
  status: text("status").default("pending").notNull(), // pending, processing, extracted, review, approved, synced, failed
  extractedData: jsonb("extracted_data").$type<ExtractedDocumentData>(),
  vendorId: integer("vendor_id").references(() => vendors.id),
  vendorBillId: integer("vendor_bill_id").references(() => vendorBills.id),
  mismatchFlags: jsonb("mismatch_flags").$type<{ gstin?: boolean; name?: boolean; address?: boolean }>().default({}),
  errorMessage: text("error_message"),
  reviewNotes: text("review_notes"),
  reviewedBy: varchar("reviewed_by"),
  reviewedAt: timestamp("reviewed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ============================================
// Invoices (AR)
// ============================================
export const invoices = pgTable("invoices", {
  id: serial("id").primaryKey(),
  invoiceNumber: varchar("invoice_number", { length: 50 }).notNull().unique(),
  customerId: integer("customer_id").notNull().references(() => customers.id),
  invoiceDate: timestamp("invoice_date").notNull(),
  dueDate: timestamp("due_date").notNull(),
  subtotal: decimal("subtotal", { precision: 15, scale: 2 }).notNull(),
  taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).default("0"),
  totalAmount: decimal("total_amount", { precision: 15, scale: 2 }).notNull(),
  paidAmount: decimal("paid_amount", { precision: 15, scale: 2 }).default("0"),
  status: text("status").default("draft").notNull(), // draft, pending_approval, approved, sent, paid, partially_paid, overdue
  terms: text("terms"),
  notes: text("notes"),
  createdBy: varchar("created_by"),
  approvedBy: varchar("approved_by"),
  approvedAt: timestamp("approved_at"),
  sentAt: timestamp("sent_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ============================================
// Invoice/Bill Line Items
// ============================================
export const lineItems = pgTable("line_items", {
  id: serial("id").primaryKey(),
  invoiceId: integer("invoice_id").references(() => invoices.id),
  vendorBillId: integer("vendor_bill_id").references(() => vendorBills.id),
  description: text("description").notNull(),
  quantity: decimal("quantity", { precision: 10, scale: 2 }).default("1"),
  unitPrice: decimal("unit_price", { precision: 15, scale: 2 }).notNull(),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
  accountId: integer("account_id").references(() => chartOfAccounts.id),
  taxCodeId: integer("tax_code_id").references(() => taxCodes.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ============================================
// Payments
// ============================================
export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  paymentNumber: varchar("payment_number", { length: 50 }).notNull().unique(),
  paymentType: text("payment_type").notNull(), // incoming, outgoing
  paymentDate: timestamp("payment_date").notNull(),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
  paymentMethod: text("payment_method"), // bank_transfer, check, cash, card
  reference: text("reference"),
  bankReference: text("bank_reference"),
  vendorId: integer("vendor_id").references(() => vendors.id),
  customerId: integer("customer_id").references(() => customers.id),
  status: text("status").default("pending").notNull(), // pending, completed, failed
  notes: text("notes"),
  createdBy: varchar("created_by"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ============================================
// Payment Allocations
// ============================================
export const paymentAllocations = pgTable("payment_allocations", {
  id: serial("id").primaryKey(),
  paymentId: integer("payment_id").notNull().references(() => payments.id),
  invoiceId: integer("invoice_id").references(() => invoices.id),
  vendorBillId: integer("vendor_bill_id").references(() => vendorBills.id),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ============================================
// Journal Entries
// ============================================
export const journalHeaders = pgTable("journal_headers", {
  id: serial("id").primaryKey(),
  journalNumber: varchar("journal_number", { length: 50 }).notNull().unique(),
  journalDate: timestamp("journal_date").notNull(),
  description: text("description"),
  reference: text("reference"),
  sourceType: text("source_type"), // manual, invoice, bill, payment, expense, reversal
  sourceId: integer("source_id"),
  status: text("status").default("draft").notNull(), // draft, pending_review, approved, posted, reversed
  periodId: integer("period_id").references(() => fiscalPeriods.id),
  totalDebit: decimal("total_debit", { precision: 15, scale: 2 }).default("0"),
  totalCredit: decimal("total_credit", { precision: 15, scale: 2 }).default("0"),
  reversalOfId: integer("reversal_of_id"), // Points to original journal if this is a reversal
  reversedById: integer("reversed_by_id"), // Points to reversal journal if this was reversed
  isAdjustment: boolean("is_adjustment").default(false),
  createdBy: varchar("created_by"),
  submittedBy: varchar("submitted_by"),
  submittedAt: timestamp("submitted_at"),
  reviewedBy: varchar("reviewed_by"),
  reviewedAt: timestamp("reviewed_at"),
  approvedBy: varchar("approved_by"),
  approvedAt: timestamp("approved_at"),
  postedBy: varchar("posted_by"),
  postedAt: timestamp("posted_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const journalLines = pgTable("journal_lines", {
  id: serial("id").primaryKey(),
  journalId: integer("journal_id").notNull().references(() => journalHeaders.id),
  lineNumber: integer("line_number").default(1),
  accountId: integer("account_id").notNull().references(() => chartOfAccounts.id),
  debit: decimal("debit", { precision: 15, scale: 2 }).default("0"),
  credit: decimal("credit", { precision: 15, scale: 2 }).default("0"),
  description: text("description"),
  costCenterId: integer("cost_center_id").references(() => costCenters.id),
  taxCodeId: integer("tax_code_id").references(() => taxCodes.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ============================================
// General Ledger Balances
// ============================================
export const ledgerBalances = pgTable("ledger_balances", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull().references(() => chartOfAccounts.id),
  periodId: integer("period_id").notNull().references(() => fiscalPeriods.id),
  openingDebit: decimal("opening_debit", { precision: 15, scale: 2 }).default("0"),
  openingCredit: decimal("opening_credit", { precision: 15, scale: 2 }).default("0"),
  periodDebit: decimal("period_debit", { precision: 15, scale: 2 }).default("0"),
  periodCredit: decimal("period_credit", { precision: 15, scale: 2 }).default("0"),
  closingDebit: decimal("closing_debit", { precision: 15, scale: 2 }).default("0"),
  closingCredit: decimal("closing_credit", { precision: 15, scale: 2 }).default("0"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  index("idx_ledger_account_period").on(table.accountId, table.periodId),
]);

// ============================================
// Budgets
// ============================================
export const budgets = pgTable("budgets", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  periodStart: timestamp("period_start").notNull(),
  periodEnd: timestamp("period_end").notNull(),
  costCenterId: integer("cost_center_id").references(() => costCenters.id),
  accountId: integer("account_id").references(() => chartOfAccounts.id),
  budgetAmount: decimal("budget_amount", { precision: 15, scale: 2 }).notNull(),
  actualAmount: decimal("actual_amount", { precision: 15, scale: 2 }).default("0"),
  status: text("status").default("active").notNull(),
  notes: text("notes"),
  varianceCommentary: text("variance_commentary"),
  commentaryUpdatedAt: timestamp("commentary_updated_at"),
  commentaryUpdatedBy: varchar("commentary_updated_by"),
  createdBy: varchar("created_by"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ============================================
// Bank Statements & Transactions
// ============================================
export const bankStatements = pgTable("bank_statements", {
  id: serial("id").primaryKey(),
  bankName: text("bank_name").notNull(),
  accountNumber: text("account_number"),
  statementDate: timestamp("statement_date").notNull(),
  openingBalance: decimal("opening_balance", { precision: 15, scale: 2 }),
  closingBalance: decimal("closing_balance", { precision: 15, scale: 2 }),
  documentId: integer("document_id").references(() => documents.id),
  status: text("status").default("imported").notNull(), // imported, reconciling, reconciled
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const bankTransactions = pgTable("bank_transactions", {
  id: serial("id").primaryKey(),
  statementId: integer("statement_id").notNull().references(() => bankStatements.id),
  transactionDate: timestamp("transaction_date").notNull(),
  description: text("description"),
  reference: text("reference"),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
  type: text("type").notNull(), // debit, credit
  matchStatus: text("match_status").default("unmatched").notNull(), // unmatched, matched, exception, self_transfer
  matchedPaymentId: integer("matched_payment_id").references(() => payments.id),
  // Self-transfer detection fields
  isSelfTransfer: boolean("is_self_transfer").default(false),
  pairedTransactionId: integer("paired_transaction_id"), // Reference to the matching transaction in another account
  transferType: text("transfer_type"), // internal, interbank, cash_deposit, cash_withdrawal
  // India tax compliance fields (TDS & GST)
  taxCategory: text("tax_category"), // tds_194c, tds_194j, tds_194h, tds_194i, gst_18, gst_12, gst_5, gst_exempt, no_tax
  tdsRate: decimal("tds_rate", { precision: 5, scale: 2 }), // TDS percentage applied
  tdsAmount: decimal("tds_amount", { precision: 15, scale: 2 }), // TDS withheld amount
  gstRate: decimal("gst_rate", { precision: 5, scale: 2 }), // GST percentage
  gstAmount: decimal("gst_amount", { precision: 15, scale: 2 }), // GST amount
  hsnSacCode: text("hsn_sac_code"), // HSN/SAC code for GST
  ledgerAccountId: integer("ledger_account_id").references(() => chartOfAccounts.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ============================================
// Period Close
// ============================================
export const closeCycles = pgTable("close_cycles", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  periodType: text("period_type").notNull(), // monthly, quarterly, annual
  periodStart: timestamp("period_start").notNull(),
  periodEnd: timestamp("period_end").notNull(),
  status: text("status").default("open").notNull(), // open, in_progress, closed
  closedAt: timestamp("closed_at"),
  closedBy: varchar("closed_by"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const closeTasks = pgTable("close_tasks", {
  id: serial("id").primaryKey(),
  cycleId: integer("cycle_id").notNull().references(() => closeCycles.id),
  name: text("name").notNull(),
  description: text("description"),
  assigneeId: varchar("assignee_id"),
  dueDate: timestamp("due_date"),
  status: text("status").default("pending").notNull(), // pending, in_progress, completed, blocked
  order: integer("order").default(0),
  dependsOnTaskId: integer("depends_on_task_id"),
  completedAt: timestamp("completed_at"),
  completedBy: varchar("completed_by"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const closeEvidence = pgTable("close_evidence", {
  id: serial("id").primaryKey(),
  taskId: integer("task_id").notNull().references(() => closeTasks.id),
  documentId: integer("document_id").references(() => documents.id),
  description: text("description"),
  uploadedBy: varchar("uploaded_by"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ============================================
// Compliance Tracker
// ============================================
export const complianceCategories = pgTable("compliance_categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  color: text("color").default("#6366f1"), // For calendar display
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const complianceItems = pgTable("compliance_items", {
  id: serial("id").primaryKey(),
  categoryId: integer("category_id").references(() => complianceCategories.id),
  name: text("name").notNull(),
  description: text("description"),
  filingType: text("filing_type").notNull(), // tax_filing, regulatory_report, license_renewal, audit, etc.
  frequency: text("frequency").notNull(), // one_time, monthly, quarterly, annual
  dueDate: timestamp("due_date").notNull(),
  reminderDays: integer("reminder_days").default(7), // Days before due date to remind
  escalationDays: integer("escalation_days").default(3), // Days before due to escalate
  assigneeId: varchar("assignee_id"),
  status: text("status").default("pending").notNull(), // pending, in_progress, completed, overdue
  completedAt: timestamp("completed_at"),
  completedBy: varchar("completed_by"),
  notes: text("notes"),
  priority: text("priority").default("medium"), // low, medium, high, critical
  recurrenceParentId: integer("recurrence_parent_id"), // For recurring items
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const complianceEvidence = pgTable("compliance_evidence", {
  id: serial("id").primaryKey(),
  complianceItemId: integer("compliance_item_id").notNull().references(() => complianceItems.id),
  documentId: integer("document_id").references(() => documents.id),
  description: text("description"),
  uploadedBy: varchar("uploaded_by"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const complianceReminders = pgTable("compliance_reminders", {
  id: serial("id").primaryKey(),
  complianceItemId: integer("compliance_item_id").notNull().references(() => complianceItems.id),
  reminderType: text("reminder_type").notNull(), // upcoming, due_soon, overdue, escalation
  scheduledFor: timestamp("scheduled_for").notNull(),
  sentAt: timestamp("sent_at"),
  recipientId: varchar("recipient_id"),
  message: text("message"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ============================================
// Approval Rules Configuration
// ============================================
export const approvalRules = pgTable("approval_rules", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  entityType: text("entity_type").notNull(), // vendor_bill, invoice, journal, payment, expense
  minAmount: decimal("min_amount", { precision: 15, scale: 2 }),
  maxAmount: decimal("max_amount", { precision: 15, scale: 2 }),
  requiredRoles: jsonb("required_roles").$type<string[]>().default([]), // roles that can approve
  requiredApprovals: integer("required_approvals").default(1), // number of approvals needed
  autoApproveBelow: decimal("auto_approve_below", { precision: 15, scale: 2 }), // auto-approve if below this amount
  escalateAfterHours: integer("escalate_after_hours"), // escalate if not approved within hours
  escalateToRole: text("escalate_to_role"), // role to escalate to
  isActive: boolean("is_active").default(true).notNull(),
  priority: integer("priority").default(0), // higher priority rules checked first
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ============================================
// Fiscal Periods Configuration
// ============================================
export const fiscalPeriods = pgTable("fiscal_periods", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(), // e.g., "January 2025", "Q1 2025", "FY 2025"
  periodType: text("period_type").notNull(), // month, quarter, year
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date").notNull(),
  fiscalYear: integer("fiscal_year").notNull(),
  fiscalMonth: integer("fiscal_month"), // 1-12 for months
  fiscalQuarter: integer("fiscal_quarter"), // 1-4 for quarters
  status: text("status").default("open").notNull(), // open, soft_close, hard_close
  softCloseAt: timestamp("soft_close_at"),
  softCloseBy: varchar("soft_close_by"),
  hardCloseAt: timestamp("hard_close_at"),
  hardCloseBy: varchar("hard_close_by"),
  allowPostingAfterSoftClose: boolean("allow_posting_after_soft_close").default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ============================================
// Invoice Templates Configuration
// ============================================
export const invoiceTemplates = pgTable("invoice_templates", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  templateType: text("template_type").notNull(), // customer_invoice, vendor_bill, receipt
  isDefault: boolean("is_default").default(false),
  // Branding
  logoUrl: text("logo_url"),
  companyName: text("company_name"),
  companyAddress: text("company_address"),
  companyPhone: text("company_phone"),
  companyEmail: text("company_email"),
  companyTaxId: text("company_tax_id"),
  // Numbering
  numberPrefix: text("number_prefix"), // e.g., "INV-", "BILL-"
  numberSuffix: text("number_suffix"),
  nextNumber: integer("next_number").default(1),
  numberPadding: integer("number_padding").default(4), // e.g., 4 = "0001"
  // Terms & Conditions
  defaultPaymentTerms: integer("default_payment_terms").default(30),
  termsAndConditions: text("terms_and_conditions"),
  footerNotes: text("footer_notes"),
  // Styling
  primaryColor: text("primary_color").default("#000000"),
  accentColor: text("accent_color").default("#666666"),
  fontFamily: text("font_family").default("Inter"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ============================================
// Approval Workflows
// ============================================
export const approvalRequests = pgTable("approval_requests", {
  id: serial("id").primaryKey(),
  entityType: text("entity_type").notNull(), // invoice, vendor_bill, journal, payment
  entityId: integer("entity_id").notNull(),
  requestedBy: varchar("requested_by").notNull(),
  requestedAt: timestamp("requested_at").defaultNow().notNull(),
  status: text("status").default("pending").notNull(), // pending, approved, rejected
  approverId: varchar("approver_id"),
  approvedAt: timestamp("approved_at"),
  comments: text("comments"),
  amount: decimal("amount", { precision: 15, scale: 2 }),
});

// ============================================
// Audit Logs
// ============================================
export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id"),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: integer("entity_id"),
  oldValues: jsonb("old_values"),
  newValues: jsonb("new_values"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("idx_audit_logs_entity").on(table.entityType, table.entityId),
  index("idx_audit_logs_user").on(table.userId),
  index("idx_audit_logs_created").on(table.createdAt),
]);

// ============================================
// Notifications (in-app notification system)
// ============================================
export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  type: text("type").notNull(), // approval_pending, overdue_invoice, reconciliation_pending, compliance_due, close_task_due, variance_alert
  title: text("title").notNull(),
  message: text("message").notNull(),
  priority: text("priority").default("normal").notNull(), // low, normal, high, urgent
  entityType: text("entity_type"), // invoice, vendor_bill, approval, compliance, close_task, budget
  entityId: integer("entity_id"),
  actionUrl: text("action_url"), // URL to navigate to
  isRead: boolean("is_read").default(false).notNull(),
  readAt: timestamp("read_at"),
  isDismissed: boolean("is_dismissed").default(false).notNull(),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  index("idx_notifications_user").on(table.userId),
  index("idx_notifications_unread").on(table.userId, table.isRead),
]);

// ============================================
// Scheduled Jobs (background job tracking)
// ============================================
export const scheduledJobs = pgTable("scheduled_jobs", {
  id: serial("id").primaryKey(),
  jobName: text("job_name").notNull().unique(),
  schedule: text("schedule").notNull(), // cron expression
  lastRunAt: timestamp("last_run_at"),
  nextRunAt: timestamp("next_run_at"),
  status: text("status").default("active").notNull(), // active, paused, running
  lastResult: text("last_result"), // success, failed
  lastError: text("last_error"),
  runCount: integer("run_count").default(0).notNull(),
  isEnabled: boolean("is_enabled").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ============================================
// Finance Chat Messages (for AI agent)
// ============================================
export const financeChatMessages = pgTable("finance_chat_messages", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  role: text("role").notNull(), // user, assistant, system
  content: text("content").notNull(),
  metadata: jsonb("metadata"), // action type, entity references, etc.
  status: text("status").default("completed"), // pending_confirmation, completed, cancelled
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ============================================
// Invoice Follow-ups (AR tracking)
// ============================================
export const invoiceFollowUps = pgTable("invoice_follow_ups", {
  id: serial("id").primaryKey(),
  invoiceId: integer("invoice_id").notNull().references(() => invoices.id),
  followUpType: text("follow_up_type").notNull(), // reminder, overdue_notice, final_notice, collection
  draftContent: text("draft_content"), // AI-generated draft message
  sentContent: text("sent_content"), // Actual sent message (may be edited)
  status: text("status").default("draft").notNull(), // draft, sent, cancelled
  scheduledFor: timestamp("scheduled_for"), // When to send
  sentAt: timestamp("sent_at"),
  sentBy: varchar("sent_by"),
  sentVia: text("sent_via"), // email, sms, mail
  recipientEmail: text("recipient_email"),
  recipientName: text("recipient_name"),
  notes: text("notes"),
  createdBy: varchar("created_by"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ============================================
// Financial Statements
// ============================================
export const financialStatements = pgTable("financial_statements", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull(), // trial_balance, profit_loss, balance_sheet, cash_flow
  periodId: integer("period_id").references(() => fiscalPeriods.id),
  periodStart: timestamp("period_start"),
  periodEnd: timestamp("period_end"),
  description: text("description"),
  createdBy: varchar("created_by"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const statementVersions = pgTable("statement_versions", {
  id: serial("id").primaryKey(),
  statementId: integer("statement_id").notNull().references(() => financialStatements.id),
  versionNumber: integer("version_number").notNull().default(1),
  status: text("status").notNull().default("draft"), // draft, pending_review, approved, published
  data: jsonb("data").$type<StatementData>(), // Snapshot of computed statement data
  notes: text("notes"),
  createdBy: varchar("created_by"),
  approvedBy: varchar("approved_by"),
  approvedAt: timestamp("approved_at"),
  publishedBy: varchar("published_by"),
  publishedAt: timestamp("published_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const statementLines = pgTable("statement_lines", {
  id: serial("id").primaryKey(),
  versionId: integer("version_id").notNull().references(() => statementVersions.id),
  lineNumber: integer("line_number").notNull(),
  label: text("label").notNull(),
  lineType: text("line_type").notNull(), // header, account, subtotal, total, spacer
  accountId: integer("account_id").references(() => chartOfAccounts.id),
  accountCode: varchar("account_code", { length: 20 }),
  accountName: text("account_name"),
  amount: decimal("amount", { precision: 15, scale: 2 }).default("0"),
  isNegated: boolean("is_negated").default(false), // For expense display in P&L
  indentLevel: integer("indent_level").default(0),
  isBold: boolean("is_bold").default(false),
  isHidden: boolean("is_hidden").default(false), // For investor pack sanitization
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const statementPacks = pgTable("statement_packs", {
  id: serial("id").primaryKey(),
  versionId: integer("version_id").notNull().references(() => statementVersions.id),
  packType: text("pack_type").notNull(), // leadership, investor, board, audit
  name: text("name").notNull(),
  description: text("description"),
  includeDetails: boolean("include_details").default(true), // Show account-level details
  hiddenLineIds: jsonb("hidden_line_ids").$type<number[]>().default([]), // Lines to hide in this pack
  redactedLabels: jsonb("redacted_labels").$type<Record<number, string>>().default({}), // Line ID -> replacement label
  allowedRoles: jsonb("allowed_roles").$type<string[]>().default([]), // Role names that can view this pack
  publishedAt: timestamp("published_at"),
  publishedBy: varchar("published_by"),
  createdBy: varchar("created_by"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Type definitions for statement data structure
export interface StatementLineData {
  lineNumber: number;
  label: string;
  lineType: "header" | "account" | "subtotal" | "total" | "spacer";
  accountId?: number;
  accountCode?: string;
  accountName?: string;
  amount: string;
  isNegated?: boolean;
  indentLevel?: number;
  isBold?: boolean;
}

export interface StatementData {
  generatedAt: string;
  periodStart?: string;
  periodEnd?: string;
  lines: StatementLineData[];
  totals: {
    totalAssets?: string;
    totalLiabilities?: string;
    totalEquity?: string;
    totalRevenue?: string;
    totalExpenses?: string;
    netIncome?: string;
    totalDebit?: string;
    totalCredit?: string;
  };
}

// ============================================
// GST Reconciliation (GSTR-2B/2A)
// ============================================
export const gstReturns = pgTable("gst_returns", {
  id: serial("id").primaryKey(),
  gstin: varchar("gstin", { length: 15 }).notNull(),
  returnType: text("return_type").notNull(), // gstr2a, gstr2b
  returnPeriod: varchar("return_period", { length: 7 }).notNull(), // MMYYYY format
  uploadedAt: timestamp("uploaded_at").defaultNow().notNull(),
  uploadedBy: varchar("uploaded_by"),
  sourceType: text("source_type").default("upload"), // upload, api_sync
  fileName: text("file_name"),
  fileSize: integer("file_size"),
  totalInvoices: integer("total_invoices").default(0),
  totalTaxableValue: decimal("total_taxable_value", { precision: 15, scale: 2 }).default("0"),
  totalIgst: decimal("total_igst", { precision: 15, scale: 2 }).default("0"),
  totalCgst: decimal("total_cgst", { precision: 15, scale: 2 }).default("0"),
  totalSgst: decimal("total_sgst", { precision: 15, scale: 2 }).default("0"),
  totalCess: decimal("total_cess", { precision: 15, scale: 2 }).default("0"),
  status: text("status").default("active"), // active, superseded
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const gstReturnInvoices = pgTable("gst_return_invoices", {
  id: serial("id").primaryKey(),
  returnId: integer("return_id").notNull().references(() => gstReturns.id),
  supplierGstin: varchar("supplier_gstin", { length: 15 }).notNull(),
  supplierName: text("supplier_name"),
  invoiceNumber: text("invoice_number").notNull(),
  invoiceDate: timestamp("invoice_date"),
  invoiceType: text("invoice_type"), // B2B, B2BA, CDNR, CDNRA, ISD, IMPG, IMPGSEZ
  placeOfSupply: varchar("place_of_supply", { length: 2 }),
  reverseCharge: boolean("reverse_charge").default(false),
  taxableValue: decimal("taxable_value", { precision: 15, scale: 2 }).default("0"),
  igstAmount: decimal("igst_amount", { precision: 15, scale: 2 }).default("0"),
  cgstAmount: decimal("cgst_amount", { precision: 15, scale: 2 }).default("0"),
  sgstAmount: decimal("sgst_amount", { precision: 15, scale: 2 }).default("0"),
  cessAmount: decimal("cess_amount", { precision: 15, scale: 2 }).default("0"),
  gstRate: decimal("gst_rate", { precision: 5, scale: 2 }),
  itcAvailable: text("itc_available"), // Y, N
  itcReason: text("itc_reason"),
  noteType: text("note_type"), // C (credit), D (debit) for CDN
  noteNumber: text("note_number"),
  noteDate: timestamp("note_date"),
  originalInvoiceNumber: text("original_invoice_number"), // For amendments/CDN
  originalInvoiceDate: timestamp("original_invoice_date"),
  filingStatus: text("filing_status"), // filed, amended
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  returnIdIdx: index("gst_return_inv_return_idx").on(table.returnId),
  supplierGstinIdx: index("gst_return_inv_gstin_idx").on(table.supplierGstin),
}));

export const gstReconciliations = pgTable("gst_reconciliations", {
  id: serial("id").primaryKey(),
  gstin: varchar("gstin", { length: 15 }).notNull(),
  returnPeriod: varchar("return_period", { length: 7 }).notNull(), // MMYYYY format
  returnId: integer("return_id").references(() => gstReturns.id),
  status: text("status").default("draft"), // draft, in_progress, completed, locked
  totalGstrInvoices: integer("total_gstr_invoices").default(0),
  totalPurchaseInvoices: integer("total_purchase_invoices").default(0),
  matchedCount: integer("matched_count").default(0),
  mismatchedCount: integer("mismatched_count").default(0),
  missingInGstrCount: integer("missing_in_gstr_count").default(0),
  missingInBooksCount: integer("missing_in_books_count").default(0),
  eligibleItc: decimal("eligible_itc", { precision: 15, scale: 2 }).default("0"),
  ineligibleItc: decimal("ineligible_itc", { precision: 15, scale: 2 }).default("0"),
  reversedItc: decimal("reversed_itc", { precision: 15, scale: 2 }).default("0"),
  carryForwardItc: decimal("carry_forward_itc", { precision: 15, scale: 2 }).default("0"),
  table4Data: jsonb("table4_data").$type<{
    igst: { eligible: string; ineligible: string; reversed: string };
    cgst: { eligible: string; ineligible: string; reversed: string };
    sgst: { eligible: string; ineligible: string; reversed: string };
    cess: { eligible: string; ineligible: string; reversed: string };
  }>(),
  reconciledBy: varchar("reconciled_by"),
  reconciledAt: timestamp("reconciled_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const gstReconciliationItems = pgTable("gst_reconciliation_items", {
  id: serial("id").primaryKey(),
  reconciliationId: integer("reconciliation_id").notNull().references(() => gstReconciliations.id),
  gstrInvoiceId: integer("gstr_invoice_id").references(() => gstReturnInvoices.id),
  vendorBillId: integer("vendor_bill_id").references(() => vendorBills.id),
  matchStatus: text("match_status").notNull(), // matched, mismatched, missing_in_gstr, missing_in_books, pending
  matchType: text("match_type"), // exact, fuzzy, manual
  matchScore: integer("match_score"), // 0-100 confidence score
  mismatchReasons: jsonb("mismatch_reasons").$type<{
    invoiceNumber?: boolean;
    invoiceDate?: boolean;
    taxableValue?: boolean;
    igst?: boolean;
    cgst?: boolean;
    sgst?: boolean;
    supplierGstin?: boolean;
  }>(),
  varianceAmount: decimal("variance_amount", { precision: 15, scale: 2 }),
  action: text("action"), // accept, reject, defer, amend
  actionReason: text("action_reason"),
  actionBy: varchar("action_by"),
  actionAt: timestamp("action_at"),
  itcClaimStatus: text("itc_claim_status"), // claimed, not_claimed, reversed, ineligible
  itcAmount: decimal("itc_amount", { precision: 15, scale: 2 }),
  carryForwardPeriod: varchar("carry_forward_period", { length: 7 }), // For missing invoices
  isCarriedForward: boolean("is_carried_forward").default(false),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  reconciliationIdIdx: index("gst_recon_item_recon_idx").on(table.reconciliationId),
  matchStatusIdx: index("gst_recon_item_status_idx").on(table.matchStatus),
}));

export const gstMatchingConfig = pgTable("gst_matching_config", {
  id: serial("id").primaryKey(),
  gstin: varchar("gstin", { length: 15 }),
  configName: text("config_name").notNull(),
  invoiceNumberTolerance: text("invoice_number_tolerance").default("exact"), // exact, prefix, fuzzy
  invoiceDateToleranceDays: integer("invoice_date_tolerance_days").default(0),
  taxableValueTolerancePercent: decimal("taxable_value_tolerance_percent", { precision: 5, scale: 2 }).default("0"),
  taxAmountTolerancePercent: decimal("tax_amount_tolerance_percent", { precision: 5, scale: 2 }).default("0"),
  absoluteToleranceAmount: decimal("absolute_tolerance_amount", { precision: 15, scale: 2 }).default("1"),
  autoMatchThreshold: integer("auto_match_threshold").default(95), // Score above which to auto-match
  fuzzyMatchEnabled: boolean("fuzzy_match_enabled").default(true),
  isDefault: boolean("is_default").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const gstPortalCredentials = pgTable("gst_portal_credentials", {
  id: serial("id").primaryKey(),
  gstin: varchar("gstin", { length: 15 }).notNull().unique(),
  username: text("username"),
  lastSyncAt: timestamp("last_sync_at"),
  syncStatus: text("sync_status"), // pending, in_progress, success, failed
  syncError: text("sync_error"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const gstAuditLog = pgTable("gst_audit_log", {
  id: serial("id").primaryKey(),
  gstin: varchar("gstin", { length: 15 }),
  action: text("action").notNull(), // upload, sync, match, reconcile, claim_itc, reverse_itc
  entityType: text("entity_type"), // return, invoice, reconciliation
  entityId: integer("entity_id"),
  details: jsonb("details"),
  performedBy: varchar("performed_by"),
  ipAddress: varchar("ip_address", { length: 45 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ============================================
// External Sync Integrations (Zoho/Tally)
// ============================================
export const externalSyncIntegrations = pgTable("external_sync_integrations", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(), // zoho_books, tally_prime, quickbooks
  displayName: text("display_name").notNull(),
  type: text("type").notNull(), // accounting, erp
  status: text("status").notNull().default("disconnected"), // connected, disconnected, error
  connectionDetails: jsonb("connection_details"), // API keys, tokens (encrypted)
  syncConfig: jsonb("sync_config").$type<{
    syncFrequency: "manual" | "hourly" | "daily" | "realtime";
    syncEntities: string[]; // invoices, bills, payments, journal_entries
    autoSync: boolean;
  }>(),
  lastSyncAt: timestamp("last_sync_at"),
  lastSyncStatus: text("last_sync_status"), // success, partial, failed
  lastSyncError: text("last_sync_error"),
  syncStats: jsonb("sync_stats").$type<{
    invoicesSynced: number;
    billsSynced: number;
    paymentsSynced: number;
    journalsSynced: number;
    lastSyncDuration: number; // seconds
  }>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const syncLogs = pgTable("sync_logs", {
  id: serial("id").primaryKey(),
  integrationId: integer("integration_id").references(() => externalSyncIntegrations.id),
  syncType: text("sync_type").notNull(), // full, incremental, manual
  direction: text("direction").notNull(), // inbound, outbound
  status: text("status").notNull(), // started, in_progress, completed, failed
  entityType: text("entity_type"), // invoices, bills, payments
  recordsProcessed: integer("records_processed").default(0),
  recordsFailed: integer("records_failed").default(0),
  errorDetails: jsonb("error_details"),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
  performedBy: varchar("performed_by"),
});

// ============================================
// Bank Ledger Accounts (Cash Position)
// ============================================
export const bankLedgerAccounts = pgTable("bank_ledger_accounts", {
  id: serial("id").primaryKey(),
  accountName: text("account_name").notNull(),
  bankName: text("bank_name").notNull(),
  accountNumber: varchar("account_number", { length: 50 }),
  accountType: text("account_type").notNull(), // current, savings, fixed_deposit, cash
  currency: varchar("currency", { length: 3 }).notNull().default("INR"),
  currentBalance: decimal("current_balance", { precision: 15, scale: 2 }).notNull().default("0"),
  availableBalance: decimal("available_balance", { precision: 15, scale: 2 }),
  linkedCoaId: integer("linked_coa_id").references(() => chartOfAccounts.id),
  externalId: text("external_id"), // ID from Zoho/Tally
  externalSource: text("external_source"), // zoho_books, tally_prime
  lastReconciled: timestamp("last_reconciled"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ============================================
// MIS Monthly Snapshots (P&L, Metrics)
// ============================================
export const misMonthlySnapshots = pgTable("mis_monthly_snapshots", {
  id: serial("id").primaryKey(),
  year: integer("year").notNull(),
  month: integer("month").notNull(), // 1-12
  periodLabel: varchar("period_label", { length: 20 }).notNull(), // "Jan 2025"
  
  // P&L Metrics
  totalRevenue: decimal("total_revenue", { precision: 15, scale: 2 }).notNull().default("0"),
  totalExpenses: decimal("total_expenses", { precision: 15, scale: 2 }).notNull().default("0"),
  grossProfit: decimal("gross_profit", { precision: 15, scale: 2 }).notNull().default("0"),
  netProfit: decimal("net_profit", { precision: 15, scale: 2 }).notNull().default("0"),
  netProfitMargin: decimal("net_profit_margin", { precision: 5, scale: 2 }), // percentage
  
  // Burn Rate & Runway
  operatingExpenses: decimal("operating_expenses", { precision: 15, scale: 2 }).notNull().default("0"),
  burnRate: decimal("burn_rate", { precision: 15, scale: 2 }), // monthly cash burn
  cashBalance: decimal("cash_balance", { precision: 15, scale: 2 }), // total cash at month end
  runwayMonths: decimal("runway_months", { precision: 5, scale: 1 }), // months of runway
  
  // Receivables & Payables
  totalReceivables: decimal("total_receivables", { precision: 15, scale: 2 }).notNull().default("0"),
  totalPayables: decimal("total_payables", { precision: 15, scale: 2 }).notNull().default("0"),
  dso: decimal("dso", { precision: 5, scale: 1 }), // Days Sales Outstanding
  dpo: decimal("dpo", { precision: 5, scale: 1 }), // Days Payable Outstanding
  
  // Expense Breakdown
  expensesByCategory: jsonb("expenses_by_category").$type<{
    category: string;
    amount: number;
    percentage: number;
  }[]>(),
  
  // Data Source
  dataSource: text("data_source").notNull().default("calculated"), // calculated, zoho, tally
  lastUpdated: timestamp("last_updated").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  yearMonthIdx: index("mis_year_month_idx").on(table.year, table.month),
}));

// ============================================
// Insert Schemas & Types
// ============================================
export const insertGstReturnSchema = createInsertSchema(gstReturns).omit({ id: true, createdAt: true });
export const insertGstReturnInvoiceSchema = createInsertSchema(gstReturnInvoices).omit({ id: true, createdAt: true });
export const insertGstReconciliationSchema = createInsertSchema(gstReconciliations).omit({ id: true, createdAt: true, updatedAt: true });
export const insertGstReconciliationItemSchema = createInsertSchema(gstReconciliationItems).omit({ id: true, createdAt: true, updatedAt: true });
export const insertGstMatchingConfigSchema = createInsertSchema(gstMatchingConfig).omit({ id: true, createdAt: true, updatedAt: true });
export const insertGstPortalCredentialsSchema = createInsertSchema(gstPortalCredentials).omit({ id: true, createdAt: true, updatedAt: true });
export const insertGstAuditLogSchema = createInsertSchema(gstAuditLog).omit({ id: true, createdAt: true });
export const insertExternalSyncIntegrationSchema = createInsertSchema(externalSyncIntegrations).omit({ id: true, createdAt: true, updatedAt: true });
export const insertSyncLogSchema = createInsertSchema(syncLogs).omit({ id: true, startedAt: true });
export const insertBankLedgerAccountSchema = createInsertSchema(bankLedgerAccounts).omit({ id: true, createdAt: true, updatedAt: true });
export const insertMisMonthlySnapshotSchema = createInsertSchema(misMonthlySnapshots).omit({ id: true, createdAt: true });

export const insertRoleSchema = createInsertSchema(roles).omit({ id: true, createdAt: true });
export const insertUserRoleSchema = createInsertSchema(userRoles).omit({ id: true, createdAt: true });
export const insertChartOfAccountsSchema = createInsertSchema(chartOfAccounts).omit({ id: true, createdAt: true, updatedAt: true });
export const insertCostCenterSchema = createInsertSchema(costCenters).omit({ id: true, createdAt: true });
export const insertTaxCodeSchema = createInsertSchema(taxCodes).omit({ id: true, createdAt: true });
export const insertCustomerSchema = createInsertSchema(customers).omit({ id: true, createdAt: true, updatedAt: true });
export const insertVendorSchema = createInsertSchema(vendors).omit({ id: true, createdAt: true, updatedAt: true });
export const insertDocumentSchema = createInsertSchema(documents).omit({ id: true, createdAt: true });
export const insertVendorBillSchema = createInsertSchema(vendorBills).omit({ id: true, createdAt: true, updatedAt: true });
export const insertInvoiceSchema = createInsertSchema(invoices).omit({ id: true, createdAt: true, updatedAt: true });
export const insertLineItemSchema = createInsertSchema(lineItems).omit({ id: true, createdAt: true });
export const insertPaymentSchema = createInsertSchema(payments).omit({ id: true, createdAt: true });
export const insertPaymentAllocationSchema = createInsertSchema(paymentAllocations).omit({ id: true, createdAt: true });
export const insertJournalHeaderSchema = createInsertSchema(journalHeaders).omit({ id: true, createdAt: true, updatedAt: true });
export const insertJournalLineSchema = createInsertSchema(journalLines).omit({ id: true, createdAt: true });
export const insertLedgerBalanceSchema = createInsertSchema(ledgerBalances).omit({ id: true, updatedAt: true });
export const insertBudgetSchema = createInsertSchema(budgets).omit({ id: true, createdAt: true, updatedAt: true });
export const insertBankStatementSchema = createInsertSchema(bankStatements).omit({ id: true, createdAt: true });
export const insertBankTransactionSchema = createInsertSchema(bankTransactions).omit({ id: true, createdAt: true });
export const insertCloseCycleSchema = createInsertSchema(closeCycles).omit({ id: true, createdAt: true });
export const insertCloseTaskSchema = createInsertSchema(closeTasks).omit({ id: true, createdAt: true });
export const insertCloseEvidenceSchema = createInsertSchema(closeEvidence).omit({ id: true, createdAt: true });
export const insertComplianceCategorySchema = createInsertSchema(complianceCategories).omit({ id: true, createdAt: true });
export const insertComplianceItemSchema = createInsertSchema(complianceItems).omit({ id: true, createdAt: true, updatedAt: true });
export const insertComplianceEvidenceSchema = createInsertSchema(complianceEvidence).omit({ id: true, createdAt: true });
export const insertComplianceReminderSchema = createInsertSchema(complianceReminders).omit({ id: true, createdAt: true });
export const insertApprovalRequestSchema = createInsertSchema(approvalRequests).omit({ id: true, requestedAt: true });
export const insertApprovalRuleSchema = createInsertSchema(approvalRules).omit({ id: true, createdAt: true, updatedAt: true });
export const insertFiscalPeriodSchema = createInsertSchema(fiscalPeriods).omit({ id: true, createdAt: true });
export const insertInvoiceTemplateSchema = createInsertSchema(invoiceTemplates).omit({ id: true, createdAt: true, updatedAt: true });
export const insertAuditLogSchema = createInsertSchema(auditLogs).omit({ id: true, createdAt: true });
export const insertNotificationSchema = createInsertSchema(notifications).omit({ id: true, createdAt: true });
export const insertScheduledJobSchema = createInsertSchema(scheduledJobs).omit({ id: true, createdAt: true, updatedAt: true });
export const insertFinanceChatMessageSchema = createInsertSchema(financeChatMessages).omit({ id: true, createdAt: true });
export const insertInvoiceFollowUpSchema = createInsertSchema(invoiceFollowUps).omit({ id: true, createdAt: true });
export const insertFinancialStatementSchema = createInsertSchema(financialStatements).omit({ id: true, createdAt: true, updatedAt: true });
export const insertStatementVersionSchema = createInsertSchema(statementVersions).omit({ id: true, createdAt: true });
export const insertStatementLineSchema = createInsertSchema(statementLines).omit({ id: true, createdAt: true });
export const insertStatementPackSchema = createInsertSchema(statementPacks).omit({ id: true, createdAt: true });
export const insertBillUploadBatchSchema = createInsertSchema(billUploadBatches).omit({ id: true, createdAt: true });
export const insertBillUploadItemSchema = createInsertSchema(billUploadItems).omit({ id: true, createdAt: true, updatedAt: true });

// Types
export type Role = typeof roles.$inferSelect;
export type InsertRole = z.infer<typeof insertRoleSchema>;
export type UserRole = typeof userRoles.$inferSelect;
export type InsertUserRole = z.infer<typeof insertUserRoleSchema>;
export type ChartOfAccount = typeof chartOfAccounts.$inferSelect;
export type InsertChartOfAccount = z.infer<typeof insertChartOfAccountsSchema>;
export type CostCenter = typeof costCenters.$inferSelect;
export type InsertCostCenter = z.infer<typeof insertCostCenterSchema>;
export type TaxCode = typeof taxCodes.$inferSelect;
export type InsertTaxCode = z.infer<typeof insertTaxCodeSchema>;
export type Customer = typeof customers.$inferSelect;
export type InsertCustomer = z.infer<typeof insertCustomerSchema>;
export type Vendor = typeof vendors.$inferSelect;
export type InsertVendor = z.infer<typeof insertVendorSchema>;
export type Document = typeof documents.$inferSelect;
export type InsertDocument = z.infer<typeof insertDocumentSchema>;
export type VendorBill = typeof vendorBills.$inferSelect;
export type InsertVendorBill = z.infer<typeof insertVendorBillSchema>;
export type Invoice = typeof invoices.$inferSelect;
export type InsertInvoice = z.infer<typeof insertInvoiceSchema>;
export type LineItem = typeof lineItems.$inferSelect;
export type InsertLineItem = z.infer<typeof insertLineItemSchema>;
export type Payment = typeof payments.$inferSelect;
export type InsertPayment = z.infer<typeof insertPaymentSchema>;
export type PaymentAllocation = typeof paymentAllocations.$inferSelect;
export type InsertPaymentAllocation = z.infer<typeof insertPaymentAllocationSchema>;
export type JournalHeader = typeof journalHeaders.$inferSelect;
export type InsertJournalHeader = z.infer<typeof insertJournalHeaderSchema>;
export type JournalLine = typeof journalLines.$inferSelect;
export type InsertJournalLine = z.infer<typeof insertJournalLineSchema>;
export type LedgerBalance = typeof ledgerBalances.$inferSelect;
export type InsertLedgerBalance = z.infer<typeof insertLedgerBalanceSchema>;
export type Budget = typeof budgets.$inferSelect;
export type InsertBudget = z.infer<typeof insertBudgetSchema>;
export type BankStatement = typeof bankStatements.$inferSelect;
export type InsertBankStatement = z.infer<typeof insertBankStatementSchema>;
export type BankTransaction = typeof bankTransactions.$inferSelect;
export type InsertBankTransaction = z.infer<typeof insertBankTransactionSchema>;
export type CloseCycle = typeof closeCycles.$inferSelect;
export type InsertCloseCycle = z.infer<typeof insertCloseCycleSchema>;
export type CloseTask = typeof closeTasks.$inferSelect;
export type InsertCloseTask = z.infer<typeof insertCloseTaskSchema>;
export type CloseEvidence = typeof closeEvidence.$inferSelect;
export type InsertCloseEvidence = z.infer<typeof insertCloseEvidenceSchema>;
export type ComplianceCategory = typeof complianceCategories.$inferSelect;
export type InsertComplianceCategory = z.infer<typeof insertComplianceCategorySchema>;
export type ComplianceItem = typeof complianceItems.$inferSelect;
export type InsertComplianceItem = z.infer<typeof insertComplianceItemSchema>;
export type ComplianceEvidence = typeof complianceEvidence.$inferSelect;
export type InsertComplianceEvidence = z.infer<typeof insertComplianceEvidenceSchema>;
export type ComplianceReminder = typeof complianceReminders.$inferSelect;
export type InsertComplianceReminder = z.infer<typeof insertComplianceReminderSchema>;
export type ApprovalRequest = typeof approvalRequests.$inferSelect;
export type InsertApprovalRequest = z.infer<typeof insertApprovalRequestSchema>;
export type ApprovalRule = typeof approvalRules.$inferSelect;
export type InsertApprovalRule = z.infer<typeof insertApprovalRuleSchema>;
export type FiscalPeriod = typeof fiscalPeriods.$inferSelect;
export type InsertFiscalPeriod = z.infer<typeof insertFiscalPeriodSchema>;
export type InvoiceTemplate = typeof invoiceTemplates.$inferSelect;
export type InsertInvoiceTemplate = z.infer<typeof insertInvoiceTemplateSchema>;
export type AuditLog = typeof auditLogs.$inferSelect;
export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;
export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type ScheduledJob = typeof scheduledJobs.$inferSelect;
export type InsertScheduledJob = z.infer<typeof insertScheduledJobSchema>;
export type FinanceChatMessage = typeof financeChatMessages.$inferSelect;
export type InsertFinanceChatMessage = z.infer<typeof insertFinanceChatMessageSchema>;
export type InvoiceFollowUp = typeof invoiceFollowUps.$inferSelect;
export type InsertInvoiceFollowUp = z.infer<typeof insertInvoiceFollowUpSchema>;
export type FinancialStatement = typeof financialStatements.$inferSelect;
export type InsertFinancialStatement = z.infer<typeof insertFinancialStatementSchema>;
export type StatementVersion = typeof statementVersions.$inferSelect;
export type InsertStatementVersion = z.infer<typeof insertStatementVersionSchema>;
export type StatementLine = typeof statementLines.$inferSelect;
export type InsertStatementLine = z.infer<typeof insertStatementLineSchema>;
export type StatementPack = typeof statementPacks.$inferSelect;
export type InsertStatementPack = z.infer<typeof insertStatementPackSchema>;
export type BillUploadBatch = typeof billUploadBatches.$inferSelect;
export type InsertBillUploadBatch = z.infer<typeof insertBillUploadBatchSchema>;
export type BillUploadItem = typeof billUploadItems.$inferSelect;
export type InsertBillUploadItem = z.infer<typeof insertBillUploadItemSchema>;
export type GstReturn = typeof gstReturns.$inferSelect;
export type InsertGstReturn = z.infer<typeof insertGstReturnSchema>;
export type GstReturnInvoice = typeof gstReturnInvoices.$inferSelect;
export type InsertGstReturnInvoice = z.infer<typeof insertGstReturnInvoiceSchema>;
export type GstReconciliation = typeof gstReconciliations.$inferSelect;
export type InsertGstReconciliation = z.infer<typeof insertGstReconciliationSchema>;
export type GstReconciliationItem = typeof gstReconciliationItems.$inferSelect;
export type InsertGstReconciliationItem = z.infer<typeof insertGstReconciliationItemSchema>;
export type GstMatchingConfig = typeof gstMatchingConfig.$inferSelect;
export type InsertGstMatchingConfig = z.infer<typeof insertGstMatchingConfigSchema>;
export type GstPortalCredentials = typeof gstPortalCredentials.$inferSelect;
export type InsertGstPortalCredentials = z.infer<typeof insertGstPortalCredentialsSchema>;
export type GstAuditLog = typeof gstAuditLog.$inferSelect;
export type InsertGstAuditLog = z.infer<typeof insertGstAuditLogSchema>;
export type ExternalSyncIntegration = typeof externalSyncIntegrations.$inferSelect;
export type InsertExternalSyncIntegration = z.infer<typeof insertExternalSyncIntegrationSchema>;
export type SyncLog = typeof syncLogs.$inferSelect;
export type InsertSyncLog = z.infer<typeof insertSyncLogSchema>;
export type BankLedgerAccount = typeof bankLedgerAccounts.$inferSelect;
export type InsertBankLedgerAccount = z.infer<typeof insertBankLedgerAccountSchema>;
export type MisMonthlySnapshot = typeof misMonthlySnapshots.$inferSelect;
export type InsertMisMonthlySnapshot = z.infer<typeof insertMisMonthlySnapshotSchema>;
