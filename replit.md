# FinanceAI - AI Chat-First Accounting Operations Platform

## Overview
FinanceAI is an AI-powered accounting operations platform designed to automate day-to-day finance workflows through a natural language, chat-first interface. Its primary purpose is to enable users to manage core accounting operations such as invoicing, payments, budgeting, reconciliation, and period close activities with the assistance of an intelligent AI. The platform emphasizes human oversight, requiring explicit user confirmation for all AI-drafted actions, and ensures complete traceability and auditability for every transaction.

## User Preferences
- **AI Drafts, Humans Approve**: All actions require explicit user confirmation before execution.
- **Evidence-First**: Every transaction links to source documents for complete traceability.
- **RBAC + Audit by Default**: Role-based access control with immutable audit logs for every action.
- **Confirm-Before-Write**: No silent actions - users review and approve all changes.

## System Architecture
FinanceAI utilizes a modern full-stack architecture with a clear separation of concerns.

**UI/UX Decisions:**
The frontend design adheres to modern Fintech principles, drawing inspiration from platforms like Ramp, Brex, and Mercury. It employs the Inter font for UI elements and JetBrains Mono for numbers and codes. The color scheme features a neutral base with accent highlights for status indicators. Componentry is built using shadcn/ui, augmented with custom finance-specific extensions, and supports both light and dark modes.

**Technical Implementations:**
-   **Frontend**: Built with React and TypeScript, leveraging Wouter for client-side routing, TanStack Query for data fetching and state management, and Tailwind CSS for styling.
-   **Backend**: An Express.js server handles API requests.
-   **Database**: PostgreSQL is used as the relational database, accessed via Drizzle ORM.
-   **AI Integration**: OpenAI GPT-4o is integrated through Replit AI Integrations, removing the need for direct API key management.
-   **Authentication**: Replit Auth provides flexible authentication supporting Google, GitHub, X, Apple, and email logins.

**Feature Specifications & System Design Choices:**
The platform offers a comprehensive suite of accounting features:
-   **AI Assistant**: A central chat interface for natural language operations.
-   **Dashboard**: Provides key performance indicators, charts, and financial summaries.
-   **Core Accounting Modules**: Dedicated sections for Accounts Payable, Accounts Receivable, Payments, General Journal entries with a full workflow (Draft → Pending Review → Approved → Posted → Reversed), Trial Balance, Budgets, and Bank Reconciliation.
-   **Period Close Module**: Manages close cycles with customizable task templates, evidence attachment, and period lock enforcement.
-   **Compliance Tracker**: Organizes regulatory filings, deadlines, and provides reminder/escalation systems with evidence attachment.
-   **Financial Statements**: Generates and manages Trial Balance, Profit & Loss, Balance Sheet, and Cash Flow statements with version control, status workflows, and drilldown capabilities.
-   **Master Data Management**: Includes modules for Chart of Accounts, Customers, Vendors, and Documents with AI classification and OCR text extraction.
-   **Workflow Systems**: Robust approval workflows are integrated into Journals, Invoicing, and other critical processes. Period lock enforcement is a key aspect of the journal and period close systems.
-   **Database Schema**: A comprehensive set of database models covers users, roles, core accounting entities (invoices, payments, journals), financial planning (budgets), reconciliation, compliance, and audit logs.
-   **Budget Commentary**: Inline variance commentary editing with save/cancel, tracks timestamp and user for each update.
-   **Audit Log**: Filtering by date range, action type, entity type; CSV export; detail viewing dialog with old/new value comparison.

## External Dependencies
-   **OpenAI GPT-4o**: Utilized for AI capabilities via Replit AI Integrations.
-   **Replit Auth**: Provides authentication services.
-   **PostgreSQL**: The primary database system.
-   **Drizzle ORM**: Used for database interaction.
-   **Wouter**: Frontend routing library.
-   **TanStack Query**: Data fetching and state management library.
-   **Tailwind CSS**: Utility-first CSS framework.
-   **shadcn/ui**: UI component library.
-   **exceljs**: Library for generating Excel files (used in financial statement exports).

## AI Chat-First Module
The central hub for natural-language finance operations with guided conversational forms.

**Capabilities:**
- **Invoice Actions**: create_invoice, update_invoice_status, send_invoice, void_invoice
- **Vendor Bill Actions**: create_bill, approve_bill, reject_bill
- **Payment Actions**: record_payment, allocate_payment, void_payment
- **Journal Actions**: create_journal, post_journal, reverse_journal
- **Approval Actions**: approve_request, reject_request, delegate_request
- **Reconciliation Actions**: get_reconciliation_status, approve_match, mark_exception, create_payment_from_transaction
- **Period Close Actions**: get_close_status, update_task_status, add_task_evidence
- **Statement Actions**: generate_statement, create_statement_version, publish_statement
- **Budget Actions**: get_budget_variance, update_budget

**Key Features:**
- **Guided Conversational Forms**: AI asks for missing fields one at a time, not all at once
- **Quick Replies**: Numbered option buttons for common follow-up actions
- **Provenance Tracking**: Cites source documents, ledger entries, and data sources for transparency
- **Confirm-Before-Write**: All actions require explicit user confirmation via ConfirmActionDialog
- **Streaming Responses**: Real-time AI response streaming with action parsing

**Response Format:**
- `[ACTION:{"type":"action_type","data":{...},"description":"..."}]` - Executable actions
- `[QUICK_REPLIES:["Option 1", "Option 2"]]` - Suggested follow-up actions
- `[PROVENANCE:["Source 1", "Source 2"]]` - Data source citations

**API Endpoints:**
- GET /api/finance-chat - Get chat history
- POST /api/finance-chat - Send message (streaming response)
- POST /api/finance-chat/execute - Execute confirmed action

**UI Components:**
- FinanceChat: Main chat interface with streaming, quick start suggestions
- ConfirmActionDialog: Action confirmation with data preview and audit warning
- Quick reply buttons: Numbered options for follow-up actions
- Provenance badges: Source citations for transparency

## RBAC & Access Control

**8 Persona Role-Based Access Control:**
- **finance_admin** (ORG scope): Full access - config, all approvals, posting, close, all view/manage permissions
- **finance_approver**: Approval permissions for bills, invoices, journals, payments + view permissions
- **project_owner** (PROJECT scope): View/create bills and invoices for their projects
- **sales_crm_owner** (CLIENT scope): View customers, create invoices for their clients
- **leadership** (READ-ONLY): View statements, reports, budgets
- **investor** (READ-ONLY): View investor pack and statements only
- **platform_admin**: Manage RBAC, integrations, users, audit export
- **employee**: Dashboard access, expense submission

**Middleware Enforcement:**
- `requirePermission(permission)`: Enforces single permission check
- `requireAnyPermission(...permissions)`: Enforces any-of permission check
- Applied to 60+ routes covering all finance operations

**Document ACL:**
- Documents have `accessRoles` field limiting which roles can access
- `checkDocumentAccess()` enforced on list, get, download, process, link, review, delete

**Scope-Based Data Filtering:**
- `getScopeFilter()` returns scope (all/project/client/own) based on role
- Applied to invoices, vendor bills, payments, budgets, documents

**Immutable Audit Logs:**
- 70+ createAuditLog calls covering: postings, approvals, reversals, exports, document access, reconciliation, close actions
- Supports filtering by date, action, entity type; CSV export; old/new value comparison

## Background Scheduling & Notifications

**Scheduled Jobs (node-cron based):**
- `check_overdue_invoices`: Daily at 8 AM - Marks overdue invoices and notifies finance admins
- `check_pending_approvals`: Daily at 9 AM - Reminds approvers of pending requests older than 24h
- `check_compliance_deadlines`: Daily at 7 AM - Alerts on upcoming/overdue compliance deadlines
- `check_close_task_deadlines`: Daily at 10 AM - Notifies assignees of overdue close tasks
- `auto_match_reconciliation`: Daily at 2 AM - Automatically matches bank transactions to payments
- `check_budget_variances`: Weekly on Monday at 6 AM - Alerts on budgets exceeding 10% variance

**Notification System:**
- **In-app notifications**: Bell icon in header with unread count badge
- **Notification types**: approval_pending, overdue_invoice, reconciliation_pending, compliance_due, close_task_due, variance_alert
- **Priority levels**: urgent, high, normal, low (affects visual styling)
- **Actions**: Mark read, mark all read, dismiss, navigate to related entity

**API Endpoints:**
- GET /api/notifications - Get all notifications for current user
- GET /api/notifications/unread - Get unread notifications only
- GET /api/notifications/count - Get unread count
- PATCH /api/notifications/:id/read - Mark notification as read
- POST /api/notifications/mark-all-read - Mark all notifications as read
- PATCH /api/notifications/:id/dismiss - Dismiss notification
- GET /api/scheduled-jobs - Get all scheduled jobs (admin only)
- POST /api/scheduled-jobs/:name/run - Manually trigger a job (admin only)
- PATCH /api/scheduled-jobs/:name - Enable/disable a job (admin only)

**Database Tables:**
- `notifications`: Stores in-app notifications with user, type, priority, entity references, read/dismiss status
- `scheduled_jobs`: Tracks job metadata, last run time, run count, success/failure status

## Document OCR & Extraction

**Capabilities:**
- **OCR Text Extraction**: Uses GPT-4o vision API to extract text from image documents (JPG, PNG, GIF, WebP, BMP)
- **PDF OCR**: Extract text from PDF documents using vision API
- **Handwriting Recognition**: Specialized OCR mode optimized for handwritten/scanned documents with context-aware interpretation
- **AI Classification**: Automatically classifies documents (invoice, vendor_bill, receipt, bank_statement, purchase_order, contract, other)
- **Structured Data Extraction**: Extracts key fields (vendor, customer, amounts, dates, invoice numbers) from documents
- **Combined Processing**: For images, performs OCR and classification in a single vision API call

**Bulk Processing:**
- **Batch Process All**: Process all pending documents with a single click
- **Excel/CSV Import**: Parse spreadsheets and bulk import vendor bills or invoices
- **Column Mapping**: Map spreadsheet columns to system fields before import
- **Auto-Create Records**: Automatically create vendors/customers if they don't exist

**Supported File Types:**
- Images: image/jpeg, image/png, image/gif, image/webp, image/bmp
- PDFs: application/pdf
- Spreadsheets: text/csv, application/vnd.ms-excel, .xlsx

**API Endpoints:**
- POST /api/documents/:id/ocr - Standard OCR for image documents
- POST /api/documents/:id/ocr-handwriting - Handwriting-optimized OCR
- POST /api/documents/:id/ocr-pdf - PDF text extraction
- POST /api/documents/:id/parse-spreadsheet - Parse Excel/CSV for bulk import preview
- POST /api/documents/:id/bulk-import - Execute bulk import from spreadsheet
- POST /api/documents/batch-process - Process all pending documents
- POST /api/documents/:id/process - Full AI processing (classification + extraction)

**UI Features:**
- "Process All Pending" button with progress indicator
- OCR button for image documents (standard mode)
- Handwriting button for scanned/handwritten documents
- PDF OCR button for PDF files
- Bulk Import button with column mapping dialog for spreadsheets
- Extracted text display with confidence badge
- Structured data preview with JSON view

## Running the Project
- The app runs on port 5000 via `npm run dev`
- Database schema pushed via `npm run db:push`
- Frontend at root, API at `/api/*`