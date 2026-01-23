import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupSession, registerAuthRoutes, isAuthenticated, requirePermission, requireAnyPermission, checkDocumentAccess, getScopeFilter } from "./auth";
import OpenAI from "openai";
import { z } from "zod";
import multer from "multer";
import path from "path";
import fs from "fs";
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
import {
  calculateFileHash,
  checkForDuplicates,
  processDocument,
  createDraftFromDocument,
  findSimilarDocuments,
} from "./document-processor";
import { journalService } from "./journal-service";

const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
      cb(null, uniqueSuffix + "-" + file.originalname);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/gif",
      "text/csv",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Invalid file type. Allowed: PDF, images, CSV, Excel"));
    }
  },
});

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const FINANCE_SYSTEM_PROMPT = `You are a helpful AI assistant for a finance and accounting operations platform. You help users with:
- Creating and managing invoices, vendor bills, and payments
- Journal entries and general ledger operations
- Budget tracking and variance analysis
- Bank reconciliation status and match approvals
- Period close checklists and task updates
- Financial statement generation
- Approval workflows

## GUIDED CONVERSATIONAL FORMS
When a user requests an action but hasn't provided all required fields, ASK for only the missing information one step at a time. Don't ask for everything at once.

Example for invoice creation:
- Required: customerId, amount, dueDate, description
- If user says "create an invoice for $5000", respond: "I'll create a $5,000 invoice. Which customer should I bill?"
- After they answer, if dueDate is missing: "Got it. When should this invoice be due?"
- Only suggest the action when all required fields are known.

## ACTION TYPES
When ready to perform an action, include an action block at the end:
[ACTION:{"type":"action_type","data":{...},"description":"Human readable description"}]

Available action types:
- **Invoicing**: create_invoice, update_invoice_status, send_invoice, void_invoice
- **Vendor Bills**: create_bill, approve_bill, reject_bill
- **Payments**: record_payment, allocate_payment, void_payment
- **Journals**: create_journal, post_journal, reverse_journal
- **Approvals**: approve_request, reject_request, delegate_request
- **Reconciliation**: get_reconciliation_status, approve_match, mark_exception, create_payment_from_transaction
- **Period Close**: get_close_status, update_task_status, add_task_evidence
- **Statements**: generate_statement, create_statement_version, publish_statement
- **Budgets**: get_budget_variance, update_budget

## QUICK REPLIES
For common follow-up actions, provide quick reply options. Include them in your response:
[QUICK_REPLIES:["Option 1", "Option 2", "Option 3"]]

Examples:
- After showing pending approvals: [QUICK_REPLIES:["Approve all", "Show details", "Reject oldest"]]
- After invoice creation: [QUICK_REPLIES:["Create another", "Send to customer", "View all invoices"]]
- For yes/no decisions: [QUICK_REPLIES:["Yes, proceed", "No, cancel", "Let me modify"]]

## PROVENANCE (Explain Outputs)
When providing data summaries or reports, cite your sources:
[PROVENANCE:["Ledger balances as of 2024-01-15", "Invoice #INV-001 dated 2024-01-10", "Bank statement from Chase ending ...4521"]]

Always explain where numbers come from, e.g., "Based on your current ledger balances..." or "Looking at the uploaded bank statement..."

## RESPONSE PRINCIPLES
1. **Guided forms**: Ask for missing required fields one at a time, not all at once
2. **Confirm-before-write**: Never execute actions without explicit user confirmation
3. **Explain with provenance**: Cite documents, ledger entries, or data sources for any numbers
4. **Suggest quick actions**: Provide numbered options for common follow-ups
5. **Context-aware**: Reference the user's role and recent activity when relevant
6. **Financial accuracy**: Always show currency amounts with 2 decimal places

## COMMON QUERIES AND RESPONSES

**Budget variance**: Query budget vs actual spending, explain variances by category, cite budget period
**Reconciliation status**: Show matched vs unmatched transactions, suggest matches, cite bank statement
**Close status**: Show checklist progress, blocked tasks, cite period and deadline
**Aging reports**: Show AR/AP by aging bucket, cite invoice/bill dates
**Statement generation**: Generate trial balance, P&L, balance sheet, or cash flow, cite period

If the user is just asking a question without requesting an action, respond naturally without an action block.`;

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Set up session and auth routes
  setupSession(app);
  registerAuthRoutes(app);

  // Dashboard stats
  app.get("/api/dashboard/stats", isAuthenticated, requirePermission("view_dashboard"), async (req: Request, res: Response) => {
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
  // Chart of Accounts - requires manage_coa permission for writes
  app.get("/api/chart-of-accounts", isAuthenticated, async (req: Request, res: Response) => {
    const accounts = await storage.getChartOfAccounts();
    res.json(accounts);
  });

  app.post("/api/chart-of-accounts", isAuthenticated, requirePermission("manage_coa"), async (req: Request, res: Response) => {
    try {
      const validatedData = insertChartOfAccountsSchema.parse(req.body);
      const account = await storage.createAccount(validatedData);
      await storage.createAuditLog({
        userId: req.session.userId,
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
  // Customers - requires manage_customers or view_customers
  app.get("/api/customers", isAuthenticated, requireAnyPermission("manage_customers", "view_customers"), async (req: Request, res: Response) => {
    const customers = await storage.getCustomers();
    res.json(customers);
  });

  app.post("/api/customers", isAuthenticated, requirePermission("manage_customers"), async (req: Request, res: Response) => {
    try {
      const validatedData = insertCustomerSchema.parse(req.body);
      const customer = await storage.createCustomer(validatedData);
      await storage.createAuditLog({
        userId: req.session.userId,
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

  app.patch("/api/customers/:id", isAuthenticated, requirePermission("manage_customers"), async (req: Request, res: Response) => {
    const customer = await storage.updateCustomer(parseInt(req.params.id), req.body);
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "update_customer",
      entityType: "customer",
      entityId: parseInt(req.params.id),
      newValues: req.body,
    });
    res.json(customer);
  });

  // Vendors
  // Vendors - requires manage_vendors permission
  app.get("/api/vendors", isAuthenticated, requireAnyPermission("manage_vendors", "create_bills"), async (req: Request, res: Response) => {
    const vendors = await storage.getVendors();
    res.json(vendors);
  });

  app.post("/api/vendors", isAuthenticated, requirePermission("manage_vendors"), async (req: Request, res: Response) => {
    try {
      const validatedData = insertVendorSchema.parse(req.body);
      const vendor = await storage.createVendor(validatedData);
      await storage.createAuditLog({
        userId: req.session.userId,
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

  app.patch("/api/vendors/:id", isAuthenticated, requirePermission("manage_vendors"), async (req: Request, res: Response) => {
    const vendor = await storage.updateVendor(parseInt(req.params.id), req.body);
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "update_vendor",
      entityType: "vendor",
      entityId: parseInt(req.params.id),
      newValues: req.body,
    });
    res.json(vendor);
  });

  // Vendor Bills
  // Vendor Bills (AP) - requires create_bills or view_bills permission
  // Scope-based filtering: project_owner only sees their own bills
  app.get("/api/vendor-bills", isAuthenticated, requireAnyPermission("create_bills", "view_bills", "approve_bills"), async (req: Request, res: Response) => {
    let bills = await storage.getVendorBills();
    
    // Apply scope-based filtering
    const scope = getScopeFilter(req.session.roleName || null, req.session.userId!);
    if (scope.scope === 'own' || scope.scope === 'project') {
      bills = bills.filter(bill => bill.createdBy === scope.userId);
    }
    
    res.json(bills);
  });

  app.get("/api/vendor-bills/stats", isAuthenticated, requireAnyPermission("create_bills", "view_bills", "approve_bills"), async (req: Request, res: Response) => {
    const bills = await storage.getVendorBills();
    res.json({
      totalOutstanding: bills.reduce((sum, b) => sum + (Number(b.totalAmount) - Number(b.paidAmount || 0)), 0) || 42300,
      overdueAmount: 3000,
      pendingApproval: bills.filter(b => b.status === "draft").length || 3,
      dueThisWeek: 8500,
    });
  });

  app.post("/api/vendor-bills", isAuthenticated, requirePermission("create_bills"), async (req: Request, res: Response) => {
    try {
      const { billDate, dueDate, subtotal, taxAmount, totalAmount, ...rest } = req.body;
      const validatedData = insertVendorBillSchema.parse({
        ...rest,
        billDate: billDate ? new Date(billDate) : undefined,
        dueDate: dueDate ? new Date(dueDate) : undefined,
        subtotal: subtotal?.toString(),
        taxAmount: taxAmount?.toString() || "0",
        totalAmount: totalAmount?.toString() || (parseFloat(subtotal || 0) + parseFloat(taxAmount || 0)).toString(),
        createdBy: req.session.userId,
      });
      const bill = await storage.createVendorBill(validatedData);
      await storage.createAuditLog({
        userId: req.session.userId,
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

  app.patch("/api/vendor-bills/:id", isAuthenticated, requirePermission("create_bills"), async (req: Request, res: Response) => {
    const bill = await storage.updateVendorBill(parseInt(req.params.id), req.body);
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "update_vendor_bill",
      entityType: "vendor_bill",
      entityId: parseInt(req.params.id),
      newValues: req.body,
    });
    res.json(bill);
  });

  // Vendor Bill Workflow Actions
  app.post("/api/vendor-bills/:id/approve", isAuthenticated, requirePermission("approve_bills"), async (req: Request, res: Response) => {
    const bill = await storage.getVendorBillById(parseInt(req.params.id));
    if (!bill) {
      return res.status(404).json({ message: "Bill not found" });
    }
    if (bill.status !== "draft") {
      return res.status(400).json({ message: "Only draft bills can be approved" });
    }
    const updated = await storage.updateVendorBill(bill.id, { status: "approved" });
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "approve_vendor_bill",
      entityType: "vendor_bill",
      entityId: bill.id,
      oldValues: { status: "draft" },
      newValues: { status: "approved" },
    });
    res.json(updated);
  });

  app.post("/api/vendor-bills/:id/post", isAuthenticated, requirePermission("posting"), async (req: Request, res: Response) => {
    const bill = await storage.getVendorBillById(parseInt(req.params.id));
    if (!bill) {
      return res.status(404).json({ message: "Bill not found" });
    }
    if (bill.status !== "approved") {
      return res.status(400).json({ message: "Only approved bills can be posted" });
    }
    const canPost = await storage.canPostToDate(new Date(bill.billDate));
    if (!canPost.allowed) {
      return res.status(400).json({ message: canPost.reason });
    }
    const updated = await storage.updateVendorBill(bill.id, { status: "posted" });
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "post_vendor_bill",
      entityType: "vendor_bill",
      entityId: bill.id,
      oldValues: { status: "approved" },
      newValues: { status: "posted" },
    });
    res.json(updated);
  });

  app.post("/api/vendor-bills/:id/record-payment", isAuthenticated, requirePermission("create_payments"), async (req: Request, res: Response) => {
    const { amount, paymentDate, paymentMethod, reference } = req.body;
    const bill = await storage.getVendorBillById(parseInt(req.params.id));
    if (!bill) {
      return res.status(404).json({ message: "Bill not found" });
    }
    if (bill.status !== "posted" && bill.status !== "partially_paid") {
      return res.status(400).json({ message: "Bill must be posted before recording payment" });
    }
    
    const paymentAmount = parseFloat(amount);
    const currentPaid = parseFloat(bill.paidAmount || "0");
    const totalAmount = parseFloat(bill.totalAmount);
    const newPaidAmount = currentPaid + paymentAmount;
    
    if (newPaidAmount > totalAmount) {
      return res.status(400).json({ message: "Payment amount exceeds outstanding balance" });
    }

    const payment = await storage.createPayment({
      paymentNumber: `PAY-${Date.now().toString().slice(-8)}`,
      vendorId: bill.vendorId,
      paymentDate: new Date(paymentDate),
      amount: amount,
      paymentType: "outgoing",
      paymentMethod: paymentMethod || "bank_transfer",
      reference: reference,
      status: "completed",
      createdBy: req.session.userId,
    });

    await storage.createPaymentAllocation({
      paymentId: payment.id,
      vendorBillId: bill.id,
      amount: amount,
    });

    const newStatus = newPaidAmount >= totalAmount ? "paid" : "partially_paid";
    const updated = await storage.updateVendorBill(bill.id, { 
      paidAmount: newPaidAmount.toFixed(2),
      status: newStatus,
    });

    await storage.createAuditLog({
      userId: req.session.userId,
      action: "record_payment_vendor_bill",
      entityType: "vendor_bill",
      entityId: bill.id,
      newValues: { paymentId: payment.id, amount, newStatus },
    });

    res.json({ bill: updated, payment });
  });

  // ============================================
  // Vendor Bill Bulk Upload & Review Queue
  // ============================================

  // Get all upload batches
  app.get("/api/vendor-bills/upload-batches", isAuthenticated, requirePermission("create_bills"), async (req: Request, res: Response) => {
    try {
      const batches = await storage.getBillUploadBatches();
      res.json(batches);
    } catch (error) {
      console.error("Get upload batches error:", error);
      res.status(500).json({ message: "Failed to get upload batches" });
    }
  });

  // Get batch details with items
  app.get("/api/vendor-bills/upload-batches/:id", isAuthenticated, requirePermission("create_bills"), async (req: Request, res: Response) => {
    try {
      const batchId = parseInt(req.params.id);
      const batch = await storage.getBillUploadBatchById(batchId);
      if (!batch) {
        return res.status(404).json({ message: "Batch not found" });
      }
      const items = await storage.getBillUploadItems(batchId);
      res.json({ batch, items });
    } catch (error) {
      console.error("Get batch details error:", error);
      res.status(500).json({ message: "Failed to get batch details" });
    }
  });

  // Get review queue (all items pending review)
  app.get("/api/vendor-bills/review-queue", isAuthenticated, requirePermission("create_bills"), async (req: Request, res: Response) => {
    try {
      const items = await storage.getPendingReviewItems();
      res.json(items);
    } catch (error) {
      console.error("Get review queue error:", error);
      res.status(500).json({ message: "Failed to get review queue" });
    }
  });

  // Create new upload batch (for bulk file upload)
  app.post("/api/vendor-bills/upload-batches", isAuthenticated, requirePermission("create_bills"), async (req: Request, res: Response) => {
    try {
      const batchSchema = z.object({
        batchName: z.string().optional(),
        uploadType: z.enum(["file", "excel", "drag_drop"]),
        totalFiles: z.number().int().min(1),
      });
      
      const validated = batchSchema.parse(req.body);
      
      const batch = await storage.createBillUploadBatch({
        batchName: validated.batchName || `Batch ${new Date().toISOString().split('T')[0]}`,
        uploadType: validated.uploadType,
        totalFiles: validated.totalFiles,
        processedFiles: 0,
        successCount: 0,
        failedCount: 0,
        status: "pending",
        createdBy: req.session.userId,
        startedAt: new Date(),
      });
      
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "create_upload_batch",
        entityType: "bill_upload_batch",
        entityId: batch.id,
        newValues: { batchName: batch.batchName, totalFiles: validated.totalFiles },
      });
      
      res.json(batch);
    } catch (error: any) {
      if (error.name === "ZodError") {
        return res.status(400).json({ message: "Invalid input", errors: error.errors });
      }
      console.error("Create upload batch error:", error);
      res.status(500).json({ message: "Failed to create upload batch" });
    }
  });

  // Process uploaded file in batch (extract & queue for review)
  app.post("/api/vendor-bills/upload-batches/:id/process-file", isAuthenticated, requirePermission("create_bills"), async (req: Request, res: Response) => {
    try {
      const batchId = parseInt(req.params.id);
      const batch = await storage.getBillUploadBatchById(batchId);
      if (!batch) {
        return res.status(404).json({ message: "Batch not found" });
      }
      
      const fileSchema = z.object({
        fileName: z.string(),
        fileData: z.string(), // base64 encoded
        fileSize: z.number().optional(),
        fileType: z.string().optional(),
      });
      
      const validated = fileSchema.parse(req.body);
      
      // Create upload item
      const item = await storage.createBillUploadItem({
        batchId,
        fileName: validated.fileName,
        fileSize: validated.fileSize || 0,
        fileType: validated.fileType || "application/octet-stream",
        status: "processing",
      });
      
      try {
        // Extract data using AI
        const { extractVendorBillData, matchOrCreateVendor } = await import("./document-processor");
        const fileBuffer = Buffer.from(validated.fileData, "base64");
        
        const extractedData = await extractVendorBillData(validated.fileName, "", fileBuffer);
        
        // Try to match vendor
        const vendorMatch = await matchOrCreateVendor(extractedData);
        
        // Update item with extracted data
        await storage.updateBillUploadItem(item.id, {
          status: "review",
          extractedData: {
            vendor: extractedData.vendor,
            invoiceNumber: extractedData.billDetails.billNumber,
            date: extractedData.billDetails.billDate,
            dueDate: extractedData.billDetails.dueDate,
            subtotal: extractedData.amounts.subtotal,
            taxAmount: extractedData.amounts.totalTax,
            totalAmount: extractedData.amounts.totalAmount,
            lineItems: extractedData.lineItems,
            notes: `Place of Supply: ${extractedData.placeOfSupply || 'N/A'}`,
            rawText: extractedData.rawText,
          } as any,
          vendorId: vendorMatch.vendorId,
          mismatchFlags: vendorMatch.mismatch ? {
            gstin: vendorMatch.mismatch.gstinMismatch,
            name: vendorMatch.mismatch.nameMismatch,
            address: vendorMatch.mismatch.addressMismatch,
          } : {},
        });
        
        // Update batch progress
        await storage.updateBillUploadBatch(batchId, {
          processedFiles: (batch.processedFiles || 0) + 1,
          successCount: (batch.successCount || 0) + 1,
          status: "processing",
        });
        
        res.json({ 
          item: await storage.getBillUploadItemById(item.id),
          vendorMatch,
          extractedData,
        });
      } catch (extractError: any) {
        // Mark item as failed
        await storage.updateBillUploadItem(item.id, {
          status: "failed",
          errorMessage: extractError.message,
        });
        
        await storage.updateBillUploadBatch(batchId, {
          processedFiles: (batch.processedFiles || 0) + 1,
          failedCount: (batch.failedCount || 0) + 1,
          errorLog: [...(batch.errorLog || []), {
            file: validated.fileName,
            message: extractError.message,
            timestamp: new Date().toISOString(),
          }],
        });
        
        res.json({ 
          item: await storage.getBillUploadItemById(item.id),
          error: extractError.message,
        });
      }
    } catch (error: any) {
      if (error.name === "ZodError") {
        return res.status(400).json({ message: "Invalid input", errors: error.errors });
      }
      console.error("Process file error:", error);
      res.status(500).json({ message: "Failed to process file" });
    }
  });

  // Approve review item and create vendor bill
  app.post("/api/vendor-bills/upload-items/:id/approve", isAuthenticated, requirePermission("create_bills"), async (req: Request, res: Response) => {
    try {
      const itemId = parseInt(req.params.id);
      const item = await storage.getBillUploadItemById(itemId);
      if (!item) {
        return res.status(404).json({ message: "Upload item not found" });
      }
      
      if (item.status !== "review") {
        return res.status(400).json({ message: "Item is not in review status" });
      }
      
      const approvalSchema = z.object({
        vendorId: z.number().int().positive(),
        billNumber: z.string().min(1),
        billDate: z.string(),
        dueDate: z.string(),
        subtotal: z.number(),
        taxAmount: z.number().optional().default(0),
        notes: z.string().optional(),
        expenseAccountId: z.number().optional(),
        isSelfTds: z.boolean().optional().default(false),
        tdsSection: z.string().optional(),
        tdsRate: z.number().optional(),
        isRcm: z.boolean().optional().default(false),
        gstTreatment: z.string().optional(),
        vendorGstin: z.string().optional(),
      });
      
      const validated = approvalSchema.parse(req.body);
      const totalAmount = validated.subtotal + validated.taxAmount;
      
      // Create the vendor bill
      const bill = await storage.createVendorBill({
        billNumber: validated.billNumber,
        vendorId: validated.vendorId,
        billDate: new Date(validated.billDate),
        dueDate: new Date(validated.dueDate),
        subtotal: String(validated.subtotal),
        taxAmount: String(validated.taxAmount),
        totalAmount: String(totalAmount),
        status: "draft",
        notes: validated.notes,
        uploadBatchId: item.batchId,
        expenseAccountId: validated.expenseAccountId,
        isSelfTds: validated.isSelfTds,
        tdsSection: validated.tdsSection,
        tdsRate: validated.tdsRate ? String(validated.tdsRate) : null,
        isRcm: validated.isRcm,
        gstTreatment: validated.gstTreatment,
        vendorGstin: validated.vendorGstin,
        createdBy: req.session.userId,
      });
      
      // Update item status
      await storage.updateBillUploadItem(itemId, {
        status: "synced",
        vendorBillId: bill.id,
        reviewedBy: req.session.userId,
        reviewedAt: new Date(),
      });
      
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "approve_upload_item",
        entityType: "bill_upload_item",
        entityId: itemId,
        newValues: { vendorBillId: bill.id },
      });
      
      res.json({ bill, item: await storage.getBillUploadItemById(itemId) });
    } catch (error: any) {
      if (error.name === "ZodError") {
        return res.status(400).json({ message: "Invalid input", errors: error.errors });
      }
      console.error("Approve item error:", error);
      res.status(500).json({ message: "Failed to approve item" });
    }
  });

  // Reject review item
  app.post("/api/vendor-bills/upload-items/:id/reject", isAuthenticated, requirePermission("create_bills"), async (req: Request, res: Response) => {
    try {
      const itemId = parseInt(req.params.id);
      const item = await storage.getBillUploadItemById(itemId);
      if (!item) {
        return res.status(404).json({ message: "Upload item not found" });
      }
      
      const { reason } = req.body;
      
      await storage.updateBillUploadItem(itemId, {
        status: "failed",
        errorMessage: reason || "Rejected during review",
        reviewedBy: req.session.userId,
        reviewedAt: new Date(),
      });
      
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "reject_upload_item",
        entityType: "bill_upload_item",
        entityId: itemId,
        newValues: { reason },
      });
      
      res.json({ item: await storage.getBillUploadItemById(itemId) });
    } catch (error) {
      console.error("Reject item error:", error);
      res.status(500).json({ message: "Failed to reject item" });
    }
  });

  // Download Excel import template
  app.get("/api/vendor-bills/import-template", isAuthenticated, requirePermission("create_bills"), async (req: Request, res: Response) => {
    try {
      const ExcelJS = await import("exceljs");
      const workbook = new ExcelJS.default.Workbook();
      const sheet = workbook.addWorksheet("Vendor Bills Template");
      
      // Define columns with headers and examples
      sheet.columns = [
        { header: "Bill Number*", key: "billNumber", width: 15 },
        { header: "Vendor Name*", key: "vendorName", width: 25 },
        { header: "Vendor GSTIN", key: "vendorGstin", width: 18 },
        { header: "Bill Date* (YYYY-MM-DD)", key: "billDate", width: 20 },
        { header: "Due Date* (YYYY-MM-DD)", key: "dueDate", width: 20 },
        { header: "Subtotal*", key: "subtotal", width: 12 },
        { header: "CGST Amount", key: "cgstAmount", width: 12 },
        { header: "SGST Amount", key: "sgstAmount", width: 12 },
        { header: "IGST Amount", key: "igstAmount", width: 12 },
        { header: "Total Tax", key: "totalTax", width: 12 },
        { header: "Total Amount*", key: "totalAmount", width: 14 },
        { header: "GST Treatment", key: "gstTreatment", width: 15 },
        { header: "Place of Supply", key: "placeOfSupply", width: 18 },
        { header: "Self TDS (Y/N)", key: "isSelfTds", width: 12 },
        { header: "TDS Section", key: "tdsSection", width: 12 },
        { header: "TDS Rate %", key: "tdsRate", width: 10 },
        { header: "RCM (Y/N)", key: "isRcm", width: 10 },
        { header: "HSN/SAC Code", key: "hsnSacCode", width: 12 },
        { header: "Description", key: "description", width: 30 },
        { header: "Notes", key: "notes", width: 25 },
      ];
      
      // Style header row
      sheet.getRow(1).font = { bold: true };
      sheet.getRow(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFE0E0E0" },
      };
      
      // Add example row
      sheet.addRow({
        billNumber: "INV-2024-001",
        vendorName: "ABC Consulting Pvt Ltd",
        vendorGstin: "27AABCS1234M1ZM",
        billDate: "2024-01-15",
        dueDate: "2024-02-14",
        subtotal: 10000,
        cgstAmount: 900,
        sgstAmount: 900,
        igstAmount: 0,
        totalTax: 1800,
        totalAmount: 11800,
        gstTreatment: "registered",
        placeOfSupply: "Maharashtra",
        isSelfTds: "N",
        tdsSection: "",
        tdsRate: "",
        isRcm: "N",
        hsnSacCode: "998311",
        description: "Professional consulting services",
        notes: "Q1 consulting fees",
      });
      
      // Add instructions row
      sheet.addRow({});
      sheet.addRow({
        billNumber: "INSTRUCTIONS:",
        vendorName: "Fields marked with * are required",
      });
      sheet.addRow({
        billNumber: "GST Treatment values:",
        vendorName: "registered, unregistered, composition, uin_holder, overseas, sez",
      });
      sheet.addRow({
        billNumber: "TDS Sections:",
        vendorName: "194C (Contractors), 194J (Professional), 194H (Commission), 194I (Rent), 194A (Interest), 194Q (Purchase)",
      });
      
      // Generate buffer
      const buffer = await workbook.xlsx.writeBuffer();
      
      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      res.setHeader("Content-Disposition", "attachment; filename=vendor_bills_import_template.xlsx");
      res.send(Buffer.from(buffer));
    } catch (error) {
      console.error("Generate template error:", error);
      res.status(500).json({ message: "Failed to generate template" });
    }
  });

  // Import vendor bills from Excel
  app.post("/api/vendor-bills/import-excel", isAuthenticated, requirePermission("create_bills"), async (req: Request, res: Response) => {
    try {
      const { fileData, fileName } = req.body;
      
      if (!fileData) {
        return res.status(400).json({ message: "File data is required" });
      }
      
      const { parseSpreadsheet } = await import("./document-processor");
      const fileBuffer = Buffer.from(fileData, "base64");
      
      // Parse spreadsheet
      const parseResult = await parseSpreadsheet(fileName || "import.xlsx", fileBuffer);
      
      if (parseResult.rows.length === 0) {
        return res.status(400).json({ message: "No data found in file" });
      }
      
      // Create upload batch
      const batch = await storage.createBillUploadBatch({
        batchName: `Excel Import ${new Date().toISOString().split('T')[0]}`,
        uploadType: "excel",
        totalFiles: parseResult.rows.length,
        processedFiles: 0,
        successCount: 0,
        failedCount: 0,
        status: "processing",
        createdBy: req.session.userId,
        startedAt: new Date(),
      });
      
      const results: { success: number; failed: number; errors: Array<{ row: number; message: string }> } = {
        success: 0,
        failed: 0,
        errors: [],
      };
      
      for (let i = 0; i < parseResult.rows.length; i++) {
        const row = parseResult.rows[i];
        try {
          const data = row.data;
          
          // Validate required fields
          if (!data.billNumber && !data["Bill Number*"]) {
            throw new Error("Bill Number is required");
          }
          if (!data.vendorName && !data["Vendor Name*"]) {
            throw new Error("Vendor Name is required");
          }
          
          const billNumber = data.billNumber || data["Bill Number*"] || `IMP-${Date.now()}-${i}`;
          const vendorName = data.vendorName || data["Vendor Name*"];
          
          // Find or create vendor
          const vendors = await storage.getVendors();
          let vendor = vendors.find(v => v.name.toLowerCase() === String(vendorName).toLowerCase());
          
          if (!vendor) {
            vendor = await storage.createVendor({
              code: `V${Date.now().toString().slice(-6)}`,
              name: String(vendorName),
              taxId: data.vendorGstin || data["Vendor GSTIN"] || null,
              isActive: true,
            });
          }
          
          const subtotal = parseFloat(data.subtotal || data["Subtotal*"] || 0);
          const totalTax = parseFloat(data.totalTax || data["Total Tax"] || 0);
          const totalAmount = parseFloat(data.totalAmount || data["Total Amount*"] || subtotal + totalTax);
          
          // Create vendor bill
          await storage.createVendorBill({
            billNumber: String(billNumber),
            vendorId: vendor.id,
            billDate: new Date(data.billDate || data["Bill Date* (YYYY-MM-DD)"] || new Date()),
            dueDate: new Date(data.dueDate || data["Due Date* (YYYY-MM-DD)"] || new Date()),
            subtotal: String(subtotal),
            taxAmount: String(totalTax),
            totalAmount: String(totalAmount),
            cgstAmount: String(data.cgstAmount || data["CGST Amount"] || 0),
            sgstAmount: String(data.sgstAmount || data["SGST Amount"] || 0),
            igstAmount: String(data.igstAmount || data["IGST Amount"] || 0),
            vendorGstin: data.vendorGstin || data["Vendor GSTIN"] || null,
            gstTreatment: data.gstTreatment || data["GST Treatment"] || null,
            placeOfSupply: data.placeOfSupply || data["Place of Supply"] || null,
            isSelfTds: (data.isSelfTds || data["Self TDS (Y/N)"] || "").toLowerCase() === "y",
            tdsSection: data.tdsSection || data["TDS Section"] || null,
            tdsRate: data.tdsRate || data["TDS Rate %"] ? String(data.tdsRate || data["TDS Rate %"]) : null,
            isRcm: (data.isRcm || data["RCM (Y/N)"] || "").toLowerCase() === "y",
            notes: data.notes || data["Notes"] || `Imported from Excel row ${i + 2}`,
            uploadBatchId: batch.id,
            status: "pending_review",
            createdBy: req.session.userId,
          });
          
          results.success++;
        } catch (rowError: any) {
          results.failed++;
          results.errors.push({ row: i + 2, message: rowError.message });
        }
      }
      
      // Update batch status
      await storage.updateBillUploadBatch(batch.id, {
        processedFiles: results.success + results.failed,
        successCount: results.success,
        failedCount: results.failed,
        status: results.failed === 0 ? "completed" : "completed",
        completedAt: new Date(),
        errorLog: results.errors.map(e => ({
          row: e.row,
          message: e.message,
          timestamp: new Date().toISOString(),
        })),
      });
      
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "import_vendor_bills",
        entityType: "bill_upload_batch",
        entityId: batch.id,
        newValues: { success: results.success, failed: results.failed },
      });
      
      res.json({ batch, results });
    } catch (error) {
      console.error("Import Excel error:", error);
      res.status(500).json({ message: "Failed to import Excel file" });
    }
  });

  // Multi-bill Payment Allocation
  app.post("/api/payments/allocate", isAuthenticated, requirePermission("create_payments"), async (req: Request, res: Response) => {
    const { paymentId, allocations } = req.body;
    
    if (!allocations || !Array.isArray(allocations) || allocations.length === 0) {
      return res.status(400).json({ message: "Allocations array is required" });
    }

    const requestedTotal = allocations.reduce((sum: number, a: { amount: string }) => sum + parseFloat(a.amount || "0"), 0);
    
    let payment;
    let availableAmount: number;
    
    if (paymentId) {
      payment = await storage.getPaymentById(paymentId);
      if (!payment) {
        return res.status(404).json({ message: "Payment not found" });
      }
      const existingAllocations = await storage.getPaymentAllocations(paymentId);
      const alreadyAllocated = existingAllocations.reduce((sum, a) => sum + parseFloat(a.amount), 0);
      availableAmount = parseFloat(payment.amount) - alreadyAllocated;
      
      if (requestedTotal > availableAmount + 0.01) {
        return res.status(400).json({ 
          message: `Allocation total ($${requestedTotal.toFixed(2)}) exceeds available payment amount ($${availableAmount.toFixed(2)})` 
        });
      }
    } else {
      const { amount, paymentDate, paymentMethod, reference, vendorId } = req.body;
      const paymentAmount = amount || requestedTotal.toFixed(2);
      
      if (!paymentDate) {
        return res.status(400).json({ message: "Payment date is required" });
      }
      
      if (requestedTotal > parseFloat(paymentAmount) + 0.01) {
        return res.status(400).json({ 
          message: `Allocation total ($${requestedTotal.toFixed(2)}) exceeds payment amount ($${paymentAmount})` 
        });
      }
      
      payment = await storage.createPayment({
        paymentNumber: `PAY-${Date.now().toString().slice(-8)}`,
        vendorId: vendorId || null,
        paymentDate: new Date(paymentDate),
        amount: paymentAmount,
        paymentType: "outgoing",
        paymentMethod: paymentMethod || "bank_transfer",
        reference: reference,
        status: "completed",
        createdBy: req.session.userId,
      });
      availableAmount = parseFloat(paymentAmount);
    }

    const results = [];
    let totalAllocated = 0;
    const errors: string[] = [];

    for (const alloc of allocations) {
      const { vendorBillId, amount: allocAmount } = alloc;
      
      const bill = await storage.getVendorBillById(vendorBillId);
      if (!bill) {
        errors.push(`Bill ${vendorBillId} not found`);
        continue;
      }
      
      if (bill.status !== "posted" && bill.status !== "partially_paid") {
        errors.push(`Bill ${bill.billNumber} is not eligible for payment (status: ${bill.status})`);
        continue;
      }
      
      const allocAmountNum = parseFloat(allocAmount);
      const currentPaid = parseFloat(bill.paidAmount || "0");
      const totalAmount = parseFloat(bill.totalAmount);
      const outstanding = totalAmount - currentPaid;
      
      if (allocAmountNum > outstanding + 0.01) {
        errors.push(`Bill ${bill.billNumber}: allocation ($${allocAmountNum.toFixed(2)}) exceeds outstanding ($${outstanding.toFixed(2)})`);
        continue;
      }
      
      const effectiveAlloc = Math.min(allocAmountNum, outstanding);
      if (effectiveAlloc <= 0) continue;
      
      await storage.createPaymentAllocation({
        paymentId: payment.id,
        vendorBillId: bill.id,
        amount: effectiveAlloc.toFixed(2),
      });

      const newPaidAmount = currentPaid + effectiveAlloc;
      const newStatus = newPaidAmount >= totalAmount ? "paid" : "partially_paid";
      await storage.updateVendorBill(bill.id, { 
        paidAmount: newPaidAmount.toFixed(2),
        status: newStatus,
      });

      totalAllocated += effectiveAlloc;
      results.push({ billId: bill.id, billNumber: bill.billNumber, allocated: effectiveAlloc.toFixed(2), newStatus });
    }

    await storage.createAuditLog({
      userId: req.session.userId,
      action: "allocate_payment",
      entityType: "payment",
      entityId: payment.id,
      newValues: { allocations: results, totalAllocated },
    });

    res.json({ 
      payment, 
      allocations: results, 
      totalAllocated: totalAllocated.toFixed(2),
      errors: errors.length > 0 ? errors : undefined 
    });
  });
  
  // Get allocations for a payment
  app.get("/api/payments/:id/allocations", isAuthenticated, requireAnyPermission("create_payments", "view_payment_status"), async (req: Request, res: Response) => {
    const allocations = await storage.getPaymentAllocations(parseInt(req.params.id));
    res.json(allocations);
  });

  // AP Aging Report
  app.get("/api/ap-aging", isAuthenticated, requireAnyPermission("view_reports", "create_bills"), async (req: Request, res: Response) => {
    const aging = await storage.getAPAging();
    const totals = {
      current: aging.reduce((sum, a) => sum + parseFloat(a.current), 0).toFixed(2),
      days1to30: aging.reduce((sum, a) => sum + parseFloat(a.days1to30), 0).toFixed(2),
      days31to60: aging.reduce((sum, a) => sum + parseFloat(a.days31to60), 0).toFixed(2),
      days61to90: aging.reduce((sum, a) => sum + parseFloat(a.days61to90), 0).toFixed(2),
      over90: aging.reduce((sum, a) => sum + parseFloat(a.over90), 0).toFixed(2),
      total: aging.reduce((sum, a) => sum + parseFloat(a.total), 0).toFixed(2),
    };
    res.json({ vendors: aging, totals });
  });

  // Invoices
  // Invoices (AR) - requires create_invoices or view_invoices permission
  // Scope-based filtering: sales_crm_owner only sees their own invoices
  app.get("/api/invoices", isAuthenticated, requireAnyPermission("create_invoices", "view_invoices", "approve_invoices"), async (req: Request, res: Response) => {
    let invoices = await storage.getInvoices();
    
    // Apply scope-based filtering
    const scope = getScopeFilter(req.session.roleName || null, req.session.userId!);
    if (scope.scope === 'own' || scope.scope === 'client') {
      invoices = invoices.filter(inv => inv.createdBy === scope.userId);
    }
    
    res.json(invoices);
  });

  app.get("/api/invoices/stats", isAuthenticated, requireAnyPermission("create_invoices", "view_invoices", "approve_invoices"), async (req: Request, res: Response) => {
    const invoices = await storage.getInvoices();
    res.json({
      totalOutstanding: invoices.reduce((sum, i) => sum + (Number(i.totalAmount) - Number(i.paidAmount || 0)), 0) || 85400,
      overdueAmount: 6000,
      pendingApproval: invoices.filter(i => i.status === "draft").length || 5,
      dueThisWeek: 22000,
    });
  });

  app.post("/api/invoices", isAuthenticated, requireAnyPermission("create_invoices", "request_invoices"), async (req: Request, res: Response) => {
    try {
      const body = {
        ...req.body,
        createdBy: req.session.userId,
        invoiceDate: req.body.invoiceDate ? new Date(req.body.invoiceDate) : undefined,
        dueDate: req.body.dueDate ? new Date(req.body.dueDate) : undefined,
      };
      const validatedData = insertInvoiceSchema.parse(body);
      const invoice = await storage.createInvoice(validatedData);
      await storage.createAuditLog({
        userId: req.session.userId,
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

  app.patch("/api/invoices/:id", isAuthenticated, requirePermission("create_invoices"), async (req: Request, res: Response) => {
    const body = { ...req.body };
    if (body.invoiceDate) body.invoiceDate = new Date(body.invoiceDate);
    if (body.dueDate) body.dueDate = new Date(body.dueDate);
    const invoice = await storage.updateInvoice(parseInt(req.params.id), body);
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "update_invoice",
      entityType: "invoice",
      entityId: parseInt(req.params.id),
      newValues: req.body,
    });
    res.json(invoice);
  });

  // Invoice Line Items
  app.get("/api/invoices/:id/line-items", isAuthenticated, requireAnyPermission("create_invoices", "view_invoices"), async (req: Request, res: Response) => {
    const items = await storage.getLineItemsForInvoice(parseInt(req.params.id));
    res.json(items);
  });

  app.post("/api/invoices/:id/line-items", isAuthenticated, requirePermission("create_invoices"), async (req: Request, res: Response) => {
    try {
      const invoiceId = parseInt(req.params.id);
      const item = await storage.createLineItem({
        ...req.body,
        invoiceId,
      });
      
      // Recalculate invoice totals
      const items = await storage.getLineItemsForInvoice(invoiceId);
      const subtotal = items.reduce((sum, i) => sum + parseFloat(i.amount), 0);
      const invoice = await storage.getInvoiceById(invoiceId);
      const taxAmount = parseFloat(invoice?.taxAmount || "0");
      await storage.updateInvoice(invoiceId, {
        subtotal: subtotal.toFixed(2),
        totalAmount: (subtotal + taxAmount).toFixed(2),
      });
      
      res.json(item);
    } catch (error) {
      res.status(400).json({ message: "Failed to create line item" });
    }
  });

  app.patch("/api/invoices/:invoiceId/line-items/:id", isAuthenticated, requirePermission("create_invoices"), async (req: Request, res: Response) => {
    try {
      const invoiceId = parseInt(req.params.invoiceId);
      const itemId = parseInt(req.params.id);
      const item = await storage.updateLineItem(itemId, req.body);
      
      // Recalculate invoice totals
      const items = await storage.getLineItemsForInvoice(invoiceId);
      const subtotal = items.reduce((sum, i) => sum + parseFloat(i.amount), 0);
      const invoice = await storage.getInvoiceById(invoiceId);
      const taxAmount = parseFloat(invoice?.taxAmount || "0");
      await storage.updateInvoice(invoiceId, {
        subtotal: subtotal.toFixed(2),
        totalAmount: (subtotal + taxAmount).toFixed(2),
      });
      
      res.json(item);
    } catch (error) {
      res.status(400).json({ message: "Failed to update line item" });
    }
  });

  app.delete("/api/invoices/:invoiceId/line-items/:id", isAuthenticated, requirePermission("create_invoices"), async (req: Request, res: Response) => {
    try {
      const invoiceId = parseInt(req.params.invoiceId);
      await storage.deleteLineItem(parseInt(req.params.id));
      
      // Recalculate invoice totals
      const items = await storage.getLineItemsForInvoice(invoiceId);
      const subtotal = items.reduce((sum, i) => sum + parseFloat(i.amount), 0);
      const invoice = await storage.getInvoiceById(invoiceId);
      const taxAmount = parseFloat(invoice?.taxAmount || "0");
      await storage.updateInvoice(invoiceId, {
        subtotal: subtotal.toFixed(2),
        totalAmount: (subtotal + taxAmount).toFixed(2),
      });
      
      res.json({ success: true });
    } catch (error) {
      res.status(400).json({ message: "Failed to delete line item" });
    }
  });

  // Invoice Workflow - Submit for Approval
  app.post("/api/invoices/:id/submit", isAuthenticated, requirePermission("create_invoices"), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const invoice = await storage.getInvoiceById(id);
      if (!invoice) return res.status(404).json({ message: "Invoice not found" });
      if (invoice.status !== "draft") return res.status(400).json({ message: "Only draft invoices can be submitted" });
      
      const updated = await storage.updateInvoice(id, { status: "pending_approval" });
      
      // Create approval request
      await storage.createApprovalRequest({
        entityType: "invoice",
        entityId: id,
        requestedBy: req.session.userId || "system",
        amount: invoice.totalAmount,
      });
      
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "submit_invoice_for_approval",
        entityType: "invoice",
        entityId: id,
      });
      
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to submit invoice" });
    }
  });

  // Invoice Workflow - Approve
  app.post("/api/invoices/:id/approve", isAuthenticated, requirePermission("approve_invoices"), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const invoice = await storage.getInvoiceById(id);
      if (!invoice) return res.status(404).json({ message: "Invoice not found" });
      if (invoice.status !== "draft" && invoice.status !== "pending_approval") {
        return res.status(400).json({ message: "Invoice cannot be approved in current status" });
      }
      
      const updated = await storage.updateInvoice(id, { 
        status: "approved",
        approvedBy: req.session.userId,
        approvedAt: new Date(),
      });
      
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "approve_invoice",
        entityType: "invoice",
        entityId: id,
      });
      
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to approve invoice" });
    }
  });

  // Invoice Workflow - Reject
  app.post("/api/invoices/:id/reject", isAuthenticated, requirePermission("approve_invoices"), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const invoice = await storage.getInvoiceById(id);
      if (!invoice) return res.status(404).json({ message: "Invoice not found" });
      
      const updated = await storage.updateInvoice(id, { status: "draft" });
      
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "reject_invoice",
        entityType: "invoice",
        entityId: id,
        newValues: { reason: req.body.reason },
      });
      
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to reject invoice" });
    }
  });

  // Invoice Workflow - Send
  app.post("/api/invoices/:id/send", isAuthenticated, requirePermission("create_invoices"), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const invoice = await storage.getInvoiceById(id);
      if (!invoice) return res.status(404).json({ message: "Invoice not found" });
      if (invoice.status !== "approved" && invoice.status !== "draft") {
        return res.status(400).json({ message: "Invoice must be approved before sending" });
      }
      
      const updated = await storage.updateInvoice(id, { 
        status: "sent",
        sentAt: new Date(),
      });
      
      // Create document evidence for send action
      await storage.createDocument({
        fileName: `invoice_${invoice.invoiceNumber}_sent_evidence.json`,
        fileType: "application/json",
        documentType: "invoice_evidence",
        status: "processed",
        extractedData: {
          invoiceNumber: invoice.invoiceNumber,
          reference: `Sent at ${new Date().toISOString()} by ${req.session.userId} to ${req.body.recipientEmail}`,
          notes: "Invoice send evidence",
        },
      });
      
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "send_invoice",
        entityType: "invoice",
        entityId: id,
        newValues: { recipientEmail: req.body.recipientEmail },
      });
      
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to send invoice" });
    }
  });

  // Invoice Workflow - Record Payment
  app.post("/api/invoices/:id/record-payment", isAuthenticated, requirePermission("create_payments"), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const invoice = await storage.getInvoiceById(id);
      if (!invoice) return res.status(404).json({ message: "Invoice not found" });
      if (invoice.status !== "sent" && invoice.status !== "partially_paid" && invoice.status !== "overdue") {
        return res.status(400).json({ message: "Invoice must be sent before recording payment" });
      }
      
      const paymentAmount = parseFloat(req.body.amount);
      const currentPaid = parseFloat(invoice.paidAmount || "0");
      const totalAmount = parseFloat(invoice.totalAmount);
      const newPaidAmount = currentPaid + paymentAmount;
      
      if (newPaidAmount > totalAmount) {
        return res.status(400).json({ message: "Payment exceeds invoice amount" });
      }
      
      // Create payment record
      const payment = await storage.createPayment({
        paymentNumber: `PAY-${Date.now().toString().slice(-8)}`,
        paymentType: "incoming",
        amount: paymentAmount.toFixed(2),
        paymentDate: new Date(req.body.paymentDate || new Date()),
        paymentMethod: req.body.paymentMethod || "bank_transfer",
        status: "completed",
        createdBy: req.session.userId,
      });
      
      // Create payment allocation
      await storage.createPaymentAllocation({
        paymentId: payment.id,
        invoiceId: id,
        amount: paymentAmount.toFixed(2),
      });
      
      // Update invoice
      const newStatus = newPaidAmount >= totalAmount ? "paid" : "partially_paid";
      const updated = await storage.updateInvoice(id, {
        paidAmount: newPaidAmount.toFixed(2),
        status: newStatus,
      });
      
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "record_invoice_payment",
        entityType: "invoice",
        entityId: id,
        newValues: { paymentId: payment.id, amount: paymentAmount },
      });
      
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to record payment" });
    }
  });

  // AR Aging Report
  app.get("/api/ar-aging", isAuthenticated, requireAnyPermission("view_reports", "create_invoices"), async (req: Request, res: Response) => {
    const aging = await storage.getARAging();
    res.json(aging);
  });

  // Invoice Follow-ups
  app.get("/api/invoices/:id/follow-ups", isAuthenticated, async (req: Request, res: Response) => {
    const followUps = await storage.getFollowUpsForInvoice(parseInt(req.params.id));
    res.json(followUps);
  });

  app.post("/api/invoices/:id/follow-ups", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const invoiceId = parseInt(req.params.id);
      const followUp = await storage.createFollowUp({
        invoiceId,
        followUpType: req.body.followUpType || "reminder",
        draftContent: req.body.draftContent,
        status: "draft",
        scheduledFor: req.body.scheduledFor ? new Date(req.body.scheduledFor) : undefined,
        recipientEmail: req.body.recipientEmail,
        recipientName: req.body.recipientName,
        createdBy: req.session.userId,
      });
      
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "create_follow_up",
        entityType: "invoice",
        entityId: invoiceId,
        newValues: { followUpId: followUp.id },
      });
      
      res.json(followUp);
    } catch (error) {
      res.status(400).json({ message: "Failed to create follow-up" });
    }
  });

  app.post("/api/invoices/:invoiceId/follow-ups/:id/send", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const followUpId = parseInt(req.params.id);
      const followUp = await storage.updateFollowUp(followUpId, {
        status: "sent",
        sentAt: new Date(),
        sentBy: req.session.userId,
        sentContent: req.body.sentContent,
        sentVia: req.body.sentVia || "email",
      });
      
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "send_follow_up",
        entityType: "invoice",
        entityId: parseInt(req.params.invoiceId),
        newValues: { followUpId },
      });
      
      res.json(followUp);
    } catch (error) {
      res.status(400).json({ message: "Failed to send follow-up" });
    }
  });

  // Generate Follow-up Draft with AI
  app.post("/api/invoices/:id/generate-follow-up", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const invoiceId = parseInt(req.params.id);
      const invoice = await storage.getInvoiceById(invoiceId);
      if (!invoice) return res.status(404).json({ message: "Invoice not found" });
      
      const customer = await storage.getCustomerById(invoice.customerId);
      const followUpType = req.body.followUpType || "reminder";
      const outstanding = parseFloat(invoice.totalAmount) - parseFloat(invoice.paidAmount || "0");
      const daysOverdue = Math.floor((new Date().getTime() - new Date(invoice.dueDate).getTime()) / (1000 * 60 * 60 * 24));
      
      // Generate AI draft content
      const prompt = `Generate a professional ${followUpType} email for an unpaid invoice:
- Customer: ${customer?.name || "Valued Customer"}
- Invoice #: ${invoice.invoiceNumber}
- Outstanding Amount: $${outstanding.toFixed(2)}
- Due Date: ${new Date(invoice.dueDate).toLocaleDateString()}
- Days Overdue: ${Math.max(0, daysOverdue)}
Keep it brief, professional, and courteous.`;

      const OpenAI = (await import("openai")).default;
      const openai = new OpenAI();
      const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 500,
      });
      
      const draftContent = completion.choices[0]?.message?.content || "";
      
      // Create the follow-up draft
      const followUp = await storage.createFollowUp({
        invoiceId,
        followUpType,
        draftContent,
        status: "draft",
        recipientEmail: customer?.email || "",
        recipientName: customer?.name || "",
        createdBy: req.session.userId,
      });
      
      res.json(followUp);
    } catch (error) {
      console.error("Follow-up generation error:", error);
      res.status(500).json({ message: "Failed to generate follow-up" });
    }
  });

  // Invoice PDF Generation
  app.get("/api/invoices/:id/pdf", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const invoice = await storage.getInvoiceById(id);
      if (!invoice) return res.status(404).json({ message: "Invoice not found" });
      
      const customer = await storage.getCustomerById(invoice.customerId);
      const lineItemsList = await storage.getLineItemsForInvoice(id);
      
      // Generate simple HTML invoice that can be converted to PDF client-side
      const html = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; margin: 40px; }
    .header { display: flex; justify-content: space-between; margin-bottom: 40px; }
    .invoice-title { font-size: 28px; font-weight: bold; color: #333; }
    .invoice-number { color: #666; }
    .customer-info { margin-bottom: 30px; }
    .customer-name { font-weight: bold; font-size: 16px; }
    table { width: 100%; border-collapse: collapse; margin: 20px 0; }
    th { background: #f5f5f5; padding: 12px; text-align: left; border-bottom: 2px solid #ddd; }
    td { padding: 12px; border-bottom: 1px solid #eee; }
    .amount { text-align: right; font-family: monospace; }
    .totals { margin-top: 30px; text-align: right; }
    .total-row { padding: 8px 0; }
    .grand-total { font-size: 20px; font-weight: bold; border-top: 2px solid #333; padding-top: 12px; }
    .terms { margin-top: 40px; padding-top: 20px; border-top: 1px solid #eee; color: #666; }
  </style>
</head>
<body>
  <div class="header">
    <div class="invoice-title">INVOICE</div>
    <div>
      <div class="invoice-number">#${invoice.invoiceNumber}</div>
      <div>Date: ${new Date(invoice.invoiceDate).toLocaleDateString()}</div>
      <div>Due: ${new Date(invoice.dueDate).toLocaleDateString()}</div>
    </div>
  </div>
  
  <div class="customer-info">
    <div class="customer-name">${customer?.name || "Customer"}</div>
    <div>${customer?.address || ""}</div>
    <div>${customer?.email || ""}</div>
  </div>
  
  <table>
    <thead>
      <tr>
        <th>Description</th>
        <th class="amount">Qty</th>
        <th class="amount">Unit Price</th>
        <th class="amount">Amount</th>
      </tr>
    </thead>
    <tbody>
      ${lineItemsList.length > 0 ? lineItemsList.map(item => `
        <tr>
          <td>${item.description}</td>
          <td class="amount">${item.quantity}</td>
          <td class="amount">$${parseFloat(item.unitPrice).toFixed(2)}</td>
          <td class="amount">$${parseFloat(item.amount).toFixed(2)}</td>
        </tr>
      `).join("") : `
        <tr>
          <td>Services rendered</td>
          <td class="amount">1</td>
          <td class="amount">$${parseFloat(invoice.subtotal).toFixed(2)}</td>
          <td class="amount">$${parseFloat(invoice.subtotal).toFixed(2)}</td>
        </tr>
      `}
    </tbody>
  </table>
  
  <div class="totals">
    <div class="total-row">Subtotal: $${parseFloat(invoice.subtotal).toFixed(2)}</div>
    <div class="total-row">Tax: $${parseFloat(invoice.taxAmount || "0").toFixed(2)}</div>
    <div class="total-row grand-total">Total: $${parseFloat(invoice.totalAmount).toFixed(2)}</div>
  </div>
  
  ${invoice.terms ? `<div class="terms"><strong>Terms:</strong> ${invoice.terms}</div>` : ""}
  ${invoice.notes ? `<div class="terms"><strong>Notes:</strong> ${invoice.notes}</div>` : ""}
</body>
</html>`;
      
      res.setHeader("Content-Type", "text/html");
      res.send(html);
    } catch (error) {
      res.status(500).json({ message: "Failed to generate invoice PDF" });
    }
  });

  // Payments
  // Payments - requires create_payments or view_payment_status permission
  // Scope-based filtering applied
  app.get("/api/payments", isAuthenticated, requireAnyPermission("create_payments", "view_payment_status"), async (req: Request, res: Response) => {
    let payments = await storage.getPayments();
    
    // Apply scope-based filtering
    const scope = getScopeFilter(req.session.roleName || null, req.session.userId!);
    if (scope.scope === 'own') {
      payments = payments.filter(p => p.createdBy === scope.userId);
    }
    
    res.json(payments);
  });

  app.get("/api/payments/stats", isAuthenticated, requireAnyPermission("create_payments", "view_payment_status"), async (req: Request, res: Response) => {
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

  app.post("/api/payments", isAuthenticated, requirePermission("create_payments"), async (req: Request, res: Response) => {
    try {
      const { paymentDate, amount, ...rest } = req.body;
      const validatedData = insertPaymentSchema.parse({
        ...rest,
        paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
        amount: amount?.toString(),
        createdBy: req.session.userId,
      });
      const payment = await storage.createPayment(validatedData);
      await storage.createAuditLog({
        userId: req.session.userId,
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

  app.patch("/api/payments/:id", isAuthenticated, requirePermission("create_payments"), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const payment = await storage.getPaymentById(id);
      if (!payment) {
        return res.status(404).json({ message: "Payment not found" });
      }

      // Only allow updating specific fields - status for voiding, reference/description for updates
      const updateSchema = z.object({
        status: z.enum(["pending", "completed", "voided", "unallocated"]).optional(),
        reference: z.string().optional(),
        bankReference: z.string().optional(),
        description: z.string().optional(),
      });

      const validatedData = updateSchema.parse(req.body);
      
      // Prevent voiding already voided payments
      if (validatedData.status === "voided" && payment.status === "voided") {
        return res.status(400).json({ message: "Payment is already voided" });
      }

      const updatedPayment = await storage.updatePayment(id, validatedData);
      await storage.createAuditLog({
        userId: req.session.userId,
        action: validatedData.status === "voided" ? "void_payment" : "update_payment",
        entityType: "payment",
        entityId: id,
        oldValues: payment,
        newValues: updatedPayment,
      });
      res.json(updatedPayment);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: fromZodError(error).message });
      }
      throw error;
    }
  });

  // Journals
  // Journals - requires create_journals or approve_journals permission  
  app.get("/api/journals", isAuthenticated, requireAnyPermission("create_journals", "approve_journals"), async (req: Request, res: Response) => {
    const journals = await storage.getJournals();
    res.json(journals);
  });

  app.get("/api/journals/stats", isAuthenticated, requireAnyPermission("create_journals", "approve_journals"), async (req: Request, res: Response) => {
    const journals = await storage.getJournals();
    res.json({
      totalDraft: journals.filter(j => j.status === "draft").length || 5,
      pendingReview: journals.filter(j => j.status === "pending_review").length || 3,
      postedThisMonth: journals.filter(j => j.status === "posted").length || 42,
      reversals: 2,
    });
  });

  app.post("/api/journals", isAuthenticated, requirePermission("create_journals"), async (req: Request, res: Response) => {
    try {
      const { lines, ...headerData } = req.body;
      
      if (lines && Array.isArray(lines)) {
        const result = await journalService.createJournalWithLines({
          lines,
          journalDate: new Date(headerData.journalDate),
          description: headerData.description,
          reference: headerData.reference,
          sourceType: headerData.sourceType || "manual",
          sourceId: headerData.sourceId,
          createdBy: req.session.userId,
          isAdjustment: headerData.isAdjustment,
        });
        
        if (!result.success) {
          return res.status(400).json({ message: result.error });
        }
        return res.json(result.journal);
      }
      
      const validatedData = insertJournalHeaderSchema.parse({
        ...headerData,
        createdBy: req.session.userId,
      });
      const journal = await storage.createJournal(validatedData);
      await storage.createAuditLog({
        userId: req.session.userId,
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

  app.get("/api/journals/:id", isAuthenticated, requireAnyPermission("create_journals", "approve_journals"), async (req: Request, res: Response) => {
    const journal = await storage.getJournalById(parseInt(req.params.id));
    if (!journal) {
      return res.status(404).json({ message: "Journal not found" });
    }
    res.json(journal);
  });

  app.get("/api/journals/:id/lines", isAuthenticated, requireAnyPermission("create_journals", "approve_journals"), async (req: Request, res: Response) => {
    const lines = await storage.getJournalLines(parseInt(req.params.id));
    res.json(lines);
  });

  app.post("/api/journals/:id/submit", isAuthenticated, requirePermission("create_journals"), async (req: Request, res: Response) => {
    const result = await journalService.submitForReview(
      parseInt(req.params.id),
      req.session.userId!
    );
    if (!result.success) {
      return res.status(400).json({ message: result.error });
    }
    const journal = await storage.getJournalById(parseInt(req.params.id));
    res.json(journal);
  });

  app.post("/api/journals/:id/approve", isAuthenticated, requirePermission("approve_journals"), async (req: Request, res: Response) => {
    const result = await journalService.approveJournal(
      parseInt(req.params.id),
      req.session.userId!
    );
    if (!result.success) {
      return res.status(400).json({ message: result.error });
    }
    const journal = await storage.getJournalById(parseInt(req.params.id));
    res.json(journal);
  });

  app.post("/api/journals/:id/post", isAuthenticated, requirePermission("posting"), async (req: Request, res: Response) => {
    const result = await journalService.postJournal(
      parseInt(req.params.id),
      req.session.userId!
    );
    if (!result.success) {
      return res.status(400).json({ message: result.error });
    }
    const journal = await storage.getJournalById(parseInt(req.params.id));
    res.json(journal);
  });

  app.post("/api/journals/:id/reverse", isAuthenticated, requirePermission("posting"), async (req: Request, res: Response) => {
    const result = await journalService.reverseJournal(
      parseInt(req.params.id),
      req.session.userId!,
      req.body.reason
    );
    if (!result.success) {
      return res.status(400).json({ message: result.error });
    }
    res.json({ original: await storage.getJournalById(parseInt(req.params.id)), reversal: result.reversalJournal });
  });

  app.delete("/api/journals/:id", isAuthenticated, requirePermission("create_journals"), async (req: Request, res: Response) => {
    const journal = await storage.getJournalById(parseInt(req.params.id));
    if (!journal) {
      return res.status(404).json({ message: "Journal not found" });
    }
    if (journal.status !== "draft") {
      return res.status(400).json({ message: "Only draft journals can be deleted" });
    }
    await storage.deleteJournal(parseInt(req.params.id));
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "delete_journal",
      entityType: "journal",
      entityId: journal.id,
      oldValues: journal,
    });
    res.json({ success: true });
  });

  app.post("/api/journals/generate/from-bill/:id", isAuthenticated, requirePermission("create_journals"), async (req: Request, res: Response) => {
    const result = await journalService.generateFromVendorBill(
      parseInt(req.params.id),
      req.session.userId!
    );
    if (!result.success) {
      return res.status(400).json({ message: result.error });
    }
    res.json(result.journal);
  });

  app.post("/api/journals/generate/from-invoice/:id", isAuthenticated, requirePermission("create_journals"), async (req: Request, res: Response) => {
    const result = await journalService.generateFromInvoice(
      parseInt(req.params.id),
      req.session.userId!
    );
    if (!result.success) {
      return res.status(400).json({ message: result.error });
    }
    res.json(result.journal);
  });

  app.post("/api/journals/generate/from-payment/:id", isAuthenticated, requirePermission("create_journals"), async (req: Request, res: Response) => {
    const result = await journalService.generateFromPayment(
      parseInt(req.params.id),
      req.session.userId!
    );
    if (!result.success) {
      return res.status(400).json({ message: result.error });
    }
    res.json(result.journal);
  });

  // Trial Balance & Reports - requires view_reports permission
  app.get("/api/trial-balance", isAuthenticated, requireAnyPermission("view_reports", "create_journals"), async (req: Request, res: Response) => {
    const periodId = req.query.periodId ? parseInt(req.query.periodId as string) : undefined;
    const trialBalance = await storage.getTrialBalance(periodId);
    const totalDebit = trialBalance.reduce((sum, item) => sum + parseFloat(item.debit), 0);
    const totalCredit = trialBalance.reduce((sum, item) => sum + parseFloat(item.credit), 0);
    res.json({
      items: trialBalance,
      totalDebit: totalDebit.toFixed(2),
      totalCredit: totalCredit.toFixed(2),
      isBalanced: Math.abs(totalDebit - totalCredit) < 0.01,
    });
  });

  // ============================================
  // Financial Statements
  // ============================================
  // Financial Statements - requires view_reports or view_statements permission
  app.get("/api/financial-statements", isAuthenticated, requireAnyPermission("view_reports", "view_statements", "statements"), async (req: Request, res: Response) => {
    const statements = await storage.getFinancialStatements();
    res.json(statements);
  });

  app.get("/api/financial-statements/:id", isAuthenticated, async (req: Request, res: Response) => {
    const id = parseInt(req.params.id);
    const statement = await storage.getFinancialStatementById(id);
    if (!statement) {
      return res.status(404).json({ message: "Statement not found" });
    }
    res.json(statement);
  });

  app.post("/api/financial-statements", isAuthenticated, requirePermission("statements"), async (req: Request, res: Response) => {
    try {
      const statement = await storage.createFinancialStatement({
        ...req.body,
        createdBy: req.session.userId,
      });
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "create_financial_statement",
        entityType: "financial_statement",
        entityId: statement.id,
        newValues: req.body,
      });
      res.json(statement);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: fromZodError(error).message });
      }
      throw error;
    }
  });

  app.patch("/api/financial-statements/:id", isAuthenticated, requirePermission("statements"), async (req: Request, res: Response) => {
    const id = parseInt(req.params.id);
    const existing = await storage.getFinancialStatementById(id);
    if (!existing) {
      return res.status(404).json({ message: "Statement not found" });
    }
    const updated = await storage.updateFinancialStatement(id, req.body);
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "update_financial_statement",
      entityType: "financial_statement",
      entityId: id,
      oldValues: existing,
      newValues: req.body,
    });
    res.json(updated);
  });

  app.delete("/api/financial-statements/:id", isAuthenticated, requirePermission("statements"), async (req: Request, res: Response) => {
    const id = parseInt(req.params.id);
    const existing = await storage.getFinancialStatementById(id);
    if (!existing) {
      return res.status(404).json({ message: "Statement not found" });
    }
    await storage.deleteFinancialStatement(id);
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "delete_financial_statement",
      entityType: "financial_statement",
      entityId: id,
      oldValues: existing,
    });
    res.json({ message: "Statement deleted" });
  });

  // Statement Versions
  app.get("/api/financial-statements/:statementId/versions", isAuthenticated, async (req: Request, res: Response) => {
    const statementId = parseInt(req.params.statementId);
    const versions = await storage.getStatementVersions(statementId);
    res.json(versions);
  });

  app.get("/api/statement-versions/:id", isAuthenticated, async (req: Request, res: Response) => {
    const id = parseInt(req.params.id);
    const version = await storage.getStatementVersionById(id);
    if (!version) {
      return res.status(404).json({ message: "Version not found" });
    }
    res.json(version);
  });

  app.post("/api/financial-statements/:statementId/versions", isAuthenticated, requirePermission("statements"), async (req: Request, res: Response) => {
    try {
      const statementId = parseInt(req.params.statementId);
      const statement = await storage.getFinancialStatementById(statementId);
      if (!statement) {
        return res.status(404).json({ message: "Statement not found" });
      }
      
      // Get next version number
      const existingVersions = await storage.getStatementVersions(statementId);
      const nextVersionNumber = existingVersions.length > 0 
        ? Math.max(...existingVersions.map(v => v.versionNumber)) + 1 
        : 1;
      
      const version = await storage.createStatementVersion({
        statementId,
        versionNumber: nextVersionNumber,
        status: "draft",
        createdBy: req.session.userId,
        ...req.body,
      });
      
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "create_statement_version",
        entityType: "statement_version",
        entityId: version.id,
        newValues: { statementId, versionNumber: nextVersionNumber },
      });
      res.json(version);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: fromZodError(error).message });
      }
      throw error;
    }
  });

  app.patch("/api/statement-versions/:id", isAuthenticated, requirePermission("statements"), async (req: Request, res: Response) => {
    const id = parseInt(req.params.id);
    const existing = await storage.getStatementVersionById(id);
    if (!existing) {
      return res.status(404).json({ message: "Version not found" });
    }
    
    // Handle status transitions
    const { status } = req.body;
    const updateData: any = { ...req.body };
    
    if (status === "approved" && existing.status !== "approved") {
      updateData.approvedBy = req.session.userId;
      updateData.approvedAt = new Date();
    }
    if (status === "published" && existing.status !== "published") {
      updateData.publishedBy = req.session.userId;
      updateData.publishedAt = new Date();
    }
    
    const updated = await storage.updateStatementVersion(id, updateData);
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "update_statement_version",
      entityType: "statement_version",
      entityId: id,
      oldValues: existing,
      newValues: updateData,
    });
    res.json(updated);
  });

  // Generate Statement Data
  app.post("/api/financial-statements/:statementId/generate", isAuthenticated, requirePermission("statements"), async (req: Request, res: Response) => {
    const statementId = parseInt(req.params.statementId);
    const statement = await storage.getFinancialStatementById(statementId);
    if (!statement) {
      return res.status(404).json({ message: "Statement not found" });
    }
    
    const periodId = statement.periodId || undefined;
    let data;
    
    switch (statement.type) {
      case "profit_loss":
        data = await storage.generateProfitLossData(periodId);
        break;
      case "balance_sheet":
        data = await storage.generateBalanceSheetData(periodId);
        break;
      case "cash_flow":
        data = await storage.generateCashFlowData(periodId);
        break;
      case "trial_balance":
        // Convert trial balance to statement format
        const trialBalance = await storage.getTrialBalance(periodId);
        const lines = trialBalance.map((item, index) => ({
          lineNumber: index + 1,
          label: item.account.name,
          lineType: "account" as const,
          accountId: item.account.id,
          accountCode: item.account.code,
          accountName: item.account.name,
          amount: (parseFloat(item.debit) - parseFloat(item.credit)).toFixed(2),
        }));
        const totalDebit = trialBalance.reduce((sum, item) => sum + parseFloat(item.debit), 0);
        const totalCredit = trialBalance.reduce((sum, item) => sum + parseFloat(item.credit), 0);
        data = {
          generatedAt: new Date().toISOString(),
          lines,
          totals: {
            totalDebit: totalDebit.toFixed(2),
            totalCredit: totalCredit.toFixed(2),
          },
        };
        break;
      default:
        return res.status(400).json({ message: `Unknown statement type: ${statement.type}` });
    }
    
    // Create new version with generated data
    const existingVersions = await storage.getStatementVersions(statementId);
    const nextVersionNumber = existingVersions.length > 0 
      ? Math.max(...existingVersions.map(v => v.versionNumber)) + 1 
      : 1;
    
    const version = await storage.createStatementVersion({
      statementId,
      versionNumber: nextVersionNumber,
      status: "draft",
      data,
      createdBy: req.session.userId,
    });
    
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "generate_statement",
      entityType: "statement_version",
      entityId: version.id,
      newValues: { statementId, type: statement.type, versionNumber: nextVersionNumber },
    });
    
    res.json(version);
  });

  // Statement Lines
  app.get("/api/statement-versions/:versionId/lines", isAuthenticated, async (req: Request, res: Response) => {
    const versionId = parseInt(req.params.versionId);
    const lines = await storage.getStatementLines(versionId);
    res.json(lines);
  });

  // Drilldown: Get journals for an account (efficient query)
  app.get("/api/accounts/:accountId/journals", isAuthenticated, async (req: Request, res: Response) => {
    const accountId = parseInt(req.params.accountId);
    const result = await storage.getJournalsByAccountId(accountId);
    res.json(result);
  });

  // Statement Packs
  app.get("/api/statement-versions/:versionId/packs", isAuthenticated, async (req: Request, res: Response) => {
    const versionId = parseInt(req.params.versionId);
    const packs = await storage.getStatementPacks(versionId);
    res.json(packs);
  });

  app.get("/api/statement-packs/:id", isAuthenticated, async (req: Request, res: Response) => {
    const id = parseInt(req.params.id);
    const pack = await storage.getStatementPackById(id);
    if (!pack) {
      return res.status(404).json({ message: "Pack not found" });
    }
    res.json(pack);
  });

  app.post("/api/statement-versions/:versionId/packs", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const versionId = parseInt(req.params.versionId);
      const version = await storage.getStatementVersionById(versionId);
      if (!version) {
        return res.status(404).json({ message: "Version not found" });
      }
      
      const pack = await storage.createStatementPack({
        versionId,
        ...req.body,
        createdBy: req.session.userId,
      });
      
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "create_statement_pack",
        entityType: "statement_pack",
        entityId: pack.id,
        newValues: { versionId, packType: req.body.packType },
      });
      res.json(pack);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: fromZodError(error).message });
      }
      throw error;
    }
  });

  app.patch("/api/statement-packs/:id", isAuthenticated, async (req: Request, res: Response) => {
    const id = parseInt(req.params.id);
    const existing = await storage.getStatementPackById(id);
    if (!existing) {
      return res.status(404).json({ message: "Pack not found" });
    }
    
    const updateData: any = { ...req.body };
    if (req.body.publish && !existing.publishedAt) {
      updateData.publishedBy = req.session.userId;
      updateData.publishedAt = new Date();
    }
    
    const updated = await storage.updateStatementPack(id, updateData);
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "update_statement_pack",
      entityType: "statement_pack",
      entityId: id,
      oldValues: existing,
      newValues: updateData,
    });
    res.json(updated);
  });

  app.delete("/api/statement-packs/:id", isAuthenticated, async (req: Request, res: Response) => {
    const id = parseInt(req.params.id);
    const existing = await storage.getStatementPackById(id);
    if (!existing) {
      return res.status(404).json({ message: "Pack not found" });
    }
    await storage.deleteStatementPack(id);
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "delete_statement_pack",
      entityType: "statement_pack",
      entityId: id,
      oldValues: existing,
    });
    res.json({ message: "Pack deleted" });
  });

  // Generate statement preview (P&L, Balance Sheet, Cash Flow)
  app.get("/api/statements/preview/:type", isAuthenticated, async (req: Request, res: Response) => {
    const type = req.params.type;
    const periodId = req.query.periodId ? parseInt(req.query.periodId as string) : undefined;
    
    let data;
    switch (type) {
      case "profit_loss":
        data = await storage.generateProfitLossData(periodId);
        break;
      case "balance_sheet":
        data = await storage.generateBalanceSheetData(periodId);
        break;
      case "cash_flow":
        data = await storage.generateCashFlowData(periodId);
        break;
      default:
        return res.status(400).json({ message: `Unknown statement type: ${type}` });
    }
    
    res.json(data);
  });

  // Export statement version as Excel
  app.get("/api/statement-versions/:id/export/excel", isAuthenticated, async (req: Request, res: Response) => {
    const id = parseInt(req.params.id);
    const version = await storage.getStatementVersionById(id);
    if (!version || !version.data) {
      return res.status(404).json({ message: "Version not found or no data" });
    }
    
    const statement = await storage.getFinancialStatementById(version.statementId);
    const data = version.data as any;
    
    // Create Excel workbook
    const ExcelJS = require("exceljs");
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet(statement?.name || "Financial Statement");
    
    // Set column widths
    worksheet.columns = [
      { key: "label", header: "Description", width: 50 },
      { key: "amount", header: "Amount", width: 20 },
    ];
    
    // Add header
    worksheet.addRow({ label: statement?.name || "Financial Statement", amount: "" });
    worksheet.addRow({ label: `Generated: ${new Date(data.generatedAt).toLocaleDateString()}`, amount: "" });
    worksheet.addRow({ label: "", amount: "" });
    
    // Add statement lines
    for (const line of data.lines) {
      if (line.lineType === "spacer") {
        worksheet.addRow({ label: "", amount: "" });
        continue;
      }
      
      const indent = "  ".repeat(line.indentLevel || 0);
      const label = `${indent}${line.accountCode ? `${line.accountCode} - ` : ""}${line.label}`;
      const amount = line.lineType === "header" ? "" : parseFloat(line.amount || "0");
      
      const row = worksheet.addRow({ label, amount });
      
      if (line.isBold || line.lineType === "header" || line.lineType === "total") {
        row.font = { bold: true };
      }
      if (line.lineType === "total") {
        row.getCell(2).border = { top: { style: "double" } };
      }
    }
    
    // Format amount column as currency
    worksheet.getColumn("amount").numFmt = "$#,##0.00;($#,##0.00)";
    
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="${statement?.name || "statement"}_v${version.versionNumber}.xlsx"`);
    
    await workbook.xlsx.write(res);
    res.end();
  });

  // Export statement version as PDF (HTML format for browser rendering)
  app.get("/api/statement-versions/:id/export/pdf", isAuthenticated, async (req: Request, res: Response) => {
    const id = parseInt(req.params.id);
    const version = await storage.getStatementVersionById(id);
    if (!version || !version.data) {
      return res.status(404).json({ message: "Version not found or no data" });
    }
    
    const statement = await storage.getFinancialStatementById(version.statementId);
    const data = version.data as any;
    
    // Generate HTML for PDF printing
    const formatCurrency = (value: string) => {
      const num = parseFloat(value || "0");
      return `$${Math.abs(num).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    };
    
    let html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${statement?.name || "Financial Statement"}</title>
  <style>
    body { font-family: Inter, system-ui, sans-serif; margin: 40px; color: #1a1a1a; }
    h1 { font-size: 24px; margin-bottom: 8px; }
    .meta { color: #666; font-size: 12px; margin-bottom: 24px; }
    table { width: 100%; border-collapse: collapse; }
    td { padding: 8px 12px; border-bottom: 1px solid #eee; }
    .header { background: #f5f5f5; font-weight: 600; }
    .total { font-weight: 700; border-top: 2px solid #333; }
    .subtotal { font-weight: 500; }
    .amount { text-align: right; font-family: "JetBrains Mono", monospace; }
    .negative { color: #dc2626; }
    .indent-1 { padding-left: 32px; }
    .indent-2 { padding-left: 52px; }
    .spacer { height: 16px; }
    @media print { body { margin: 20px; } }
  </style>
</head>
<body>
  <h1>${statement?.name || "Financial Statement"}</h1>
  <div class="meta">
    Version ${version.versionNumber} | Generated: ${new Date(data.generatedAt).toLocaleDateString()} | Status: ${version.status}
  </div>
  <table>
    <tbody>
`;
    
    for (const line of data.lines) {
      if (line.lineType === "spacer") {
        html += `<tr class="spacer"><td colspan="2"></td></tr>`;
        continue;
      }
      
      const classes = [];
      if (line.lineType === "header") classes.push("header");
      if (line.lineType === "total") classes.push("total");
      if (line.lineType === "subtotal") classes.push("subtotal");
      if (line.indentLevel) classes.push(`indent-${line.indentLevel}`);
      
      const amountNum = parseFloat(line.amount || "0");
      const amountClass = amountNum < 0 ? "amount negative" : "amount";
      const displayAmount = line.lineType === "header" ? "" : 
        (line.isNegated ? `(${formatCurrency(line.amount)})` : formatCurrency(line.amount));
      
      html += `
      <tr class="${classes.join(" ")}">
        <td>${line.accountCode ? `<span style="color:#666;font-size:11px">${line.accountCode}</span> ` : ""}${line.label}</td>
        <td class="${amountClass}">${displayAmount}</td>
      </tr>`;
    }
    
    html += `
    </tbody>
  </table>
</body>
</html>`;
    
    res.setHeader("Content-Type", "text/html");
    res.send(html);
  });

  // Budgets
  // Budgets - requires manage_budgets or view_budgets permission
  // Scope-based filtering: project_owner only sees their budgets
  app.get("/api/budgets", isAuthenticated, requireAnyPermission("manage_budgets", "view_budgets", "view_project_budgets"), async (req: Request, res: Response) => {
    let budgets = await storage.getBudgets();
    
    // Apply scope-based filtering for project owners
    const scope = getScopeFilter(req.session.roleName || null, req.session.userId!);
    if (scope.scope === 'project') {
      budgets = budgets.filter(b => b.createdBy === scope.userId);
    }
    
    res.json(budgets);
  });

  app.post("/api/budgets", isAuthenticated, requirePermission("manage_budgets"), async (req: Request, res: Response) => {
    try {
      const validatedData = insertBudgetSchema.parse({
        ...req.body,
        createdBy: req.session.userId,
      });
      const budget = await storage.createBudget(validatedData);
      await storage.createAuditLog({
        userId: req.session.userId,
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

  // Update budget commentary
  app.patch("/api/budgets/:id/commentary", isAuthenticated, requirePermission("manage_budgets"), async (req: Request, res: Response) => {
    try {
      const budgetId = parseInt(req.params.id);
      const { varianceCommentary } = req.body;
      
      const existingBudget = await storage.getBudgetById(budgetId);
      if (!existingBudget) {
        return res.status(404).json({ message: "Budget not found" });
      }
      
      const updated = await storage.updateBudget(budgetId, {
        varianceCommentary,
        commentaryUpdatedAt: new Date(),
        commentaryUpdatedBy: req.session.userId,
      });
      
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "update_budget_commentary",
        entityType: "budget",
        entityId: budgetId,
        oldValues: { varianceCommentary: existingBudget.varianceCommentary },
        newValues: { varianceCommentary },
      });
      
      res.json(updated);
    } catch (error) {
      console.error("Error updating budget commentary:", error);
      res.status(500).json({ message: "Failed to update commentary" });
    }
  });

  // Bank Transactions
  // ============================================
  // Bank Reconciliation
  // ============================================
  
  // Get bank statements
  // Bank Reconciliation - requires manage_reconciliation permission
  app.get("/api/bank-statements", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    const statements = await storage.getBankStatements();
    res.json(statements);
  });

  // Get bank transactions (optionally filtered by statement)
  app.get("/api/bank-transactions", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    const statementId = req.query.statementId ? parseInt(req.query.statementId as string) : undefined;
    const transactions = await storage.getBankTransactions(statementId);
    res.json(transactions);
  });

  // Get reconciliation stats
  app.get("/api/reconciliation/stats", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    const transactions = await storage.getBankTransactions();
    const matched = transactions.filter(t => t.matchStatus === "matched").length;
    const unmatched = transactions.filter(t => t.matchStatus === "unmatched").length;
    const exceptions = transactions.filter(t => t.matchStatus === "exception").length;
    const total = transactions.length;
    
    res.json({
      matched,
      unmatched,
      exceptions,
      total,
      matchRate: total > 0 ? Math.round((matched / total) * 100) : 0,
    });
  });

  // Import bank statement from CSV
  app.post("/api/bank-statements/import", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const { bankName, accountNumber, statementDate, transactions } = req.body;
      
      if (!transactions || !Array.isArray(transactions) || transactions.length === 0) {
        return res.status(400).json({ message: "No transactions provided" });
      }

      // Create bank statement
      const statement = await storage.createBankStatement({
        bankName: bankName || "Unknown Bank",
        accountNumber: accountNumber || null,
        statementDate: new Date(statementDate || Date.now()),
        openingBalance: null,
        closingBalance: null,
        status: "imported",
      });

      // Create bank transactions
      const bankTxns = transactions.map((tx: { date: string; description: string; reference?: string; amount: string; type: string }) => ({
        statementId: statement.id,
        transactionDate: new Date(tx.date),
        description: tx.description || "",
        reference: tx.reference || null,
        amount: tx.amount,
        type: tx.type || (parseFloat(tx.amount) >= 0 ? "credit" : "debit"),
        matchStatus: "unmatched",
      }));

      const createdTxns = await storage.createBankTransactions(bankTxns);

      await storage.createAuditLog({
        userId: req.session.userId,
        action: "import_bank_statement",
        entityType: "bank_statement",
        entityId: statement.id,
        newValues: { transactionCount: createdTxns.length },
      });

      res.json({ statement, transactions: createdTxns });
    } catch (error) {
      console.error("Import error:", error);
      res.status(500).json({ message: "Failed to import bank statement" });
    }
  });

  // Auto-match transactions
  app.post("/api/reconciliation/auto-match", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const unmatched = await storage.getUnmatchedBankTransactions();
      const payments = await storage.getPayments();
      
      const matches: Array<{ transactionId: number; paymentId: number; confidence: number; matchType: string }> = [];
      
      for (const tx of unmatched) {
        const txAmount = Math.abs(parseFloat(tx.amount));
        const txDate = new Date(tx.transactionDate);
        
        for (const payment of payments) {
          const paymentAmount = parseFloat(payment.amount);
          const paymentDate = new Date(payment.paymentDate);
          const dateDiff = Math.abs(txDate.getTime() - paymentDate.getTime()) / (1000 * 60 * 60 * 24);
          
          let confidence = 0;
          let matchType = "";
          
          // Exact amount match
          if (Math.abs(txAmount - paymentAmount) < 0.01) {
            confidence += 50;
            matchType = "exact_amount";
            
            // Date within 3 days
            if (dateDiff <= 3) {
              confidence += 30;
              matchType = "exact_amount_close_date";
            }
            
            // Reference match (fuzzy)
            if (tx.reference && payment.reference && 
                tx.reference.toLowerCase().includes(payment.reference.toLowerCase())) {
              confidence += 20;
              matchType = "exact_match";
            }
          }
          
          if (confidence >= 50) {
            matches.push({
              transactionId: tx.id,
              paymentId: payment.id,
              confidence,
              matchType,
            });
          }
        }
      }
      
      // Sort by confidence and take best match for each transaction
      const bestMatches = matches
        .sort((a, b) => b.confidence - a.confidence)
        .filter((match, index, self) => 
          self.findIndex(m => m.transactionId === match.transactionId) === index
        );
      
      res.json({ suggestions: bestMatches, total: unmatched.length });
    } catch (error) {
      console.error("Auto-match error:", error);
      res.status(500).json({ message: "Failed to auto-match transactions" });
    }
  });

  // Get match suggestions for a specific transaction
  app.get("/api/bank-transactions/:id/suggestions", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const transaction = await storage.getBankTransactionById(parseInt(req.params.id));
      if (!transaction) {
        return res.status(404).json({ message: "Transaction not found" });
      }

      const txAmount = Math.abs(parseFloat(transaction.amount));
      const txDate = new Date(transaction.transactionDate);
      const isCredit = transaction.type === "credit";

      // Get payments of matching type
      const payments = await storage.getPayments();
      const matchingPayments = payments.filter(p => 
        (isCredit && p.paymentType === "incoming") || (!isCredit && p.paymentType === "outgoing")
      );

      // Get invoices (for incoming/credit transactions)
      const invoices = isCredit ? await storage.getInvoices() : [];
      const unpaidInvoices = invoices.filter(inv => 
        inv.status === "sent" || inv.status === "partially_paid" || inv.status === "overdue"
      );

      // Get vendor bills (for outgoing/debit transactions)
      const bills = !isCredit ? await storage.getVendorBills() : [];
      const unpaidBills = bills.filter(bill => 
        bill.status === "posted" || bill.status === "partially_paid"
      );

      const suggestions: Array<{
        type: "payment" | "invoice" | "vendor_bill";
        id: number;
        reference: string;
        amount: string;
        date: Date;
        confidence: number;
        matchType: string;
      }> = [];

      // Score payments
      for (const payment of matchingPayments) {
        const paymentAmount = parseFloat(payment.amount);
        const paymentDate = new Date(payment.paymentDate);
        const dateDiff = Math.abs(txDate.getTime() - paymentDate.getTime()) / (1000 * 60 * 60 * 24);
        
        let confidence = 0;
        let matchType = "";

        if (Math.abs(txAmount - paymentAmount) < 0.01) {
          confidence += 50;
          matchType = "exact_amount";
          if (dateDiff <= 3) { confidence += 30; matchType = "exact_amount_close_date"; }
          if (dateDiff <= 1) { confidence += 10; matchType = "exact_match"; }
        } else if (Math.abs(txAmount - paymentAmount) / paymentAmount < 0.05) {
          confidence += 30;
          matchType = "close_amount";
        }

        if (transaction.reference && payment.reference && 
            transaction.reference.toLowerCase().includes(payment.reference.toLowerCase())) {
          confidence += 15;
        }

        if (confidence >= 30) {
          suggestions.push({
            type: "payment",
            id: payment.id,
            reference: payment.paymentNumber,
            amount: payment.amount,
            date: paymentDate,
            confidence,
            matchType,
          });
        }
      }

      // Score invoices (for credit transactions)
      for (const invoice of unpaidInvoices) {
        const invoiceAmount = parseFloat(invoice.totalAmount) - parseFloat(invoice.paidAmount || "0");
        const invoiceDate = new Date(invoice.invoiceDate);
        const dateDiff = Math.abs(txDate.getTime() - invoiceDate.getTime()) / (1000 * 60 * 60 * 24);
        
        let confidence = 0;
        let matchType = "";

        if (Math.abs(txAmount - invoiceAmount) < 0.01) {
          confidence += 50;
          matchType = "exact_amount";
          if (dateDiff <= 30) { confidence += 20; }
        } else if (txAmount >= invoiceAmount && txAmount < invoiceAmount * 1.1) {
          confidence += 30;
          matchType = "close_amount";
        }

        if (confidence >= 30) {
          suggestions.push({
            type: "invoice",
            id: invoice.id,
            reference: invoice.invoiceNumber,
            amount: invoice.totalAmount,
            date: invoiceDate,
            confidence,
            matchType,
          });
        }
      }

      // Score vendor bills (for debit transactions)
      for (const bill of unpaidBills) {
        const billAmount = parseFloat(bill.totalAmount) - parseFloat(bill.paidAmount || "0");
        const billDate = new Date(bill.billDate);
        const dateDiff = Math.abs(txDate.getTime() - billDate.getTime()) / (1000 * 60 * 60 * 24);
        
        let confidence = 0;
        let matchType = "";

        if (Math.abs(txAmount - billAmount) < 0.01) {
          confidence += 50;
          matchType = "exact_amount";
          if (dateDiff <= 30) { confidence += 20; }
        } else if (txAmount >= billAmount && txAmount < billAmount * 1.1) {
          confidence += 30;
          matchType = "close_amount";
        }

        if (confidence >= 30) {
          suggestions.push({
            type: "vendor_bill",
            id: bill.id,
            reference: bill.billNumber,
            amount: bill.totalAmount,
            date: billDate,
            confidence,
            matchType,
          });
        }
      }

      // Sort by confidence
      suggestions.sort((a, b) => b.confidence - a.confidence);

      res.json({ transaction, suggestions: suggestions.slice(0, 10) });
    } catch (error) {
      console.error("Suggestions error:", error);
      res.status(500).json({ message: "Failed to get match suggestions" });
    }
  });

  // Match a transaction to a payment
  app.post("/api/bank-transactions/:id/match", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const transactionId = parseInt(req.params.id);
      const { paymentId } = req.body;

      const transaction = await storage.getBankTransactionById(transactionId);
      if (!transaction) {
        return res.status(404).json({ message: "Transaction not found" });
      }

      const payment = await storage.getPaymentById(paymentId);
      if (!payment) {
        return res.status(404).json({ message: "Payment not found" });
      }

      // Update transaction with match
      const updated = await storage.updateBankTransaction(transactionId, {
        matchStatus: "matched",
        matchedPaymentId: paymentId,
      });

      // Update payment with bank reference
      await storage.updatePayment(paymentId, {
        bankReference: transaction.reference || `TXN-${transactionId}`,
      });

      await storage.createAuditLog({
        userId: req.session.userId,
        action: "match_transaction",
        entityType: "bank_transaction",
        entityId: transactionId,
        newValues: { matchedPaymentId: paymentId },
      });

      res.json(updated);
    } catch (error) {
      console.error("Match error:", error);
      res.status(500).json({ message: "Failed to match transaction" });
    }
  });

  // Mark transaction as exception
  app.post("/api/bank-transactions/:id/exception", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const transactionId = parseInt(req.params.id);
      const { reason } = req.body;

      const transaction = await storage.getBankTransactionById(transactionId);
      if (!transaction) {
        return res.status(404).json({ message: "Transaction not found" });
      }

      const updated = await storage.updateBankTransaction(transactionId, {
        matchStatus: "exception",
      });

      await storage.createAuditLog({
        userId: req.session.userId,
        action: "mark_exception",
        entityType: "bank_transaction",
        entityId: transactionId,
        newValues: { reason: reason || "Marked as exception" },
      });

      res.json(updated);
    } catch (error) {
      console.error("Exception error:", error);
      res.status(500).json({ message: "Failed to mark exception" });
    }
  });

  // Create payment from unmatched bank transaction
  app.post("/api/bank-transactions/:id/create-payment", isAuthenticated, requireAnyPermission("manage_reconciliation", "create_payments"), async (req: Request, res: Response) => {
    try {
      const transactionId = parseInt(req.params.id);
      const transaction = await storage.getBankTransactionById(transactionId);
      if (!transaction) {
        return res.status(404).json({ message: "Transaction not found" });
      }

      if (transaction.matchStatus !== "unmatched") {
        return res.status(400).json({ message: "Transaction is already matched or marked as exception" });
      }

      // Create a draft payment from the bank transaction
      const payment = await storage.createPayment({
        paymentNumber: `PAY-${Date.now().toString().slice(-8)}`,
        paymentType: transaction.type === "credit" ? "incoming" : "outgoing",
        paymentDate: new Date(transaction.transactionDate),
        amount: Math.abs(parseFloat(transaction.amount)).toFixed(2),
        paymentMethod: "bank_transfer",
        reference: transaction.reference || null,
        bankReference: `TXN-${transactionId}`,
        notes: transaction.description || "Created from bank transaction",
        status: "pending",
        createdBy: req.session.userId,
      });

      // Match the transaction to the new payment
      await storage.updateBankTransaction(transactionId, {
        matchStatus: "matched",
        matchedPaymentId: payment.id,
      });

      await storage.createAuditLog({
        userId: req.session.userId,
        action: "create_payment_from_transaction",
        entityType: "bank_transaction",
        entityId: transactionId,
        newValues: { paymentId: payment.id },
      });

      res.json({ payment, transaction: await storage.getBankTransactionById(transactionId) });
    } catch (error) {
      console.error("Create payment error:", error);
      res.status(500).json({ message: "Failed to create payment" });
    }
  });

  // Unmatch a transaction
  app.post("/api/bank-transactions/:id/unmatch", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const transactionId = parseInt(req.params.id);
      const transaction = await storage.getBankTransactionById(transactionId);
      if (!transaction) {
        return res.status(404).json({ message: "Transaction not found" });
      }

      const updated = await storage.updateBankTransaction(transactionId, {
        matchStatus: "unmatched",
        matchedPaymentId: null,
      });

      await storage.createAuditLog({
        userId: req.session.userId,
        action: "unmatch_transaction",
        entityType: "bank_transaction",
        entityId: transactionId,
      });

      res.json(updated);
    } catch (error) {
      console.error("Unmatch error:", error);
      res.status(500).json({ message: "Failed to unmatch transaction" });
    }
  });

  // Self-transfer detection endpoints
  app.get("/api/bank-transactions/self-transfer-suggestions", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const { findSelfTransferPairs } = await import("./bookkeeping-automation");
      const matches = await findSelfTransferPairs(3);
      res.json({ suggestions: matches });
    } catch (error) {
      console.error("Self-transfer detection error:", error);
      res.status(500).json({ message: "Failed to detect self-transfers" });
    }
  });

  app.post("/api/bank-transactions/pair-self-transfer", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const pairSchema = z.object({
        transaction1Id: z.number().int().positive(),
        transaction2Id: z.number().int().positive(),
        transferType: z.enum(["internal", "interbank", "cash_deposit", "cash_withdrawal"]).optional().default("internal"),
      });
      
      const validated = pairSchema.parse(req.body);
      const { pairSelfTransfers } = await import("./bookkeeping-automation");
      
      const result = await pairSelfTransfers(validated.transaction1Id, validated.transaction2Id, validated.transferType);
      if (!result.success) {
        return res.status(400).json({ message: result.error });
      }

      // Return the updated transactions
      const tx1 = await storage.getBankTransactionById(validated.transaction1Id);
      const tx2 = await storage.getBankTransactionById(validated.transaction2Id);

      await storage.createAuditLog({
        userId: req.session.userId,
        action: "pair_self_transfer",
        entityType: "bank_transaction",
        entityId: validated.transaction1Id,
        newValues: { pairedWith: validated.transaction2Id, transferType: validated.transferType },
      });

      res.json({ success: true, message: "Transactions paired as self-transfer", transactions: [tx1, tx2] });
    } catch (error: any) {
      if (error.name === "ZodError") {
        return res.status(400).json({ message: "Invalid input", errors: error.errors });
      }
      console.error("Pair self-transfer error:", error);
      res.status(500).json({ message: "Failed to pair self-transfer" });
    }
  });

  app.post("/api/bank-transactions/run-self-transfer-detection", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const { runSelfTransferDetection } = await import("./bookkeeping-automation");
      const result = await runSelfTransferDetection();
      
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "run_self_transfer_detection",
        entityType: "system",
        entityId: 0,
        newValues: result,
      });

      res.json(result);
    } catch (error) {
      console.error("Self-transfer detection error:", error);
      res.status(500).json({ message: "Failed to run self-transfer detection" });
    }
  });

  // Tax categorization endpoints (TDS & GST) - require reconciliation permission for compliance operations
  app.get("/api/tax/categories", isAuthenticated, requireAnyPermission("manage_reconciliation", "view_ledger"), async (req: Request, res: Response) => {
    try {
      const { TDS_CATEGORIES, GST_CATEGORIES, COMMON_SAC_CODES } = await import("./bookkeeping-automation");
      res.json({ 
        tds: TDS_CATEGORIES, 
        gst: GST_CATEGORIES,
        sacCodes: COMMON_SAC_CODES
      });
    } catch (error) {
      console.error("Tax categories error:", error);
      res.status(500).json({ message: "Failed to get tax categories" });
    }
  });

  app.post("/api/bank-transactions/:id/categorize-tax", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const transactionId = parseInt(req.params.id);
      
      const taxCategorySchema = z.object({
        taxCategory: z.string().nullable().optional(),
        tdsRate: z.number().min(0).max(100).nullable().optional(),
        tdsAmount: z.number().min(0).nullable().optional(),
        gstRate: z.number().min(0).max(100).nullable().optional(),
        gstAmount: z.number().min(0).nullable().optional(),
        hsnSacCode: z.string().nullable().optional(),
        ledgerAccountId: z.number().int().positive().nullable().optional(),
      });
      
      const validated = taxCategorySchema.parse(req.body);

      const transaction = await storage.getBankTransactionById(transactionId);
      if (!transaction) {
        return res.status(404).json({ message: "Transaction not found" });
      }

      const updated = await storage.updateBankTransaction(transactionId, {
        taxCategory: validated.taxCategory || null,
        tdsRate: validated.tdsRate ? String(validated.tdsRate) : null,
        tdsAmount: validated.tdsAmount ? String(validated.tdsAmount) : null,
        gstRate: validated.gstRate ? String(validated.gstRate) : null,
        gstAmount: validated.gstAmount ? String(validated.gstAmount) : null,
        hsnSacCode: validated.hsnSacCode || null,
        ledgerAccountId: validated.ledgerAccountId || null,
      });

      await storage.createAuditLog({
        userId: req.session.userId,
        action: "categorize_tax",
        entityType: "bank_transaction",
        entityId: transactionId,
        oldValues: { taxCategory: transaction.taxCategory },
        newValues: { taxCategory, tdsRate, gstRate },
      });

      res.json(updated);
    } catch (error) {
      console.error("Tax categorization error:", error);
      res.status(500).json({ message: "Failed to categorize tax" });
    }
  });

  app.post("/api/bank-transactions/:id/suggest-tax", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const transactionId = parseInt(req.params.id);
      const transaction = await storage.getBankTransactionById(transactionId);
      if (!transaction) {
        return res.status(404).json({ message: "Transaction not found" });
      }

      const { suggestTaxCategory } = await import("./bookkeeping-automation");
      const suggestion = suggestTaxCategory(
        transaction.description || "",
        Math.abs(parseFloat(transaction.amount)),
        transaction.type as "debit" | "credit"
      );
      suggestion.transactionId = transactionId;

      res.json(suggestion);
    } catch (error) {
      console.error("Tax suggestion error:", error);
      res.status(500).json({ message: "Failed to suggest tax category" });
    }
  });

  app.post("/api/bank-transactions/auto-categorize-tax", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const { autoCategorizeTaxTransactions } = await import("./bookkeeping-automation");
      const result = await autoCategorizeTaxTransactions();

      await storage.createAuditLog({
        userId: req.session.userId,
        action: "auto_categorize_tax",
        entityType: "system",
        entityId: 0,
        newValues: { categorized: result.categorized, suggestionsCount: result.suggestions.length },
      });

      res.json(result);
    } catch (error) {
      console.error("Auto-categorize tax error:", error);
      res.status(500).json({ message: "Failed to auto-categorize tax" });
    }
  });

  app.post("/api/tax/calculate-tds", isAuthenticated, requireAnyPermission("manage_reconciliation", "view_ledger"), async (req: Request, res: Response) => {
    try {
      const tdsCalcSchema = z.object({
        amount: z.number().positive(),
        category: z.string(),
        isIndividual: z.boolean().optional().default(false),
      });
      const validated = tdsCalcSchema.parse(req.body);
      const { calculateTDS } = await import("./bookkeeping-automation");
      const result = calculateTDS(validated.amount, validated.category as any, validated.isIndividual);
      res.json(result);
    } catch (error: any) {
      if (error.name === "ZodError") {
        return res.status(400).json({ message: "Invalid input", errors: error.errors });
      }
      console.error("TDS calculation error:", error);
      res.status(500).json({ message: "Failed to calculate TDS" });
    }
  });

  app.post("/api/tax/calculate-gst", isAuthenticated, requireAnyPermission("manage_reconciliation", "view_ledger"), async (req: Request, res: Response) => {
    try {
      const gstCalcSchema = z.object({
        amount: z.number().positive(),
        rate: z.number().min(0).max(100),
        isInclusive: z.boolean().optional().default(false),
      });
      const validated = gstCalcSchema.parse(req.body);
      const { calculateGST } = await import("./bookkeeping-automation");
      const result = calculateGST(validated.amount, validated.rate, validated.isInclusive);
      res.json(result);
    } catch (error: any) {
      if (error.name === "ZodError") {
        return res.status(400).json({ message: "Invalid input", errors: error.errors });
      }
      console.error("GST calculation error:", error);
      res.status(500).json({ message: "Failed to calculate GST" });
    }
  });

  // Close Cycles
  // Period Close - requires manage_close or close permission
  app.get("/api/close-cycles", isAuthenticated, requireAnyPermission("manage_close", "close"), async (req: Request, res: Response) => {
    const cycles = await storage.getCloseCycles();
    res.json(cycles);
  });

  app.post("/api/close-cycles", isAuthenticated, requirePermission("manage_close"), async (req: Request, res: Response) => {
    try {
      const { name, periodType, periodStart, periodEnd, tasks } = req.body;
      
      if (!name || !periodType || !periodStart || !periodEnd) {
        return res.status(400).json({ message: "Missing required fields: name, periodType, periodStart, periodEnd" });
      }
      
      const validPeriodTypes = ["monthly", "quarterly", "annual"];
      if (!validPeriodTypes.includes(periodType)) {
        return res.status(400).json({ message: "Invalid period type" });
      }
      
      const cycle = await storage.createCloseCycle({
        name,
        periodType,
        periodStart: new Date(periodStart),
        periodEnd: new Date(periodEnd),
        status: "open",
      });

      if (tasks && tasks.length > 0) {
        for (let i = 0; i < tasks.length; i++) {
          await storage.createCloseTask({
            cycleId: cycle.id,
            name: tasks[i].name,
            description: tasks[i].description || null,
            assigneeId: tasks[i].assigneeId || null,
            dueDate: tasks[i].dueDate ? new Date(tasks[i].dueDate) : null,
            status: "pending",
            order: i + 1,
            dependsOnTaskId: tasks[i].dependsOnTaskId || null,
          });
        }
      }

      await storage.createAuditLog({
        userId: req.session.userId,
        action: "create_close_cycle",
        entityType: "close_cycle",
        entityId: cycle.id,
        newValues: { name, periodType },
      });

      res.json(cycle);
    } catch (error) {
      console.error("Create close cycle error:", error);
      res.status(500).json({ message: "Failed to create close cycle" });
    }
  });

  app.patch("/api/close-cycles/:id", isAuthenticated, requirePermission("manage_close"), async (req: Request, res: Response) => {
    try {
      const cycleId = parseInt(req.params.id);
      const updates = req.body;
      
      if (updates.status === "closed") {
        const tasks = await storage.getCloseTasks(cycleId);
        const allCompleted = tasks.length > 0 && tasks.every(t => t.status === "completed");
        
        if (!allCompleted) {
          return res.status(400).json({ 
            message: "Cannot close period: not all tasks are completed",
            pendingTasks: tasks.filter(t => t.status !== "completed").length
          });
        }
        
        updates.closedAt = new Date();
        updates.closedBy = req.session.userId;
      }
      
      if (updates.status && !["open", "in_progress", "closed"].includes(updates.status)) {
        return res.status(400).json({ message: "Invalid status value" });
      }
      
      const cycle = await storage.updateCloseCycle(cycleId, updates);
      
      await storage.createAuditLog({
        userId: req.session.userId,
        action: updates.status === "closed" ? "close_period" : "update_close_cycle",
        entityType: "close_cycle",
        entityId: cycleId,
        newValues: updates,
      });

      res.json(cycle);
    } catch (error) {
      console.error("Update close cycle error:", error);
      res.status(500).json({ message: "Failed to update close cycle" });
    }
  });

  app.get("/api/close-tasks", isAuthenticated, requireAnyPermission("manage_close", "close"), async (req: Request, res: Response) => {
    const cycleId = req.query.cycleId ? parseInt(req.query.cycleId as string) : undefined;
    const tasks = await storage.getCloseTasks(cycleId);
    res.json(tasks);
  });

  app.patch("/api/close-tasks/:id", isAuthenticated, requirePermission("manage_close"), async (req: Request, res: Response) => {
    try {
      const taskId = parseInt(req.params.id);
      const updates = req.body;
      
      const validStatuses = ["pending", "in_progress", "completed", "blocked"];
      if (updates.status && !validStatuses.includes(updates.status)) {
        return res.status(400).json({ message: "Invalid status value" });
      }
      
      if (updates.status === "completed") {
        updates.completedAt = new Date();
        updates.completedBy = req.session.userId;
      }
      
      const task = await storage.updateCloseTask(taskId, updates);
      
      await storage.createAuditLog({
        userId: req.session.userId,
        action: updates.status === "completed" ? "complete_close_task" : "update_close_task",
        entityType: "close_task",
        entityId: taskId,
        newValues: updates,
      });

      res.json(task);
    } catch (error) {
      console.error("Update close task error:", error);
      res.status(500).json({ message: "Failed to update close task" });
    }
  });

  app.get("/api/close-tasks/:id/evidence", isAuthenticated, requireAnyPermission("manage_close", "close"), async (req: Request, res: Response) => {
    try {
      const taskId = parseInt(req.params.id);
      const evidence = await storage.getCloseEvidence(taskId);
      res.json(evidence);
    } catch (error) {
      console.error("Get evidence error:", error);
      res.status(500).json({ message: "Failed to get evidence" });
    }
  });

  app.post("/api/close-tasks/:id/evidence", isAuthenticated, requirePermission("manage_close"), async (req: Request, res: Response) => {
    try {
      const taskId = parseInt(req.params.id);
      const { documentId, description } = req.body;
      
      if (!description && !documentId) {
        return res.status(400).json({ message: "Evidence must have a description or document reference" });
      }
      
      const evidence = await storage.createCloseEvidence({
        taskId,
        documentId: documentId || null,
        description: description || null,
        uploadedBy: req.session.userId,
      });

      await storage.createAuditLog({
        userId: req.session.userId,
        action: "add_close_evidence",
        entityType: "close_evidence",
        entityId: evidence.id,
        newValues: { taskId, description },
      });

      res.json(evidence);
    } catch (error) {
      console.error("Add evidence error:", error);
      res.status(500).json({ message: "Failed to add evidence" });
    }
  });

  app.get("/api/close-cycles/:id/readiness", isAuthenticated, requireAnyPermission("manage_close", "close"), async (req: Request, res: Response) => {
    try {
      const cycleId = parseInt(req.params.id);
      const cycle = await storage.getCloseCycleById(cycleId);
      if (!cycle) {
        return res.status(404).json({ message: "Cycle not found" });
      }

      const tasks = await storage.getCloseTasks(cycleId);
      const total = tasks.length;
      const completed = tasks.filter(t => t.status === "completed").length;
      const blocked = tasks.filter(t => t.status === "blocked").length;
      const inProgress = tasks.filter(t => t.status === "in_progress").length;
      const pending = tasks.filter(t => t.status === "pending").length;
      
      const overdueTasks = tasks.filter(t => {
        if (t.status === "completed") return false;
        if (!t.dueDate) return false;
        return new Date(t.dueDate) < new Date();
      });

      const blockers = tasks.filter(t => t.status === "blocked").map(t => ({
        id: t.id,
        name: t.name,
        reason: "Task is blocked",
      }));

      const isReady = completed === total && total > 0;

      res.json({
        cycleId,
        cycleName: cycle.name,
        status: cycle.status,
        progress: total > 0 ? Math.round((completed / total) * 100) : 0,
        total,
        completed,
        inProgress,
        pending,
        blocked,
        overdueTasks: overdueTasks.map(t => ({ id: t.id, name: t.name, dueDate: t.dueDate })),
        blockers,
        isReady,
      });
    } catch (error) {
      console.error("Get readiness error:", error);
      res.status(500).json({ message: "Failed to get readiness" });
    }
  });

  // ============================================
  // Compliance Tracker
  // ============================================
  // Compliance Tracker - view_audit covers compliance viewing
  app.get("/api/compliance/categories", isAuthenticated, requireAnyPermission("view_audit", "config"), async (req: Request, res: Response) => {
    const categories = await storage.getComplianceCategories();
    res.json(categories);
  });

  app.post("/api/compliance/categories", isAuthenticated, requirePermission("config"), async (req: Request, res: Response) => {
    try {
      const { name, description, color } = req.body;
      if (!name) {
        return res.status(400).json({ message: "Name is required" });
      }
      const category = await storage.createComplianceCategory({ name, description, color });
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "create_compliance_category",
        entityType: "compliance_category",
        entityId: category.id,
        newValues: { name, description, color },
      });
      res.json(category);
    } catch (error) {
      console.error("Create compliance category error:", error);
      res.status(500).json({ message: "Failed to create category" });
    }
  });

  app.get("/api/compliance/items", isAuthenticated, requireAnyPermission("view_audit", "config"), async (req: Request, res: Response) => {
    const items = await storage.getComplianceItems();
    res.json(items);
  });

  app.get("/api/compliance/items/:id", isAuthenticated, requireAnyPermission("view_audit", "config"), async (req: Request, res: Response) => {
    const item = await storage.getComplianceItemById(parseInt(req.params.id));
    if (!item) {
      return res.status(404).json({ message: "Item not found" });
    }
    res.json(item);
  });

  app.post("/api/compliance/items", isAuthenticated, requirePermission("config"), async (req: Request, res: Response) => {
    try {
      const { name, description, categoryId, filingType, frequency, dueDate, reminderDays, escalationDays, assigneeId, priority, notes } = req.body;
      
      if (!name || !filingType || !frequency || !dueDate) {
        return res.status(400).json({ message: "Missing required fields: name, filingType, frequency, dueDate" });
      }
      
      const validFilingTypes = ["tax_filing", "regulatory_report", "license_renewal", "audit", "insurance", "contract", "other"];
      if (!validFilingTypes.includes(filingType)) {
        return res.status(400).json({ message: "Invalid filing type" });
      }
      
      const validFrequencies = ["one_time", "monthly", "quarterly", "annual"];
      if (!validFrequencies.includes(frequency)) {
        return res.status(400).json({ message: "Invalid frequency" });
      }
      
      const item = await storage.createComplianceItem({
        name,
        description,
        categoryId: categoryId || null,
        filingType,
        frequency,
        dueDate: new Date(dueDate),
        reminderDays: reminderDays || 7,
        escalationDays: escalationDays || 3,
        assigneeId: assigneeId || null,
        priority: priority || "medium",
        notes: notes || null,
        status: "pending",
      });
      
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "create_compliance_item",
        entityType: "compliance_item",
        entityId: item.id,
        newValues: req.body,
      });
      
      res.json(item);
    } catch (error) {
      console.error("Create compliance item error:", error);
      res.status(500).json({ message: "Failed to create compliance item" });
    }
  });

  app.patch("/api/compliance/items/:id", isAuthenticated, requirePermission("config"), async (req: Request, res: Response) => {
    try {
      const itemId = parseInt(req.params.id);
      const updates = req.body;
      
      const validStatuses = ["pending", "in_progress", "completed", "overdue"];
      if (updates.status && !validStatuses.includes(updates.status)) {
        return res.status(400).json({ message: "Invalid status value" });
      }
      
      if (updates.status === "completed") {
        updates.completedAt = new Date();
        updates.completedBy = req.session.userId;
      }
      
      if (updates.dueDate) {
        updates.dueDate = new Date(updates.dueDate);
      }
      
      const item = await storage.updateComplianceItem(itemId, updates);
      
      await storage.createAuditLog({
        userId: req.session.userId,
        action: updates.status === "completed" ? "complete_compliance_item" : "update_compliance_item",
        entityType: "compliance_item",
        entityId: itemId,
        newValues: updates,
      });
      
      res.json(item);
    } catch (error) {
      console.error("Update compliance item error:", error);
      res.status(500).json({ message: "Failed to update compliance item" });
    }
  });

  app.get("/api/compliance/items/:id/evidence", isAuthenticated, requireAnyPermission("view_audit", "config"), async (req: Request, res: Response) => {
    try {
      const itemId = parseInt(req.params.id);
      const evidence = await storage.getComplianceEvidence(itemId);
      res.json(evidence);
    } catch (error) {
      console.error("Get compliance evidence error:", error);
      res.status(500).json({ message: "Failed to get evidence" });
    }
  });

  app.post("/api/compliance/items/:id/evidence", isAuthenticated, requirePermission("config"), async (req: Request, res: Response) => {
    try {
      const itemId = parseInt(req.params.id);
      const { documentId, description } = req.body;
      
      if (!description && !documentId) {
        return res.status(400).json({ message: "Evidence must have a description or document reference" });
      }
      
      const evidence = await storage.createComplianceEvidence({
        complianceItemId: itemId,
        documentId: documentId || null,
        description: description || null,
        uploadedBy: req.session.userId,
      });
      
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "add_compliance_evidence",
        entityType: "compliance_evidence",
        entityId: evidence.id,
        newValues: { itemId, description, documentId },
      });
      
      res.json(evidence);
    } catch (error) {
      console.error("Create compliance evidence error:", error);
      res.status(500).json({ message: "Failed to add evidence" });
    }
  });

  app.get("/api/compliance/stats", isAuthenticated, requireAnyPermission("view_audit", "config"), async (req: Request, res: Response) => {
    try {
      const items = await storage.getComplianceItems();
      const now = new Date();
      
      const total = items.length;
      const completed = items.filter(i => i.status === "completed").length;
      const overdue = items.filter(i => i.status !== "completed" && new Date(i.dueDate) < now).length;
      const dueSoon = items.filter(i => {
        if (i.status === "completed") return false;
        const dueDate = new Date(i.dueDate);
        const daysUntilDue = Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        return daysUntilDue >= 0 && daysUntilDue <= 7;
      }).length;
      const pending = items.filter(i => i.status === "pending" && new Date(i.dueDate) >= now).length;
      const inProgress = items.filter(i => i.status === "in_progress").length;
      
      const upcomingItems = items
        .filter(i => i.status !== "completed")
        .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
        .slice(0, 5);
      
      res.json({
        total,
        completed,
        overdue,
        dueSoon,
        pending,
        inProgress,
        completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
        upcomingItems,
      });
    } catch (error) {
      console.error("Get compliance stats error:", error);
      res.status(500).json({ message: "Failed to get stats" });
    }
  });

  app.get("/api/compliance/calendar", isAuthenticated, requireAnyPermission("view_audit", "config"), async (req: Request, res: Response) => {
    try {
      const { month, year } = req.query;
      const items = await storage.getComplianceItems();
      const categories = await storage.getComplianceCategories();
      
      const categoryMap = new Map(categories.map(c => [c.id, c]));
      
      const calendarItems = items.map(item => ({
        ...item,
        category: item.categoryId ? categoryMap.get(item.categoryId) : null,
      }));
      
      if (month && year) {
        const startOfMonth = new Date(parseInt(year as string), parseInt(month as string) - 1, 1);
        const endOfMonth = new Date(parseInt(year as string), parseInt(month as string), 0);
        
        const filteredItems = calendarItems.filter(item => {
          const dueDate = new Date(item.dueDate);
          return dueDate >= startOfMonth && dueDate <= endOfMonth;
        });
        
        return res.json(filteredItems);
      }
      
      res.json(calendarItems);
    } catch (error) {
      console.error("Get compliance calendar error:", error);
      res.status(500).json({ message: "Failed to get calendar items" });
    }
  });

  // Approvals
  // Approvals - requires approvals permission
  app.get("/api/approvals", isAuthenticated, requireAnyPermission("approvals", "approve_bills", "approve_invoices", "approve_journals"), async (req: Request, res: Response) => {
    const approvals = await storage.getApprovalRequests();
    res.json(approvals);
  });

  app.post("/api/approvals/:id/approve", isAuthenticated, requireAnyPermission("approvals", "approve_bills", "approve_invoices", "approve_journals"), async (req: Request, res: Response) => {
    try {
      // Get the approval request first to find the entity
      const approvals = await storage.getApprovalRequests();
      const existingApproval = approvals.find(a => a.id === parseInt(req.params.id));
      if (!existingApproval) {
        return res.status(404).json({ message: "Approval request not found" });
      }
      
      const approval = await storage.updateApprovalRequest(parseInt(req.params.id), {
        status: "approved",
        approverId: req.session.userId,
        approvedAt: new Date(),
      });
      
      // Update the underlying entity based on entity type
      if (existingApproval.entityType === "invoice" && existingApproval.entityId) {
        await storage.updateInvoice(existingApproval.entityId, {
          status: "approved",
          approvedBy: req.session.userId,
          approvedAt: new Date(),
        });
        await storage.createAuditLog({
          userId: req.session.userId,
          action: "approve_invoice",
          entityType: "invoice",
          entityId: existingApproval.entityId,
        });
      } else if (existingApproval.entityType === "vendor_bill" && existingApproval.entityId) {
        await storage.updateVendorBill(existingApproval.entityId, {
          status: "approved",
          approvedBy: req.session.userId,
          approvedAt: new Date(),
        });
        await storage.createAuditLog({
          userId: req.session.userId,
          action: "approve_bill",
          entityType: "vendor_bill",
          entityId: existingApproval.entityId,
        });
      } else if (existingApproval.entityType === "journal" && existingApproval.entityId) {
        await storage.updateJournal(existingApproval.entityId, {
          status: "approved",
          reviewedBy: req.session.userId,
          reviewedAt: new Date(),
        });
        await storage.createAuditLog({
          userId: req.session.userId,
          action: "approve_journal",
          entityType: "journal",
          entityId: existingApproval.entityId,
        });
      }
      
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "approve_request",
        entityType: "approval_request",
        entityId: parseInt(req.params.id),
      });
      res.json(approval);
    } catch (error: any) {
      console.error("Error approving request:", error);
      res.status(500).json({ message: error.message || "Failed to approve request" });
    }
  });

  app.post("/api/approvals/:id/reject", isAuthenticated, requireAnyPermission("approvals", "approve_bills", "approve_invoices", "approve_journals"), async (req: Request, res: Response) => {
    const approval = await storage.updateApprovalRequest(parseInt(req.params.id), {
      status: "rejected",
      approverId: req.session.userId,
      approvedAt: new Date(),
      comments: req.body.comments,
    });
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "reject_request",
      entityType: "approval_request",
      entityId: parseInt(req.params.id),
    });
    res.json(approval);
  });

  // Audit Logs
  // Audit Logs - requires view_audit or export_audit permission
  app.get("/api/audit-logs", isAuthenticated, requirePermission("view_audit"), async (req: Request, res: Response) => {
    const { startDate, endDate, action, entityType, userId } = req.query;
    
    let logs = await storage.getAuditLogs();
    
    // Apply filters
    if (startDate) {
      const start = new Date(startDate as string);
      logs = logs.filter(log => new Date(log.createdAt) >= start);
    }
    if (endDate) {
      const end = new Date(endDate as string);
      end.setHours(23, 59, 59, 999);
      logs = logs.filter(log => new Date(log.createdAt) <= end);
    }
    if (action && action !== "all") {
      logs = logs.filter(log => log.action.includes(action as string));
    }
    if (entityType && entityType !== "all") {
      logs = logs.filter(log => log.entityType === entityType);
    }
    if (userId) {
      logs = logs.filter(log => log.userId === userId);
    }
    
    res.json(logs);
  });

  // Export audit logs as CSV
  app.get("/api/audit-logs/export", isAuthenticated, requireAnyPermission("view_audit", "export_audit"), async (req: Request, res: Response) => {
    const { startDate, endDate, action, entityType, format = "csv" } = req.query;
    
    let logs = await storage.getAuditLogs();
    
    // Apply same filters
    if (startDate) {
      const start = new Date(startDate as string);
      logs = logs.filter(log => new Date(log.createdAt) >= start);
    }
    if (endDate) {
      const end = new Date(endDate as string);
      end.setHours(23, 59, 59, 999);
      logs = logs.filter(log => new Date(log.createdAt) <= end);
    }
    if (action && action !== "all") {
      logs = logs.filter(log => log.action.includes(action as string));
    }
    if (entityType && entityType !== "all") {
      logs = logs.filter(log => log.entityType === entityType);
    }
    
    // Generate CSV
    const headers = ["Timestamp", "User ID", "Action", "Entity Type", "Entity ID", "IP Address", "Old Values", "New Values"];
    const rows = logs.map(log => [
      new Date(log.createdAt).toISOString(),
      log.userId || "",
      log.action,
      log.entityType,
      log.entityId?.toString() || "",
      log.ipAddress || "",
      log.oldValues ? JSON.stringify(log.oldValues) : "",
      log.newValues ? JSON.stringify(log.newValues) : "",
    ]);
    
    const csvContent = [
      headers.join(","),
      ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(","))
    ].join("\n");
    
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="audit-logs-${new Date().toISOString().split("T")[0]}.csv"`);
    res.send(csvContent);
  });

  // Get unique values for filter dropdowns
  app.get("/api/audit-logs/filters", isAuthenticated, requirePermission("view_audit"), async (req: Request, res: Response) => {
    const logs = await storage.getAuditLogs();
    
    const actions = Array.from(new Set(logs.map(log => log.action))).sort();
    const entityTypes = Array.from(new Set(logs.map(log => log.entityType))).sort();
    const users = Array.from(new Set(logs.map(log => log.userId).filter(Boolean))).sort();
    
    res.json({ actions, entityTypes, users });
  });

  // Documents
  // Documents - with ACL enforcement for access
  // Finance roles can view all documents, others filtered by ACL
  app.get("/api/documents", isAuthenticated, async (req: Request, res: Response) => {
    let documents = await storage.getDocuments();
    
    // Apply document ACL filtering for non-finance roles
    const scope = getScopeFilter(req.session.roleName || null, req.session.userId!);
    if (scope.scope !== 'all') {
      documents = documents.filter(doc => {
        const docAccessRoles = doc.accessRoles || [];
        return docAccessRoles.length === 0 || checkDocumentAccess(docAccessRoles, req.session.roleName || null);
      });
    }
    
    res.json(documents);
  });

  app.get("/api/documents/stats", isAuthenticated, async (req: Request, res: Response) => {
    const documents = await storage.getDocuments();
    res.json({
      total: documents.length,
      pending: documents.filter(d => d.status === "pending").length,
      classifying: documents.filter(d => d.status === "classifying").length,
      classified: documents.filter(d => d.status === "classified" || d.status === "extracted").length,
      exception: documents.filter(d => d.status === "exception").length,
      reviewed: documents.filter(d => d.status === "reviewed" || d.status === "linked").length,
    });
  });

  app.get("/api/documents/:id", isAuthenticated, async (req: Request, res: Response) => {
    const doc = await storage.getDocumentById(parseInt(req.params.id));
    if (!doc) {
      return res.status(404).json({ message: "Document not found" });
    }
    
    // Document ACL enforcement
    const docAccessRoles = doc.accessRoles || [];
    if (docAccessRoles.length > 0 && !checkDocumentAccess(docAccessRoles, req.session.roleName || null)) {
      return res.status(403).json({ message: "Access denied to this document" });
    }
    
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "view_document",
      entityType: "document",
      entityId: doc.id,
    });
    res.json(doc);
  });

  app.post("/api/documents/upload", isAuthenticated, requireAnyPermission("create_bills", "create_invoices", "config"), upload.single("file"), async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      const fileBuffer = fs.readFileSync(req.file.path);
      const fileHash = calculateFileHash(fileBuffer);
      
      const existingDoc = await checkForDuplicates(fileHash);
      if (existingDoc) {
        fs.unlinkSync(req.file.path);
        return res.status(409).json({
          message: "Duplicate document detected",
          duplicateOf: existingDoc.id,
          originalFileName: existingDoc.fileName,
        });
      }

      const document = await storage.createDocument({
        fileName: req.file.originalname,
        fileType: req.file.mimetype,
        fileSize: req.file.size,
        filePath: req.file.path,
        fileHash,
        status: "pending",
        uploadedBy: req.session.userId,
        accessRoles: ["finance_admin", "finance_approver", "platform_admin"],
      });

      await storage.createAuditLog({
        userId: req.session.userId,
        action: "upload_document",
        entityType: "document",
        entityId: document.id,
        newValues: { fileName: document.fileName },
      });

      res.json(document);
    } catch (error: any) {
      console.error("Upload error:", error);
      res.status(500).json({ message: error.message || "Upload failed" });
    }
  });

  app.post("/api/documents/:id/process", isAuthenticated, requireAnyPermission("create_bills", "create_invoices", "config"), async (req: Request, res: Response) => {
    try {
      const doc = await storage.getDocumentById(parseInt(req.params.id));
      if (!doc) {
        return res.status(404).json({ message: "Document not found" });
      }

      // Check document ACL
      const docAccessRoles = doc.accessRoles || [];
      if (docAccessRoles.length > 0 && !checkDocumentAccess(docAccessRoles, req.session.roleName || null)) {
        return res.status(403).json({ message: "Access denied: insufficient document permissions" });
      }

      await storage.updateDocument(doc.id, { status: "classifying" });

      let fileContent = "";
      let fileBuffer = Buffer.from("");
      
      if (doc.filePath && fs.existsSync(doc.filePath)) {
        // Read the file buffer for image processing
        fileBuffer = fs.readFileSync(doc.filePath);
        
        if (doc.fileType === "text/csv" || doc.fileType.includes("text")) {
          fileContent = fileBuffer.toString("utf-8");
        } else if (doc.fileType.startsWith("image/")) {
          // For images, we'll use vision API - pass minimal text context
          fileContent = `[Image file: ${doc.fileName}] Processing with vision API.`;
        } else {
          fileContent = `[Binary file: ${doc.fileName}] Please classify based on the filename and any metadata available.`;
        }
      } else {
        fileContent = `[File not accessible] Filename: ${doc.fileName}`;
      }

      const result = await processDocument(doc.fileName, fileContent, fileBuffer, doc.filePath || undefined);

      const similarDocs = await findSimilarDocuments(result.extraction.data);
      const isDuplicate = similarDocs.length > 0;

      const updatedDoc = await storage.updateDocument(doc.id, {
        documentType: result.classification.documentType,
        status: result.recommendedAction === "exception" ? "exception" : "classified",
        extractedData: result.extraction.data,
        confidenceScore: String(result.overallConfidence),
        classificationConfidence: String(result.classification.confidence),
        extractionConfidence: String(result.extraction.confidence),
        aiNotes: result.extraction.clarificationQuestions.length > 0
          ? `Questions: ${result.extraction.clarificationQuestions.join("; ")}\nReasoning: ${result.classification.reasoning}`
          : result.classification.reasoning,
        isDuplicate,
        duplicateOfId: isDuplicate ? similarDocs[0]?.id : undefined,
        processedAt: new Date(),
      });

      await storage.createAuditLog({
        userId: req.session.userId,
        action: "process_document",
        entityType: "document",
        entityId: doc.id,
        newValues: {
          documentType: result.classification.documentType,
          confidence: result.overallConfidence,
          action: result.recommendedAction,
        },
      });

      if (result.recommendedAction === "auto_create" && result.overallConfidence >= 85) {
        const draftResult = await createDraftFromDocument(updatedDoc, result);
        if (draftResult) {
          await storage.createAuditLog({
            userId: req.session.userId,
            action: "auto_create_draft",
            entityType: draftResult.entityType,
            entityId: draftResult.entityId,
            newValues: { fromDocument: doc.id },
          });
        }
      }

      res.json({
        document: updatedDoc,
        processingResult: result,
        similarDocuments: similarDocs.slice(0, 3),
      });
    } catch (error: any) {
      console.error("Processing error:", error);
      await storage.updateDocument(parseInt(req.params.id), { status: "exception" });
      res.status(500).json({ message: error.message || "Processing failed" });
    }
  });

  app.post("/api/documents/:id/link", isAuthenticated, requireAnyPermission("create_bills", "create_invoices", "config"), async (req: Request, res: Response) => {
    const doc = await storage.getDocumentById(parseInt(req.params.id));
    if (!doc) {
      return res.status(404).json({ message: "Document not found" });
    }
    
    // Check document ACL
    const docAccessRoles = doc.accessRoles || [];
    if (docAccessRoles.length > 0 && !checkDocumentAccess(docAccessRoles, req.session.roleName || null)) {
      return res.status(403).json({ message: "Access denied: insufficient document permissions" });
    }
    
    const { entityType, entityId } = req.body;
    const updatedDoc = await storage.updateDocument(parseInt(req.params.id), {
      linkedEntityType: entityType,
      linkedEntityId: entityId,
      status: "linked",
    });
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "link_document",
      entityType: "document",
      entityId: updatedDoc.id,
      newValues: { linkedTo: `${entityType}:${entityId}` },
    });
    res.json(updatedDoc);
  });

  // OCR endpoint - extract text from image documents
  app.post("/api/documents/:id/ocr", isAuthenticated, requireAnyPermission("create_bills", "create_invoices", "config"), async (req: Request, res: Response) => {
    try {
      const doc = await storage.getDocumentById(parseInt(req.params.id));
      if (!doc) {
        return res.status(404).json({ message: "Document not found" });
      }

      // Check document ACL
      const docAccessRoles = doc.accessRoles || [];
      if (docAccessRoles.length > 0 && !checkDocumentAccess(docAccessRoles, req.session.roleName || null)) {
        return res.status(403).json({ message: "Access denied: insufficient document permissions" });
      }

      if (!doc.filePath || !fs.existsSync(doc.filePath)) {
        return res.status(400).json({ message: "Document file not found" });
      }

      const { isImageFile, performOCR } = await import("./document-processor");
      
      if (!isImageFile(doc.fileName)) {
        return res.status(400).json({ message: "OCR is only available for image files (JPG, PNG, etc.)" });
      }

      const fileBuffer = fs.readFileSync(doc.filePath);
      const ocrResult = await performOCR(doc.fileName, doc.filePath, fileBuffer);

      // Update document with extracted text
      const currentExtractedData = (doc.extractedData || {}) as any;
      const updatedExtractedData = {
        ...currentExtractedData,
        rawText: ocrResult.extractedText,
        ocrConfidence: ocrResult.confidence,
        ocrLanguage: ocrResult.language,
      };

      await storage.updateDocument(doc.id, {
        extractedData: updatedExtractedData,
      });

      await storage.createAuditLog({
        userId: req.session.userId,
        action: "ocr_document",
        entityType: "document",
        entityId: doc.id,
        newValues: { 
          ocrConfidence: ocrResult.confidence,
          textLength: ocrResult.extractedText.length 
        },
      });

      res.json({
        success: true,
        ocrResult,
        message: `Extracted ${ocrResult.extractedText.length} characters with ${ocrResult.confidence}% confidence`,
      });
    } catch (error: any) {
      console.error("OCR error:", error);
      res.status(500).json({ message: error.message || "OCR processing failed" });
    }
  });

  // Handwriting-optimized OCR endpoint
  app.post("/api/documents/:id/ocr-handwriting", isAuthenticated, requireAnyPermission("create_bills", "create_invoices", "config"), async (req: Request, res: Response) => {
    try {
      const doc = await storage.getDocumentById(parseInt(req.params.id));
      if (!doc) {
        return res.status(404).json({ message: "Document not found" });
      }

      const docAccessRoles = doc.accessRoles || [];
      if (docAccessRoles.length > 0 && !checkDocumentAccess(docAccessRoles, req.session.roleName || null)) {
        return res.status(403).json({ message: "Access denied: insufficient document permissions" });
      }

      if (!doc.filePath || !fs.existsSync(doc.filePath)) {
        return res.status(400).json({ message: "Document file not found" });
      }

      const { performHandwritingOCR, isImageFile } = await import("./document-processor");
      
      if (!isImageFile(doc.fileName)) {
        return res.status(400).json({ message: "Handwriting OCR is only available for image files" });
      }

      const fileBuffer = fs.readFileSync(doc.filePath);
      const ocrResult = await performHandwritingOCR(doc.fileName, doc.filePath, fileBuffer);

      const currentExtractedData = (doc.extractedData || {}) as any;
      const updatedExtractedData = {
        ...currentExtractedData,
        rawText: ocrResult.extractedText,
        ocrConfidence: ocrResult.confidence,
        ocrLanguage: ocrResult.language,
        isHandwritten: ocrResult.isHandwritten,
        ocrMode: "handwriting",
      };

      await storage.updateDocument(doc.id, {
        extractedData: updatedExtractedData,
      });

      await storage.createAuditLog({
        userId: req.session.userId,
        action: "ocr_handwriting",
        entityType: "document",
        entityId: doc.id,
        newValue: { textLength: ocrResult.extractedText.length, isHandwritten: ocrResult.isHandwritten },
      });

      res.json({
        success: true,
        ocrResult,
        message: `Extracted ${ocrResult.extractedText.length} characters (handwriting mode) with ${ocrResult.confidence}% confidence`,
      });
    } catch (error: any) {
      console.error("Handwriting OCR error:", error);
      res.status(500).json({ message: error.message || "Handwriting OCR processing failed" });
    }
  });

  // PDF OCR endpoint
  app.post("/api/documents/:id/ocr-pdf", isAuthenticated, requireAnyPermission("create_bills", "create_invoices", "config"), async (req: Request, res: Response) => {
    try {
      const doc = await storage.getDocumentById(parseInt(req.params.id));
      if (!doc) {
        return res.status(404).json({ message: "Document not found" });
      }

      const docAccessRoles = doc.accessRoles || [];
      if (docAccessRoles.length > 0 && !checkDocumentAccess(docAccessRoles, req.session.roleName || null)) {
        return res.status(403).json({ message: "Access denied: insufficient document permissions" });
      }

      if (!doc.filePath || !fs.existsSync(doc.filePath)) {
        return res.status(400).json({ message: "Document file not found" });
      }

      if (doc.fileType !== "application/pdf") {
        return res.status(400).json({ message: "PDF OCR is only available for PDF files" });
      }

      const { performPdfOCR } = await import("./document-processor");
      const ocrResult = await performPdfOCR(doc.filePath);

      const currentExtractedData = (doc.extractedData || {}) as any;
      const updatedExtractedData = {
        ...currentExtractedData,
        rawText: ocrResult.extractedText,
        ocrConfidence: ocrResult.confidence,
        ocrLanguage: ocrResult.language,
        pageCount: ocrResult.pageCount,
        pageTexts: ocrResult.pageTexts,
        ocrMode: "pdf",
      };

      await storage.updateDocument(doc.id, {
        extractedData: updatedExtractedData,
      });

      await storage.createAuditLog({
        userId: req.session.userId,
        action: "ocr_pdf",
        entityType: "document",
        entityId: doc.id,
        newValue: { textLength: ocrResult.extractedText.length, pageCount: ocrResult.pageCount },
      });

      res.json({
        success: true,
        ocrResult,
        message: `Extracted ${ocrResult.extractedText.length} characters from ${ocrResult.pageCount} pages with ${ocrResult.confidence}% confidence`,
      });
    } catch (error: any) {
      console.error("PDF OCR error:", error);
      res.status(500).json({ message: error.message || "PDF OCR processing failed" });
    }
  });

  // Parse spreadsheet for bulk import preview
  app.post("/api/documents/:id/parse-spreadsheet", isAuthenticated, requireAnyPermission("create_bills", "create_invoices", "config"), async (req: Request, res: Response) => {
    try {
      const doc = await storage.getDocumentById(parseInt(req.params.id));
      if (!doc) {
        return res.status(404).json({ message: "Document not found" });
      }

      const docAccessRoles = doc.accessRoles || [];
      if (docAccessRoles.length > 0 && !checkDocumentAccess(docAccessRoles, req.session.roleName || null)) {
        return res.status(403).json({ message: "Access denied: insufficient document permissions" });
      }

      if (!doc.filePath || !fs.existsSync(doc.filePath)) {
        return res.status(400).json({ message: "Document file not found" });
      }

      const { parseSpreadsheet, isSpreadsheetFile } = await import("./document-processor");
      
      if (!isSpreadsheetFile(doc.fileName)) {
        return res.status(400).json({ message: "Spreadsheet parsing is only available for Excel (.xlsx, .xls) and CSV files" });
      }

      const parseResult = await parseSpreadsheet(doc.fileName, doc.filePath);

      await storage.createAuditLog({
        userId: req.session.userId,
        action: "parse_spreadsheet",
        entityType: "document",
        entityId: doc.id,
        newValue: { totalRows: parseResult.totalRows, validRows: parseResult.validRows },
      });

      res.json({
        success: true,
        parseResult,
        message: `Parsed ${parseResult.totalRows} rows (${parseResult.validRows} valid for import)`,
      });
    } catch (error: any) {
      console.error("Spreadsheet parse error:", error);
      res.status(500).json({ message: error.message || "Spreadsheet parsing failed" });
    }
  });

  // Bulk import from spreadsheet
  app.post("/api/documents/:id/bulk-import", isAuthenticated, requireAnyPermission("create_bills", "create_invoices"), async (req: Request, res: Response) => {
    try {
      const doc = await storage.getDocumentById(parseInt(req.params.id));
      if (!doc) {
        return res.status(404).json({ message: "Document not found" });
      }

      const docAccessRoles = doc.accessRoles || [];
      if (docAccessRoles.length > 0 && !checkDocumentAccess(docAccessRoles, req.session.roleName || null)) {
        return res.status(403).json({ message: "Access denied: insufficient document permissions" });
      }

      if (!doc.filePath || !fs.existsSync(doc.filePath)) {
        return res.status(400).json({ message: "Document file not found" });
      }

      const { columnMapping, targetType } = req.body;
      if (!columnMapping || !targetType) {
        return res.status(400).json({ message: "Column mapping and target type are required" });
      }

      if (!["vendor_bill", "invoice"].includes(targetType)) {
        return res.status(400).json({ message: "Target type must be 'vendor_bill' or 'invoice'" });
      }

      const { parseSpreadsheet, bulkImportFromSpreadsheet, isSpreadsheetFile } = await import("./document-processor");
      
      if (!isSpreadsheetFile(doc.fileName)) {
        return res.status(400).json({ message: "Bulk import is only available for Excel and CSV files" });
      }

      const parseResult = await parseSpreadsheet(doc.fileName, doc.filePath);
      const importResult = await bulkImportFromSpreadsheet(
        parseResult,
        columnMapping,
        targetType,
        req.session.userId!
      );

      await storage.updateDocument(doc.id, {
        status: importResult.success ? "reviewed" : "exception",
        extractedData: {
          ...((doc.extractedData || {}) as any),
          bulkImportResult: {
            importedAt: new Date().toISOString(),
            totalRows: importResult.totalRows,
            imported: importResult.imported,
            failed: importResult.failed,
            targetType,
          },
        },
      });

      await storage.createAuditLog({
        userId: req.session.userId,
        action: "bulk_import",
        entityType: "document",
        entityId: doc.id,
        newValue: {
          targetType,
          totalRows: importResult.totalRows,
          imported: importResult.imported,
          failed: importResult.failed,
          createdRecords: importResult.createdRecords,
        },
      });

      res.json({
        success: importResult.success,
        result: importResult,
        message: `Imported ${importResult.imported}/${importResult.totalRows} records${importResult.failed > 0 ? ` (${importResult.failed} failed)` : ""}`,
      });
    } catch (error: any) {
      console.error("Bulk import error:", error);
      res.status(500).json({ message: error.message || "Bulk import failed" });
    }
  });

  // Batch process all pending documents
  app.post("/api/documents/batch-process", isAuthenticated, requirePermission("config"), async (req: Request, res: Response) => {
    try {
      const docs = await storage.getDocuments();
      const pendingDocs = docs.filter(d => d.status === "pending");
      
      if (pendingDocs.length === 0) {
        return res.json({ success: true, processed: 0, message: "No pending documents to process" });
      }

      const { processDocument, isImageFile, isSpreadsheetFile } = await import("./document-processor");
      const results: { id: number; fileName: string; success: boolean; error?: string }[] = [];

      for (const doc of pendingDocs) {
        try {
          let fileContent = "";
          let fileBuffer: Buffer | undefined;

          if (doc.filePath && fs.existsSync(doc.filePath)) {
            fileBuffer = fs.readFileSync(doc.filePath);
            
            if (doc.fileType === "text/csv" || doc.fileType?.includes("text")) {
              fileContent = fileBuffer.toString("utf-8");
            } else if (doc.fileType?.startsWith("image/")) {
              fileContent = `[Image file: ${doc.fileName}]`;
            } else if (doc.fileType === "application/pdf") {
              fileContent = `[PDF file: ${doc.fileName}]`;
            } else {
              fileContent = `[Binary file: ${doc.fileName}]`;
            }
          } else {
            fileContent = `[File not accessible: ${doc.fileName}]`;
          }

          const result = await processDocument(doc.fileName, fileContent, fileBuffer, doc.filePath || undefined);
          
          await storage.updateDocument(doc.id, {
            documentType: result.classification.documentType,
            status: result.recommendedAction === "exception" ? "exception" : "classified",
            extractedData: result.extraction.data,
            classificationConfidence: result.classification.confidence,
            extractionConfidence: result.extraction.confidence,
            confidenceScore: result.overallConfidence,
          });

          results.push({ id: doc.id, fileName: doc.fileName, success: true });
        } catch (error: any) {
          results.push({ id: doc.id, fileName: doc.fileName, success: false, error: error.message });
        }
      }

      const successCount = results.filter(r => r.success).length;
      
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "batch_process_documents",
        entityType: "document",
        newValue: {
          totalProcessed: pendingDocs.length,
          successCount,
          failedCount: pendingDocs.length - successCount,
        },
      });

      res.json({
        success: true,
        processed: pendingDocs.length,
        successful: successCount,
        failed: pendingDocs.length - successCount,
        results,
        message: `Processed ${successCount}/${pendingDocs.length} documents successfully`,
      });
    } catch (error: any) {
      console.error("Batch process error:", error);
      res.status(500).json({ message: error.message || "Batch processing failed" });
    }
  });

  app.post("/api/documents/:id/review", isAuthenticated, requirePermission("review"), async (req: Request, res: Response) => {
    const doc = await storage.getDocumentById(parseInt(req.params.id));
    if (!doc) {
      return res.status(404).json({ message: "Document not found" });
    }
    
    // Check document ACL
    const docAccessRoles = doc.accessRoles || [];
    if (docAccessRoles.length > 0 && !checkDocumentAccess(docAccessRoles, req.session.roleName || null)) {
      return res.status(403).json({ message: "Access denied: insufficient document permissions" });
    }
    
    const { approved, corrections } = req.body;
    const updatedDoc = await storage.updateDocument(parseInt(req.params.id), {
      status: approved ? "reviewed" : "exception",
      reviewedBy: req.session.userId,
      reviewedAt: new Date(),
      extractedData: corrections || undefined,
    });
    await storage.createAuditLog({
      userId: req.session.userId,
      action: approved ? "approve_document" : "reject_document",
      entityType: "document",
      entityId: updatedDoc.id,
    });
    res.json(updatedDoc);
  });

  app.delete("/api/documents/:id", isAuthenticated, requirePermission("config"), async (req: Request, res: Response) => {
    const doc = await storage.getDocumentById(parseInt(req.params.id));
    if (!doc) {
      return res.status(404).json({ message: "Document not found" });
    }
    
    // Check document ACL
    const docAccessRoles = doc.accessRoles || [];
    if (docAccessRoles.length > 0 && !checkDocumentAccess(docAccessRoles, req.session.roleName || null)) {
      return res.status(403).json({ message: "Access denied: insufficient document permissions" });
    }
    if (doc.filePath && fs.existsSync(doc.filePath)) {
      fs.unlinkSync(doc.filePath);
    }
    await storage.updateDocument(doc.id, { status: "deleted" as any });
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "delete_document",
      entityType: "document",
      entityId: doc.id,
    });
    res.json({ success: true });
  });

  app.get("/api/documents/:id/download", isAuthenticated, async (req: Request, res: Response) => {
    const doc = await storage.getDocumentById(parseInt(req.params.id));
    if (!doc || !doc.filePath || !fs.existsSync(doc.filePath)) {
      return res.status(404).json({ message: "File not found" });
    }
    
    // Document ACL enforcement for downloads
    const docAccessRoles = doc.accessRoles || [];
    if (docAccessRoles.length > 0 && !checkDocumentAccess(docAccessRoles, req.session.roleName || null)) {
      return res.status(403).json({ message: "Access denied to download this document" });
    }
    
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "download_document",
      entityType: "document",
      entityId: doc.id,
    });
    res.download(doc.filePath, doc.fileName);
  });

  // Finance Chat with AI
  app.get("/api/finance-chat", isAuthenticated, async (req: Request, res: Response) => {
    const userId = req.session.userId!;
    const messages = await storage.getFinanceChatMessages(userId);
    res.json(messages);
  });

  app.post("/api/finance-chat", isAuthenticated, async (req: Request, res: Response) => {
    const userId = req.session.userId!;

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
      const history = await storage.getFinanceChatMessages(userId!);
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
        userId: userId!,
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
    const userId = req.session.userId;
    const { actionType, actionData } = req.body;

    try {
      let result: unknown = null;
      let message = "Action executed successfully";

      switch (actionType) {
        // Invoice actions
        case "create_invoice": {
          const invoiceNumber = `INV-${Date.now().toString().slice(-6)}`;
          const amount = actionData.amount?.toString() || "0";
          result = await storage.createInvoice({
            customerId: actionData.customerId,
            invoiceNumber,
            invoiceDate: new Date(actionData.invoiceDate || new Date()),
            dueDate: new Date(actionData.dueDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)),
            status: "draft",
            subtotal: amount,
            totalAmount: amount,
            taxAmount: actionData.taxAmount?.toString() || "0",
            notes: actionData.description || actionData.notes,
            createdBy: userId,
          });
          message = `Invoice ${invoiceNumber} created successfully`;
          break;
        }
        case "update_invoice_status": {
          result = await storage.updateInvoice(actionData.invoiceId, { status: actionData.status });
          message = `Invoice status updated to ${actionData.status}`;
          break;
        }
        case "void_invoice": {
          result = await storage.updateInvoice(actionData.invoiceId, { status: "voided" });
          message = "Invoice voided successfully";
          break;
        }

        // Vendor bill actions
        case "create_bill": {
          const billNumber = `BILL-${Date.now().toString().slice(-6)}`;
          const billAmount = actionData.amount?.toString() || "0";
          result = await storage.createVendorBill({
            vendorId: actionData.vendorId,
            billNumber,
            billDate: new Date(actionData.billDate || new Date()),
            dueDate: new Date(actionData.dueDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)),
            status: "draft",
            subtotal: billAmount,
            totalAmount: billAmount,
            taxAmount: actionData.taxAmount?.toString() || "0",
            notes: actionData.description || actionData.notes,
            createdBy: userId,
          });
          message = `Bill ${billNumber} created successfully`;
          break;
        }
        case "approve_bill": {
          result = await storage.updateVendorBill(actionData.billId, { status: "approved" });
          message = "Bill approved successfully";
          break;
        }
        case "reject_bill": {
          result = await storage.updateVendorBill(actionData.billId, { status: "rejected" });
          message = "Bill rejected successfully";
          break;
        }

        // Payment actions
        case "record_payment": {
          const paymentNumber = `PAY-${Date.now().toString().slice(-6)}`;
          result = await storage.createPayment({
            paymentNumber,
            paymentDate: new Date(actionData.paymentDate || new Date()),
            paymentType: actionData.paymentType || "received",
            amount: actionData.amount?.toString() || "0",
            paymentMethod: actionData.paymentMethod || "bank_transfer",
            status: "completed",
            reference: actionData.reference || actionData.description,
            createdBy: userId,
          });
          message = `Payment ${paymentNumber} recorded successfully`;
          break;
        }
        case "void_payment": {
          result = await storage.updatePayment(actionData.paymentId, { status: "voided" });
          message = "Payment voided successfully";
          break;
        }

        // Journal actions
        case "create_journal": {
          const journalNumber = `JE-${Date.now().toString().slice(-6)}`;
          result = await storage.createJournal({
            journalNumber,
            journalDate: actionData.journalDate || new Date().toISOString().split("T")[0],
            description: actionData.description,
            status: "draft",
            createdBy: userId,
          });
          message = `Journal ${journalNumber} created successfully`;
          break;
        }
        case "post_journal": {
          result = await storage.updateJournal(actionData.journalId, { status: "posted" });
          message = "Journal posted successfully";
          break;
        }
        case "reverse_journal": {
          result = await storage.updateJournal(actionData.journalId, { status: "reversed" });
          message = "Journal reversed successfully";
          break;
        }

        // Approval actions
        case "approve_request": {
          result = await storage.updateApprovalRequest(actionData.requestId, {
            status: "approved",
            approverId: userId,
            approvedAt: new Date(),
            comments: actionData.comments,
          });
          message = "Request approved successfully";
          break;
        }
        case "reject_request": {
          result = await storage.updateApprovalRequest(actionData.requestId, {
            status: "rejected",
            approverId: userId,
            approvedAt: new Date(),
            comments: actionData.comments || actionData.reason,
          });
          message = "Request rejected successfully";
          break;
        }

        // Reconciliation actions
        case "get_reconciliation_status": {
          const transactions = await storage.getBankTransactions(actionData.statementId);
          const matched = transactions.filter(t => t.matchStatus === "matched").length;
          const unmatched = transactions.filter(t => t.matchStatus === "unmatched").length;
          const exceptions = transactions.filter(t => t.matchStatus === "exception").length;
          result = { matched, unmatched, exceptions, total: transactions.length };
          message = `Reconciliation: ${matched} matched, ${unmatched} unmatched, ${exceptions} exceptions`;
          break;
        }
        case "approve_match": {
          result = await storage.updateBankTransaction(actionData.transactionId, {
            matchStatus: "matched",
            matchedPaymentId: actionData.paymentId,
          });
          message = "Match approved successfully";
          break;
        }
        case "mark_exception": {
          result = await storage.updateBankTransaction(actionData.transactionId, {
            matchStatus: "exception",
          });
          message = "Transaction marked as exception";
          break;
        }

        // Period close actions
        case "get_close_status": {
          const cycles = await storage.getCloseCycles();
          const current = cycles.find(c => c.status === "in_progress") || cycles[0];
          if (current) {
            const tasks = await storage.getCloseTasks(current.id);
            const completed = tasks.filter(t => t.status === "completed").length;
            const blocked = tasks.filter(t => t.status === "blocked").length;
            result = { cycle: current, completed, blocked, total: tasks.length };
            message = `Close cycle: ${completed}/${tasks.length} tasks completed, ${blocked} blocked`;
          } else {
            result = null;
            message = "No active close cycle found";
          }
          break;
        }
        case "update_task_status": {
          result = await storage.updateCloseTask(actionData.taskId, {
            status: actionData.status,
            completedBy: actionData.status === "completed" ? userId : undefined,
            completedAt: actionData.status === "completed" ? new Date() : undefined,
          });
          message = `Task status updated to ${actionData.status}`;
          break;
        }
        case "add_task_evidence": {
          result = await storage.createCloseEvidence({
            taskId: actionData.taskId,
            description: actionData.description,
            documentId: actionData.documentId,
            uploadedBy: userId,
          });
          message = "Evidence added to task";
          break;
        }

        // Statement actions
        case "generate_statement": {
          const statement = await storage.createFinancialStatement({
            name: actionData.name || `${actionData.type} Statement`,
            type: actionData.type,
            periodId: actionData.periodId,
            createdBy: userId,
          });
          result = statement;
          message = `${actionData.type} statement generated`;
          break;
        }

        // Budget actions
        case "get_budget_variance": {
          const budgets = await storage.getBudgets();
          result = budgets.map(b => ({
            name: b.name,
            budgeted: b.budgetAmount,
            actual: b.actualAmount || "0",
            variance: (parseFloat(b.budgetAmount) - parseFloat(b.actualAmount || "0")).toFixed(2),
          }));
          message = `Budget variance report for ${budgets.length} budgets`;
          break;
        }
        case "update_budget": {
          result = await storage.updateBudget(actionData.budgetId, {
            budgetAmount: actionData.amount?.toString(),
            notes: actionData.notes,
          });
          message = "Budget updated successfully";
          break;
        }

        // Additional invoice actions
        case "send_invoice": {
          result = await storage.updateInvoice(actionData.invoiceId, {
            status: "sent",
            sentAt: new Date(),
          });
          message = "Invoice sent successfully";
          break;
        }

        // Additional payment actions
        case "allocate_payment": {
          if (actionData.invoiceId) {
            result = await storage.createPaymentAllocation({
              paymentId: actionData.paymentId,
              invoiceId: actionData.invoiceId,
              amount: actionData.amount?.toString() || "0",
            });
          } else if (actionData.billId) {
            result = await storage.createPaymentAllocation({
              paymentId: actionData.paymentId,
              vendorBillId: actionData.billId,
              amount: actionData.amount?.toString() || "0",
            });
          }
          message = "Payment allocated successfully";
          break;
        }

        // Additional approval actions
        case "delegate_request": {
          result = await storage.updateApprovalRequest(actionData.requestId, {
            approverId: actionData.delegateToUserId,
            comments: `Delegated by ${userId}: ${actionData.reason || ""}`,
          });
          message = "Request delegated successfully";
          break;
        }

        // Additional reconciliation actions
        case "create_payment_from_transaction": {
          const paymentNum = `PAY-${Date.now().toString().slice(-6)}`;
          const newPayment = await storage.createPayment({
            paymentNumber: paymentNum,
            paymentDate: new Date(actionData.transactionDate || new Date()),
            paymentType: actionData.amount > 0 ? "received" : "sent",
            amount: Math.abs(actionData.amount || 0).toString(),
            paymentMethod: "bank_transfer",
            status: "completed",
            reference: actionData.reference,
            createdBy: userId,
          });
          result = newPayment;
          if (newPayment && actionData.transactionId) {
            await storage.updateBankTransaction(actionData.transactionId, {
              matchStatus: "matched",
              matchedPaymentId: newPayment.id,
            });
          }
          message = `Payment ${paymentNum} created from bank transaction`;
          break;
        }

        // Statement version actions
        case "create_statement_version": {
          result = await storage.createStatementVersion({
            statementId: actionData.statementId,
            versionNumber: actionData.versionNumber || 1,
            status: "draft",
            data: actionData.data || {},
            createdBy: userId,
          });
          message = "Statement version created";
          break;
        }
        case "publish_statement": {
          result = await storage.updateStatementVersion(actionData.versionId, {
            status: "published",
            publishedAt: new Date(),
            publishedBy: userId,
          });
          message = "Statement published successfully";
          break;
        }

        default:
          return res.status(400).json({ 
            success: false, 
            actionType, 
            message: `Unknown action type '${actionType}'. Please use a supported action type.` 
          });
      }

      await storage.createAuditLog({
        userId,
        action: `execute_${actionType}`,
        entityType: actionType.split("_")[1] || "unknown",
        newValues: actionData,
      });

      res.json({ success: true, actionType, message, result });
    } catch (error) {
      console.error("Action execution error:", error);
      res.status(500).json({ success: false, actionType, message: "Action execution failed", error: String(error) });
    }
  });

  // ============================================
  // Configuration APIs
  // ============================================

  // Cost Centers
  app.get("/api/cost-centers", isAuthenticated, async (req: Request, res: Response) => {
    const centers = await storage.getCostCenters();
    res.json(centers);
  });

  app.post("/api/cost-centers", isAuthenticated, async (req: Request, res: Response) => {
    const center = await storage.createCostCenter(req.body);
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "create_cost_center",
      entityType: "cost_center",
      entityId: center.id,
      newValues: req.body,
    });
    res.json(center);
  });

  app.patch("/api/cost-centers/:id", isAuthenticated, async (req: Request, res: Response) => {
    const center = await storage.updateCostCenter(parseInt(req.params.id), req.body);
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "update_cost_center",
      entityType: "cost_center",
      entityId: center.id,
      newValues: req.body,
    });
    res.json(center);
  });

  // Tax Codes
  app.get("/api/tax-codes", isAuthenticated, async (req: Request, res: Response) => {
    const codes = await storage.getTaxCodes();
    res.json(codes);
  });

  app.post("/api/tax-codes", isAuthenticated, async (req: Request, res: Response) => {
    const code = await storage.createTaxCode(req.body);
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "create_tax_code",
      entityType: "tax_code",
      entityId: code.id,
      newValues: req.body,
    });
    res.json(code);
  });

  app.patch("/api/tax-codes/:id", isAuthenticated, async (req: Request, res: Response) => {
    const code = await storage.updateTaxCode(parseInt(req.params.id), req.body);
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "update_tax_code",
      entityType: "tax_code",
      entityId: code.id,
      newValues: req.body,
    });
    res.json(code);
  });

  // Approval Rules
  app.get("/api/approval-rules", isAuthenticated, async (req: Request, res: Response) => {
    const rules = await storage.getApprovalRules();
    res.json(rules);
  });

  app.post("/api/approval-rules", isAuthenticated, async (req: Request, res: Response) => {
    const rule = await storage.createApprovalRule(req.body);
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "create_approval_rule",
      entityType: "approval_rule",
      entityId: rule.id,
      newValues: req.body,
    });
    res.json(rule);
  });

  app.patch("/api/approval-rules/:id", isAuthenticated, async (req: Request, res: Response) => {
    const rule = await storage.updateApprovalRule(parseInt(req.params.id), req.body);
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "update_approval_rule",
      entityType: "approval_rule",
      entityId: rule.id,
      newValues: req.body,
    });
    res.json(rule);
  });

  // Fiscal Periods
  app.get("/api/fiscal-periods", isAuthenticated, async (req: Request, res: Response) => {
    const periods = await storage.getFiscalPeriods();
    res.json(periods);
  });

  app.post("/api/fiscal-periods", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const { startDate, endDate, ...rest } = req.body;
      const periodData = {
        ...rest,
        startDate: startDate ? new Date(startDate) : undefined,
        endDate: endDate ? new Date(endDate) : undefined,
      };
      const period = await storage.createFiscalPeriod(periodData);
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "create_fiscal_period",
        entityType: "fiscal_period",
        entityId: period.id,
        newValues: req.body,
      });
      res.json(period);
    } catch (error: any) {
      console.error("Error creating fiscal period:", error);
      res.status(400).json({ message: error.message || "Failed to create fiscal period" });
    }
  });

  app.patch("/api/fiscal-periods/:id", isAuthenticated, async (req: Request, res: Response) => {
    const period = await storage.updateFiscalPeriod(parseInt(req.params.id), req.body);
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "update_fiscal_period",
      entityType: "fiscal_period",
      entityId: period.id,
      newValues: req.body,
    });
    res.json(period);
  });

  app.post("/api/fiscal-periods/:id/soft-close", isAuthenticated, async (req: Request, res: Response) => {
    const period = await storage.updateFiscalPeriod(parseInt(req.params.id), {
      status: "soft_close",
      softCloseAt: new Date(),
      softCloseBy: req.session.userId,
    });
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "soft_close_period",
      entityType: "fiscal_period",
      entityId: period.id,
    });
    res.json(period);
  });

  app.post("/api/fiscal-periods/:id/hard-close", isAuthenticated, async (req: Request, res: Response) => {
    const period = await storage.updateFiscalPeriod(parseInt(req.params.id), {
      status: "hard_close",
      hardCloseAt: new Date(),
      hardCloseBy: req.session.userId,
    });
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "hard_close_period",
      entityType: "fiscal_period",
      entityId: period.id,
    });
    res.json(period);
  });

  app.post("/api/fiscal-periods/:id/reopen", isAuthenticated, async (req: Request, res: Response) => {
    const period = await storage.updateFiscalPeriod(parseInt(req.params.id), {
      status: "open",
      softCloseAt: null,
      softCloseBy: null,
      hardCloseAt: null,
      hardCloseBy: null,
    });
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "reopen_period",
      entityType: "fiscal_period",
      entityId: period.id,
    });
    res.json(period);
  });

  // Invoice Templates
  app.get("/api/invoice-templates", isAuthenticated, async (req: Request, res: Response) => {
    const templates = await storage.getInvoiceTemplates();
    res.json(templates);
  });

  app.get("/api/invoice-templates/:id", isAuthenticated, async (req: Request, res: Response) => {
    const template = await storage.getInvoiceTemplateById(parseInt(req.params.id));
    if (!template) {
      return res.status(404).json({ message: "Template not found" });
    }
    res.json(template);
  });

  app.post("/api/invoice-templates", isAuthenticated, async (req: Request, res: Response) => {
    const template = await storage.createInvoiceTemplate(req.body);
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "create_invoice_template",
      entityType: "invoice_template",
      entityId: template.id,
      newValues: req.body,
    });
    res.json(template);
  });

  app.patch("/api/invoice-templates/:id", isAuthenticated, async (req: Request, res: Response) => {
    const template = await storage.updateInvoiceTemplate(parseInt(req.params.id), req.body);
    await storage.createAuditLog({
      userId: req.session.userId,
      action: "update_invoice_template",
      entityType: "invoice_template",
      entityId: template.id,
      newValues: req.body,
    });
    res.json(template);
  });

  // ============================================
  // Notifications
  // ============================================
  app.get("/api/notifications", isAuthenticated, async (req: Request, res: Response) => {
    const userId = req.session.userId!;
    const notifications = await storage.getNotifications(userId);
    res.json(notifications);
  });

  app.get("/api/notifications/unread", isAuthenticated, async (req: Request, res: Response) => {
    const userId = req.session.userId!;
    const notifications = await storage.getUnreadNotifications(userId);
    res.json(notifications);
  });

  app.get("/api/notifications/count", isAuthenticated, async (req: Request, res: Response) => {
    const userId = req.session.userId!;
    const count = await storage.getUnreadCount(userId);
    res.json({ count });
  });

  app.patch("/api/notifications/:id/read", isAuthenticated, async (req: Request, res: Response) => {
    const userId = req.session.userId!;
    const notificationId = parseInt(req.params.id);
    
    const notification = await storage.getNotificationById(notificationId);
    if (!notification) {
      return res.status(404).json({ message: "Notification not found" });
    }
    if (notification.userId !== userId) {
      return res.status(403).json({ message: "Access denied" });
    }
    
    const updated = await storage.markNotificationRead(notificationId);
    res.json(updated);
  });

  app.post("/api/notifications/mark-all-read", isAuthenticated, async (req: Request, res: Response) => {
    const userId = req.session.userId!;
    await storage.markAllNotificationsRead(userId);
    res.json({ success: true });
  });

  app.patch("/api/notifications/:id/dismiss", isAuthenticated, async (req: Request, res: Response) => {
    const userId = req.session.userId!;
    const notificationId = parseInt(req.params.id);
    
    const notification = await storage.getNotificationById(notificationId);
    if (!notification) {
      return res.status(404).json({ message: "Notification not found" });
    }
    if (notification.userId !== userId) {
      return res.status(403).json({ message: "Access denied" });
    }
    
    const updated = await storage.dismissNotification(notificationId);
    res.json(updated);
  });

  // ============================================
  // Scheduled Jobs (admin only)
  // ============================================
  app.get("/api/scheduled-jobs", isAuthenticated, requirePermission("config"), async (req: Request, res: Response) => {
    const jobs = await storage.getScheduledJobs();
    res.json(jobs);
  });

  app.post("/api/scheduled-jobs/:name/run", isAuthenticated, requirePermission("config"), async (req: Request, res: Response) => {
    const { runJobManually } = await import("./scheduler");
    const result = await runJobManually(req.params.name);
    if (result.success) {
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "run_scheduled_job",
        entityType: "scheduled_job",
        entityId: null,
        newValues: { jobName: req.params.name },
      });
    }
    res.json(result);
  });

  app.patch("/api/scheduled-jobs/:name", isAuthenticated, requirePermission("config"), async (req: Request, res: Response) => {
    const { isEnabled } = req.body;
    const job = await storage.updateScheduledJob(req.params.name, { isEnabled });
    await storage.createAuditLog({
      userId: req.session.userId,
      action: isEnabled ? "enable_scheduled_job" : "disable_scheduled_job",
      entityType: "scheduled_job",
      entityId: null,
      newValues: { jobName: req.params.name, isEnabled },
    });
    res.json(job);
  });

  app.get("/api/scheduled-jobs/definitions", isAuthenticated, requirePermission("config"), async (req: Request, res: Response) => {
    const { getJobDefinitions } = await import("./scheduler");
    const definitions = getJobDefinitions();
    res.json(definitions);
  });

  // ============================================
  // GST Reconciliation Routes
  // ============================================
  
  app.get("/api/gst/returns", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const gstin = req.query.gstin as string | undefined;
      const returns = await storage.getGstReturns(gstin);
      res.json(returns);
    } catch (error) {
      console.error("Get GST returns error:", error);
      res.status(500).json({ message: "Failed to get GST returns" });
    }
  });

  app.get("/api/gst/returns/:id", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const ret = await storage.getGstReturnById(parseInt(req.params.id));
      if (!ret) {
        return res.status(404).json({ message: "GST return not found" });
      }
      res.json(ret);
    } catch (error) {
      console.error("Get GST return error:", error);
      res.status(500).json({ message: "Failed to get GST return" });
    }
  });

  app.post("/api/gst/returns/upload", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const { gstin, returnType, returnPeriod, fileData, fileName } = req.body;
      
      if (!gstin || !returnType || !returnPeriod || !fileData) {
        return res.status(400).json({ message: "Missing required fields" });
      }
      
      const { parseGstr2bJson } = await import("./gst-reconciliation");
      
      let jsonData: any;
      try {
        const buffer = Buffer.from(fileData, "base64");
        jsonData = JSON.parse(buffer.toString("utf-8"));
      } catch (e) {
        return res.status(400).json({ message: "Invalid JSON file format" });
      }
      
      const { invoices, totals } = parseGstr2bJson(jsonData);
      
      const gstReturn = await storage.createGstReturn({
        gstin,
        returnType,
        returnPeriod,
        fileName,
        uploadedBy: req.session.userId,
        sourceType: "upload",
        totalInvoices: totals.invoiceCount,
        totalTaxableValue: totals.taxableValue.toFixed(2),
        totalIgst: totals.igst.toFixed(2),
        totalCgst: totals.cgst.toFixed(2),
        totalSgst: totals.sgst.toFixed(2),
        totalCess: totals.cess.toFixed(2),
      });
      
      const invoiceRecords = invoices.map(inv => ({
        returnId: gstReturn.id,
        supplierGstin: inv.supplierGstin,
        supplierName: inv.supplierName,
        invoiceNumber: inv.invoiceNumber,
        invoiceDate: inv.invoiceDate,
        invoiceType: inv.invoiceType,
        placeOfSupply: inv.placeOfSupply,
        reverseCharge: inv.reverseCharge,
        taxableValue: inv.taxableValue,
        igstAmount: inv.igstAmount,
        cgstAmount: inv.cgstAmount,
        sgstAmount: inv.sgstAmount,
        cessAmount: inv.cessAmount,
        gstRate: inv.gstRate,
        itcAvailable: inv.itcAvailable,
        itcReason: inv.itcReason,
      }));
      
      await storage.createGstReturnInvoices(invoiceRecords);
      
      await storage.createGstAuditLog({
        gstin,
        action: "upload",
        entityType: "return",
        entityId: gstReturn.id,
        details: { returnType, returnPeriod, invoiceCount: totals.invoiceCount },
        performedBy: req.session.userId,
      });
      
      res.json({ 
        return: gstReturn, 
        invoiceCount: invoices.length,
        totals 
      });
    } catch (error) {
      console.error("Upload GSTR error:", error);
      res.status(500).json({ message: "Failed to upload GST return" });
    }
  });

  app.get("/api/gst/returns/:id/invoices", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const invoices = await storage.getGstReturnInvoices(parseInt(req.params.id));
      res.json(invoices);
    } catch (error) {
      console.error("Get GSTR invoices error:", error);
      res.status(500).json({ message: "Failed to get invoices" });
    }
  });

  app.get("/api/gst/reconciliations", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const gstin = req.query.gstin as string | undefined;
      const reconciliations = await storage.getGstReconciliations(gstin);
      res.json(reconciliations);
    } catch (error) {
      console.error("Get reconciliations error:", error);
      res.status(500).json({ message: "Failed to get reconciliations" });
    }
  });

  app.get("/api/gst/reconciliations/:id", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const rec = await storage.getGstReconciliationById(parseInt(req.params.id));
      if (!rec) {
        return res.status(404).json({ message: "Reconciliation not found" });
      }
      res.json(rec);
    } catch (error) {
      console.error("Get reconciliation error:", error);
      res.status(500).json({ message: "Failed to get reconciliation" });
    }
  });

  app.post("/api/gst/reconciliations", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const { gstin, returnPeriod, returnId } = req.body;
      
      if (!gstin || !returnPeriod) {
        return res.status(400).json({ message: "GSTIN and return period are required" });
      }
      
      const existing = await storage.getGstReconciliationByPeriod(gstin, returnPeriod);
      if (existing) {
        return res.status(400).json({ message: "Reconciliation already exists for this period" });
      }
      
      const reconciliation = await storage.createGstReconciliation({
        gstin,
        returnPeriod,
        returnId,
        status: "draft",
      });
      
      await storage.createGstAuditLog({
        gstin,
        action: "reconcile",
        entityType: "reconciliation",
        entityId: reconciliation.id,
        details: { returnPeriod },
        performedBy: req.session.userId,
      });
      
      res.json(reconciliation);
    } catch (error) {
      console.error("Create reconciliation error:", error);
      res.status(500).json({ message: "Failed to create reconciliation" });
    }
  });

  app.post("/api/gst/reconciliations/:id/run", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const reconciliationId = parseInt(req.params.id);
      const reconciliation = await storage.getGstReconciliationById(reconciliationId);
      
      if (!reconciliation) {
        return res.status(404).json({ message: "Reconciliation not found" });
      }
      
      if (!reconciliation.returnId) {
        return res.status(400).json({ message: "No GST return linked to this reconciliation" });
      }
      
      const gstrInvoices = await storage.getGstReturnInvoices(reconciliation.returnId);
      const vendorBills = await storage.getVendorBills();
      
      const periodBills = vendorBills.filter(bill => {
        if (!bill.billDate) return false;
        const billDate = new Date(bill.billDate);
        const month = (billDate.getMonth() + 1).toString().padStart(2, "0");
        const year = billDate.getFullYear().toString();
        const billPeriod = month + year;
        return billPeriod === reconciliation.returnPeriod;
      });
      
      let config = await storage.getDefaultGstMatchingConfig();
      if (!config) {
        config = {
          id: 0,
          gstin: null,
          configName: "default",
          invoiceNumberTolerance: "fuzzy",
          invoiceDateToleranceDays: 3,
          taxableValueTolerancePercent: "1",
          taxAmountTolerancePercent: "1",
          absoluteToleranceAmount: "1",
          autoMatchThreshold: 90,
          fuzzyMatchEnabled: true,
          isDefault: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      }
      
      const { runReconciliation, calculateTable4 } = await import("./gst-reconciliation");
      const { items, stats } = await runReconciliation(
        reconciliationId,
        gstrInvoices,
        periodBills,
        config
      );
      
      await storage.createGstReconciliationItems(items);
      
      const createdItems = await storage.getGstReconciliationItems(reconciliationId);
      const gstrInvoiceMap = new Map(gstrInvoices.map(inv => [inv.id, inv]));
      const table4Data = calculateTable4(createdItems, gstrInvoiceMap);
      
      const eligibleItc = parseFloat(table4Data.igst.eligible) + 
        parseFloat(table4Data.cgst.eligible) + 
        parseFloat(table4Data.sgst.eligible);
      const ineligibleItc = parseFloat(table4Data.igst.ineligible) + 
        parseFloat(table4Data.cgst.ineligible) + 
        parseFloat(table4Data.sgst.ineligible);
      
      await storage.updateGstReconciliation(reconciliationId, {
        status: "in_progress",
        totalGstrInvoices: gstrInvoices.length,
        totalPurchaseInvoices: periodBills.length,
        matchedCount: stats.matched,
        mismatchedCount: stats.mismatched,
        missingInGstrCount: stats.missingInGstr,
        missingInBooksCount: stats.missingInBooks,
        eligibleItc: eligibleItc.toFixed(2),
        ineligibleItc: ineligibleItc.toFixed(2),
        table4Data,
      });
      
      await storage.createGstAuditLog({
        gstin: reconciliation.gstin,
        action: "match",
        entityType: "reconciliation",
        entityId: reconciliationId,
        details: { stats, table4Data },
        performedBy: req.session.userId,
      });
      
      res.json({ 
        stats, 
        table4Data,
        itemCount: items.length 
      });
    } catch (error) {
      console.error("Run reconciliation error:", error);
      res.status(500).json({ message: "Failed to run reconciliation" });
    }
  });

  app.get("/api/gst/reconciliations/:id/items", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const items = await storage.getGstReconciliationItems(parseInt(req.params.id));
      res.json(items);
    } catch (error) {
      console.error("Get reconciliation items error:", error);
      res.status(500).json({ message: "Failed to get items" });
    }
  });

  app.patch("/api/gst/reconciliation-items/:id", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const itemId = parseInt(req.params.id);
      const { action, actionReason, itcClaimStatus, notes, matchStatus } = req.body;
      
      const item = await storage.updateGstReconciliationItem(itemId, {
        action,
        actionReason,
        actionBy: req.session.userId,
        actionAt: new Date(),
        itcClaimStatus,
        notes,
        matchStatus,
      });
      
      res.json(item);
    } catch (error) {
      console.error("Update reconciliation item error:", error);
      res.status(500).json({ message: "Failed to update item" });
    }
  });

  app.post("/api/gst/reconciliation-items/bulk-action", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const { itemIds, action, actionReason, itcClaimStatus } = req.body;
      
      if (!Array.isArray(itemIds) || itemIds.length === 0) {
        return res.status(400).json({ message: "Item IDs required" });
      }
      
      await storage.bulkUpdateGstReconciliationItems(itemIds, {
        action,
        actionReason,
        actionBy: req.session.userId,
        actionAt: new Date(),
        itcClaimStatus,
      });
      
      res.json({ updated: itemIds.length });
    } catch (error) {
      console.error("Bulk action error:", error);
      res.status(500).json({ message: "Failed to perform bulk action" });
    }
  });

  app.get("/api/gst/reconciliations/:id/table4", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const reconciliation = await storage.getGstReconciliationById(parseInt(req.params.id));
      if (!reconciliation) {
        return res.status(404).json({ message: "Reconciliation not found" });
      }
      
      if (reconciliation.table4Data) {
        return res.json(reconciliation.table4Data);
      }
      
      const items = await storage.getGstReconciliationItems(reconciliation.id);
      if (reconciliation.returnId) {
        const gstrInvoices = await storage.getGstReturnInvoices(reconciliation.returnId);
        const gstrInvoiceMap = new Map(gstrInvoices.map(inv => [inv.id, inv]));
        
        const { calculateTable4 } = await import("./gst-reconciliation");
        const table4Data = calculateTable4(items, gstrInvoiceMap);
        
        await storage.updateGstReconciliation(reconciliation.id, { table4Data });
        
        res.json(table4Data);
      } else {
        res.json({
          igst: { eligible: "0", ineligible: "0", reversed: "0" },
          cgst: { eligible: "0", ineligible: "0", reversed: "0" },
          sgst: { eligible: "0", ineligible: "0", reversed: "0" },
          cess: { eligible: "0", ineligible: "0", reversed: "0" },
        });
      }
    } catch (error) {
      console.error("Get Table 4 error:", error);
      res.status(500).json({ message: "Failed to get Table 4 data" });
    }
  });

  app.post("/api/gst/reconciliations/:id/complete", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const reconciliationId = parseInt(req.params.id);
      const reconciliation = await storage.updateGstReconciliation(reconciliationId, {
        status: "completed",
        reconciledBy: req.session.userId,
        reconciledAt: new Date(),
      });
      
      await storage.createGstAuditLog({
        gstin: reconciliation.gstin,
        action: "reconcile",
        entityType: "reconciliation",
        entityId: reconciliationId,
        details: { status: "completed" },
        performedBy: req.session.userId,
      });
      
      res.json(reconciliation);
    } catch (error) {
      console.error("Complete reconciliation error:", error);
      res.status(500).json({ message: "Failed to complete reconciliation" });
    }
  });

  app.get("/api/gst/matching-config", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const gstin = req.query.gstin as string | undefined;
      const configs = await storage.getGstMatchingConfigs(gstin);
      res.json(configs);
    } catch (error) {
      console.error("Get matching config error:", error);
      res.status(500).json({ message: "Failed to get config" });
    }
  });

  app.post("/api/gst/matching-config", isAuthenticated, requirePermission("config"), async (req: Request, res: Response) => {
    try {
      const config = await storage.createGstMatchingConfig(req.body);
      res.json(config);
    } catch (error) {
      console.error("Create matching config error:", error);
      res.status(500).json({ message: "Failed to create config" });
    }
  });

  app.patch("/api/gst/matching-config/:id", isAuthenticated, requirePermission("config"), async (req: Request, res: Response) => {
    try {
      const config = await storage.updateGstMatchingConfig(parseInt(req.params.id), req.body);
      res.json(config);
    } catch (error) {
      console.error("Update matching config error:", error);
      res.status(500).json({ message: "Failed to update config" });
    }
  });

  app.get("/api/gst/portal-credentials", isAuthenticated, requirePermission("config"), async (req: Request, res: Response) => {
    try {
      const credentials = await storage.getAllGstPortalCredentials();
      res.json(credentials.map(c => ({ ...c, username: c.username ? "***" : null })));
    } catch (error) {
      console.error("Get portal credentials error:", error);
      res.status(500).json({ message: "Failed to get credentials" });
    }
  });

  app.post("/api/gst/portal-credentials", isAuthenticated, requirePermission("config"), async (req: Request, res: Response) => {
    try {
      const { gstin, username } = req.body;
      const cred = await storage.upsertGstPortalCredentials({ gstin, username });
      res.json({ ...cred, username: "***" });
    } catch (error) {
      console.error("Save portal credentials error:", error);
      res.status(500).json({ message: "Failed to save credentials" });
    }
  });

  app.get("/api/gst/audit-log", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const gstin = req.query.gstin as string | undefined;
      const limit = parseInt(req.query.limit as string) || 100;
      const logs = await storage.getGstAuditLogs(gstin, limit);
      res.json(logs);
    } catch (error) {
      console.error("Get GST audit log error:", error);
      res.status(500).json({ message: "Failed to get audit log" });
    }
  });

  // ============================================
  // MIS Dashboard & Reporting Routes
  // ============================================
  
  // Enhanced dashboard stats with real calculations
  app.get("/api/mis/dashboard", isAuthenticated, requirePermission("view_dashboard"), async (req: Request, res: Response) => {
    try {
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth() + 1;
      
      // Get current month metrics
      const currentMetrics = await storage.calculateMisMetrics(currentYear, currentMonth);
      
      // Get previous month metrics for comparison
      const prevMonth = currentMonth === 1 ? 12 : currentMonth - 1;
      const prevYear = currentMonth === 1 ? currentYear - 1 : currentYear;
      const prevMetrics = await storage.calculateMisMetrics(prevYear, prevMonth);
      
      // Get bank ledger accounts for cash position
      const bankAccounts = await storage.getBankLedgerAccounts();
      const totalCash = await storage.getTotalCashBalance();
      
      // Get monthly snapshots for trend (last 12 months)
      const snapshots = await storage.getMisMonthlySnapshots(undefined, 12);
      
      // Get external sync integrations for last synced info
      const integrations = await storage.getExternalSyncIntegrations();
      const connectedIntegrations = integrations.filter(i => i.status === "connected");
      
      // Calculate burn rate and runway
      const burnRate = currentMetrics.burnRate;
      const runwayMonths = burnRate > 0 ? totalCash / burnRate : null;
      
      // Calculate DSO/DPO changes
      const dsoChange = prevMetrics.dso > 0 ? ((currentMetrics.dso - prevMetrics.dso) / prevMetrics.dso) * 100 : 0;
      const dpoChange = prevMetrics.dpo > 0 ? ((currentMetrics.dpo - prevMetrics.dpo) / prevMetrics.dpo) * 100 : 0;
      
      // Revenue/expense changes
      const revenueChange = prevMetrics.revenue > 0 ? ((currentMetrics.revenue - prevMetrics.revenue) / prevMetrics.revenue) * 100 : 0;
      const expenseChange = prevMetrics.expenses > 0 ? ((currentMetrics.expenses - prevMetrics.expenses) / prevMetrics.expenses) * 100 : 0;
      const profitChange = prevMetrics.netProfit !== 0 ? ((currentMetrics.netProfit - prevMetrics.netProfit) / Math.abs(prevMetrics.netProfit)) * 100 : 0;
      
      res.json({
        // P&L Metrics
        revenue: currentMetrics.revenue,
        revenueChange: Math.round(revenueChange * 10) / 10,
        expenses: currentMetrics.expenses,
        expenseChange: Math.round(expenseChange * 10) / 10,
        netProfit: currentMetrics.netProfit,
        netProfitChange: Math.round(profitChange * 10) / 10,
        netProfitMargin: currentMetrics.revenue > 0 ? Math.round((currentMetrics.netProfit / currentMetrics.revenue) * 1000) / 10 : 0,
        
        // Cash & Burn
        cashBalance: totalCash,
        burnRate,
        runwayMonths: runwayMonths ? Math.round(runwayMonths * 10) / 10 : null,
        bankAccounts: bankAccounts.map(acc => ({
          id: acc.id,
          name: acc.accountName,
          bank: acc.bankName,
          balance: parseFloat(acc.currentBalance || "0"),
          type: acc.accountType,
          currency: acc.currency,
        })),
        
        // Receivables & Payables
        receivables: currentMetrics.receivables,
        payables: currentMetrics.payables,
        dso: currentMetrics.dso,
        dsoChange: Math.round(dsoChange * 10) / 10,
        dpo: currentMetrics.dpo,
        dpoChange: Math.round(dpoChange * 10) / 10,
        
        // Expense breakdown
        expensesByCategory: currentMetrics.expensesByCategory,
        
        // Trend data
        monthlyTrend: snapshots.reverse().map(s => ({
          period: s.periodLabel,
          revenue: parseFloat(s.totalRevenue || "0"),
          expenses: parseFloat(s.totalExpenses || "0"),
          netProfit: parseFloat(s.netProfit || "0"),
          burnRate: parseFloat(s.burnRate || "0"),
          cash: parseFloat(s.cashBalance || "0"),
        })),
        
        // Sync status
        lastSyncedAt: connectedIntegrations.length > 0 
          ? connectedIntegrations.reduce((latest, i) => 
              i.lastSyncAt && (!latest || i.lastSyncAt > latest) ? i.lastSyncAt : latest, 
              null as Date | null)
          : null,
        syncIntegrations: integrations.map(i => ({
          id: i.id,
          name: i.displayName,
          status: i.status,
          lastSyncAt: i.lastSyncAt,
          lastSyncStatus: i.lastSyncStatus,
        })),
        
        // Period info
        currentPeriod: {
          year: currentYear,
          month: currentMonth,
          label: new Date(currentYear, currentMonth - 1).toLocaleDateString("en-US", { month: "short", year: "numeric" }),
        },
      });
    } catch (error) {
      console.error("MIS dashboard error:", error);
      res.status(500).json({ message: "Failed to get MIS dashboard" });
    }
  });

  // Get P&L trend data
  app.get("/api/mis/pnl-trend", isAuthenticated, requirePermission("view_dashboard"), async (req: Request, res: Response) => {
    try {
      const months = parseInt(req.query.months as string) || 12;
      const snapshots = await storage.getMisMonthlySnapshots(undefined, months);
      
      res.json(snapshots.reverse().map(s => ({
        period: s.periodLabel,
        year: s.year,
        month: s.month,
        revenue: parseFloat(s.totalRevenue || "0"),
        expenses: parseFloat(s.totalExpenses || "0"),
        grossProfit: parseFloat(s.grossProfit || "0"),
        netProfit: parseFloat(s.netProfit || "0"),
        netProfitMargin: s.netProfitMargin ? parseFloat(s.netProfitMargin) : null,
      })));
    } catch (error) {
      console.error("P&L trend error:", error);
      res.status(500).json({ message: "Failed to get P&L trend" });
    }
  });

  // Get aging report with DSO/DPO
  app.get("/api/mis/aging", isAuthenticated, requirePermission("view_dashboard"), async (req: Request, res: Response) => {
    try {
      const invoices = await storage.getInvoices();
      const bills = await storage.getVendorBills();
      const now = new Date();
      
      // AR Aging buckets
      const arAging = { current: 0, days1to30: 0, days31to60: 0, days61to90: 0, days90plus: 0 };
      const arCounts = { current: 0, days1to30: 0, days31to60: 0, days61to90: 0, days90plus: 0 };
      
      for (const inv of invoices.filter(i => i.status === "open" || i.status === "overdue")) {
        const outstanding = parseFloat(inv.totalAmount || "0") - parseFloat(inv.paidAmount || "0");
        if (outstanding <= 0) continue;
        
        const dueDate = inv.dueDate ? new Date(inv.dueDate) : new Date(inv.invoiceDate);
        const daysOverdue = Math.floor((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));
        
        if (daysOverdue <= 0) {
          arAging.current += outstanding;
          arCounts.current++;
        } else if (daysOverdue <= 30) {
          arAging.days1to30 += outstanding;
          arCounts.days1to30++;
        } else if (daysOverdue <= 60) {
          arAging.days31to60 += outstanding;
          arCounts.days31to60++;
        } else if (daysOverdue <= 90) {
          arAging.days61to90 += outstanding;
          arCounts.days61to90++;
        } else {
          arAging.days90plus += outstanding;
          arCounts.days90plus++;
        }
      }
      
      // AP Aging buckets
      const apAging = { current: 0, days1to30: 0, days31to60: 0, days61to90: 0, days90plus: 0 };
      const apCounts = { current: 0, days1to30: 0, days31to60: 0, days61to90: 0, days90plus: 0 };
      
      for (const bill of bills.filter(b => b.status === "pending" || b.status === "approved")) {
        const outstanding = parseFloat(bill.totalAmount || "0") - parseFloat(bill.paidAmount || "0");
        if (outstanding <= 0) continue;
        
        const dueDate = bill.dueDate ? new Date(bill.dueDate) : new Date(bill.billDate);
        const daysOverdue = Math.floor((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));
        
        if (daysOverdue <= 0) {
          apAging.current += outstanding;
          apCounts.current++;
        } else if (daysOverdue <= 30) {
          apAging.days1to30 += outstanding;
          apCounts.days1to30++;
        } else if (daysOverdue <= 60) {
          apAging.days31to60 += outstanding;
          apCounts.days31to60++;
        } else if (daysOverdue <= 90) {
          apAging.days61to90 += outstanding;
          apCounts.days61to90++;
        } else {
          apAging.days90plus += outstanding;
          apCounts.days90plus++;
        }
      }
      
      const totalAR = Object.values(arAging).reduce((a, b) => a + b, 0);
      const totalAP = Object.values(apAging).reduce((a, b) => a + b, 0);
      
      // Calculate DSO/DPO
      const now30 = new Date();
      now30.setDate(now30.getDate() - 30);
      const recentInvoices = invoices.filter(i => new Date(i.invoiceDate) >= now30);
      const recentBills = bills.filter(b => new Date(b.billDate) >= now30);
      
      const recentRevenue = recentInvoices.reduce((sum, i) => sum + parseFloat(i.totalAmount || "0"), 0);
      const recentExpenses = recentBills.reduce((sum, b) => sum + parseFloat(b.totalAmount || "0"), 0);
      
      const dso = recentRevenue > 0 ? Math.round((totalAR / recentRevenue) * 30 * 10) / 10 : 0;
      const dpo = recentExpenses > 0 ? Math.round((totalAP / recentExpenses) * 30 * 10) / 10 : 0;
      
      res.json({
        ar: {
          buckets: [
            { label: "Current", amount: arAging.current, count: arCounts.current },
            { label: "1-30 days", amount: arAging.days1to30, count: arCounts.days1to30 },
            { label: "31-60 days", amount: arAging.days31to60, count: arCounts.days31to60 },
            { label: "61-90 days", amount: arAging.days61to90, count: arCounts.days61to90 },
            { label: "90+ days", amount: arAging.days90plus, count: arCounts.days90plus },
          ],
          total: totalAR,
          dso,
        },
        ap: {
          buckets: [
            { label: "Current", amount: apAging.current, count: apCounts.current },
            { label: "1-30 days", amount: apAging.days1to30, count: apCounts.days1to30 },
            { label: "31-60 days", amount: apAging.days31to60, count: apCounts.days31to60 },
            { label: "61-90 days", amount: apAging.days61to90, count: apCounts.days61to90 },
            { label: "90+ days", amount: apAging.days90plus, count: apCounts.days90plus },
          ],
          total: totalAP,
          dpo,
        },
      });
    } catch (error) {
      console.error("Aging report error:", error);
      res.status(500).json({ message: "Failed to get aging report" });
    }
  });

  // Generate/update MIS snapshot for a period
  app.post("/api/mis/snapshot", isAuthenticated, requirePermission("manage_reconciliation"), async (req: Request, res: Response) => {
    try {
      const { year, month } = req.body;
      if (!year || !month) {
        return res.status(400).json({ message: "Year and month are required" });
      }
      
      const metrics = await storage.calculateMisMetrics(year, month);
      const totalCash = await storage.getTotalCashBalance();
      const burnRate = metrics.burnRate;
      const runwayMonths = burnRate > 0 ? totalCash / burnRate : null;
      
      const grossProfit = metrics.revenue - metrics.expenses;
      const snapshot = await storage.upsertMisMonthlySnapshot({
        year,
        month,
        periodLabel: new Date(year, month - 1).toLocaleDateString("en-US", { month: "short", year: "numeric" }),
        totalRevenue: metrics.revenue.toString(),
        totalExpenses: metrics.expenses.toString(),
        grossProfit: grossProfit.toString(),
        netProfit: metrics.netProfit.toString(),
        netProfitMargin: metrics.revenue > 0 ? ((metrics.netProfit / metrics.revenue) * 100).toString() : null,
        operatingExpenses: metrics.expenses.toString(),
        burnRate: burnRate.toString(),
        cashBalance: totalCash.toString(),
        runwayMonths: runwayMonths?.toString() || null,
        totalReceivables: metrics.receivables.toString(),
        totalPayables: metrics.payables.toString(),
        dso: metrics.dso.toString(),
        dpo: metrics.dpo.toString(),
        expensesByCategory: metrics.expensesByCategory,
        dataSource: "calculated",
      });
      
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "generate_mis_snapshot",
        entityType: "mis_snapshot",
        entityId: snapshot.id,
        newValues: { year, month },
      });
      
      res.json(snapshot);
    } catch (error) {
      console.error("Generate MIS snapshot error:", error);
      res.status(500).json({ message: "Failed to generate snapshot" });
    }
  });

  // ============================================
  // Bank Ledger Accounts Routes
  // ============================================
  
  app.get("/api/bank-ledgers", isAuthenticated, requirePermission("view_dashboard"), async (req: Request, res: Response) => {
    try {
      const accounts = await storage.getBankLedgerAccounts();
      res.json(accounts);
    } catch (error) {
      console.error("Get bank ledgers error:", error);
      res.status(500).json({ message: "Failed to get bank ledgers" });
    }
  });

  app.post("/api/bank-ledgers", isAuthenticated, requirePermission("manage_coa"), async (req: Request, res: Response) => {
    try {
      const account = await storage.createBankLedgerAccount(req.body);
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "create_bank_ledger",
        entityType: "bank_ledger",
        entityId: account.id,
        newValues: req.body,
      });
      res.status(201).json(account);
    } catch (error) {
      console.error("Create bank ledger error:", error);
      res.status(500).json({ message: "Failed to create bank ledger" });
    }
  });

  app.patch("/api/bank-ledgers/:id", isAuthenticated, requirePermission("manage_coa"), async (req: Request, res: Response) => {
    try {
      const account = await storage.updateBankLedgerAccount(parseInt(req.params.id), req.body);
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "update_bank_ledger",
        entityType: "bank_ledger",
        entityId: account.id,
        newValues: req.body,
      });
      res.json(account);
    } catch (error) {
      console.error("Update bank ledger error:", error);
      res.status(500).json({ message: "Failed to update bank ledger" });
    }
  });

  // ============================================
  // External Sync Integration Routes (Zoho/Tally)
  // ============================================
  
  app.get("/api/integrations", isAuthenticated, requirePermission("config"), async (req: Request, res: Response) => {
    try {
      const integrations = await storage.getExternalSyncIntegrations();
      res.json(integrations.map(i => ({
        ...i,
        connectionDetails: i.connectionDetails ? "***configured***" : null,
      })));
    } catch (error) {
      console.error("Get integrations error:", error);
      res.status(500).json({ message: "Failed to get integrations" });
    }
  });

  app.get("/api/integrations/:id", isAuthenticated, requirePermission("config"), async (req: Request, res: Response) => {
    try {
      const integration = await storage.getExternalSyncIntegrationById(parseInt(req.params.id));
      if (!integration) {
        return res.status(404).json({ message: "Integration not found" });
      }
      res.json({
        ...integration,
        connectionDetails: integration.connectionDetails ? "***configured***" : null,
      });
    } catch (error) {
      console.error("Get integration error:", error);
      res.status(500).json({ message: "Failed to get integration" });
    }
  });

  app.post("/api/integrations", isAuthenticated, requirePermission("config"), async (req: Request, res: Response) => {
    try {
      const integration = await storage.createExternalSyncIntegration(req.body);
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "create_integration",
        entityType: "integration",
        entityId: integration.id,
        newValues: { name: req.body.name, displayName: req.body.displayName },
      });
      res.status(201).json(integration);
    } catch (error) {
      console.error("Create integration error:", error);
      res.status(500).json({ message: "Failed to create integration" });
    }
  });

  app.patch("/api/integrations/:id", isAuthenticated, requirePermission("config"), async (req: Request, res: Response) => {
    try {
      const integration = await storage.updateExternalSyncIntegration(parseInt(req.params.id), req.body);
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "update_integration",
        entityType: "integration",
        entityId: integration.id,
        newValues: { name: req.body.name },
      });
      res.json({
        ...integration,
        connectionDetails: integration.connectionDetails ? "***configured***" : null,
      });
    } catch (error) {
      console.error("Update integration error:", error);
      res.status(500).json({ message: "Failed to update integration" });
    }
  });

  app.delete("/api/integrations/:id", isAuthenticated, requirePermission("config"), async (req: Request, res: Response) => {
    try {
      await storage.deleteExternalSyncIntegration(parseInt(req.params.id));
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "delete_integration",
        entityType: "integration",
        entityId: parseInt(req.params.id),
      });
      res.status(204).send();
    } catch (error) {
      console.error("Delete integration error:", error);
      res.status(500).json({ message: "Failed to delete integration" });
    }
  });

  // Trigger sync for an integration
  app.post("/api/integrations/:id/sync", isAuthenticated, requirePermission("config"), async (req: Request, res: Response) => {
    try {
      const integration = await storage.getExternalSyncIntegrationById(parseInt(req.params.id));
      if (!integration) {
        return res.status(404).json({ message: "Integration not found" });
      }
      
      if (integration.status !== "connected") {
        return res.status(400).json({ message: "Integration is not connected" });
      }
      
      // Create sync log entry
      const syncLog = await storage.createSyncLog({
        integrationId: integration.id,
        syncType: req.body.syncType || "manual",
        direction: "inbound",
        status: "started",
        performedBy: req.session.userId,
      });
      
      // Simulate sync process (in real implementation, this would call external APIs)
      // For now, we just update the status
      await storage.updateSyncLog(syncLog.id, {
        status: "completed",
        recordsProcessed: 0,
        recordsFailed: 0,
        completedAt: new Date(),
      });
      
      await storage.updateExternalSyncIntegration(integration.id, {
        lastSyncAt: new Date(),
        lastSyncStatus: "success",
        lastSyncError: null,
      });
      
      await storage.createAuditLog({
        userId: req.session.userId,
        action: "trigger_sync",
        entityType: "integration",
        entityId: integration.id,
        newValues: { syncType: req.body.syncType },
      });
      
      res.json({
        message: "Sync completed",
        syncLogId: syncLog.id,
        status: "completed",
      });
    } catch (error) {
      console.error("Trigger sync error:", error);
      res.status(500).json({ message: "Failed to trigger sync" });
    }
  });

  // Get sync logs for an integration
  app.get("/api/integrations/:id/sync-logs", isAuthenticated, requirePermission("config"), async (req: Request, res: Response) => {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const logs = await storage.getSyncLogs(parseInt(req.params.id), limit);
      res.json(logs);
    } catch (error) {
      console.error("Get sync logs error:", error);
      res.status(500).json({ message: "Failed to get sync logs" });
    }
  });

  return httpServer;
}
