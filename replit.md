# FinanceAI - AI Chat-First Accounting Operations Platform

## Overview
FinanceAI is an AI-powered accounting operations platform designed to automate day-to-day finance workflows through a natural language, chat-first interface. Its primary purpose is to enable users to manage core accounting operations such as invoicing, payments, budgeting, reconciliation, and period close activities with the assistance of an intelligent AI. The platform emphasizes human oversight, requiring explicit user confirmation for all AI-drafted actions, and ensures complete traceability and auditability for every transaction.

## User Preferences
- **AI Drafts, Humans Approve**: All actions require explicit user confirmation before execution.
- **Evidence-First**: Every transaction links to source documents for complete traceability.
- **RBAC + Audit by Default**: Role-based access control with immutable audit logs for every action.
- **Confirm-Before-Write**: No silent actions - users review and approve all changes.

## System Architecture
FinanceAI utilizes a modern full-stack architecture with a clear separation of concerns, built to mimic modern Fintech platforms.

**UI/UX Decisions:**
The frontend design adheres to modern Fintech principles, drawing inspiration from platforms like Ramp, Brex, and Mercury. It employs the Inter font for UI elements and JetBrains Mono for numbers and codes. The color scheme features a neutral base with accent highlights for status indicators. Componentry is built using shadcn/ui, augmented with custom finance-specific extensions, and supports both light and dark modes.

**Technical Implementations:**
- **Frontend**: React, TypeScript, Wouter (routing), TanStack Query (data fetching/state management), Tailwind CSS.
- **Backend**: Express.js server.
- **Database**: PostgreSQL with Drizzle ORM.
- **AI Integration**: OpenAI GPT-4o via Replit AI Integrations.
- **Authentication**: Replit Auth.

**Feature Specifications & System Design Choices:**
The platform offers a comprehensive suite of accounting features accessible primarily through an AI Assistant chat interface.
- **Core Accounting Modules**: Accounts Payable, Accounts Receivable, Payments, General Journal entries (with workflow: Draft → Pending Review → Approved → Posted → Reversed), Trial Balance, Budgets, Bank Reconciliation.
- **Period Close Module**: Manages close cycles with customizable task templates, evidence attachment, and period lock enforcement.
- **Compliance Tracker**: Organizes regulatory filings, deadlines, and provides reminder/escalation systems with evidence attachment.
- **Financial Statements**: Generates and manages Trial Balance, Profit & Loss, Balance Sheet, and Cash Flow statements with version control, status workflows, and drilldown capabilities.
- **Master Data Management**: Chart of Accounts, Customers, Vendors, and Documents with AI classification and OCR text extraction.
- **Workflow Systems**: Robust approval workflows for journals, invoicing, and other critical processes.
- **AI Chat-First Module**: Central hub for natural-language finance operations with guided conversational forms, quick replies, provenance tracking, and confirm-before-write actions.
- **Bookkeeping Automation**: Includes self-transfer detection & pairing and AI-based TDS & GST tax categorization (India compliance).
- **Role-Based Access Control (RBAC)**: Supports 8 personas with granular permissions (e.g., `finance_admin`, `finance_approver`, `project_owner`) and scope-based data filtering.
- **Immutable Audit Logs**: Comprehensive logging of all critical actions with filtering and export capabilities.
- **Background Scheduling**: Node-cron based jobs for tasks like overdue invoice checks, approval reminders, compliance deadline alerts, and automatic reconciliation.
- **Notification System**: In-app notifications with various types, priority levels, and actions.
- **Document OCR & Extraction**: Uses GPT-4o vision for OCR (including handwriting and PDFs), AI classification of documents, and structured data extraction from images and PDFs. Supports bulk processing and spreadsheet imports.
- **Vendor Bill Matching & Bulk Upload**: Complete vendor bill matching capabilities including:
  - Drag & drop bulk upload of bill documents (images and PDFs)
  - AI extraction using GPT-4o for vendor details, GSTIN (15-character validation), dates, line items with HSN/SAC codes, and tax breakdown (CGST/SGST/IGST)
  - Vendor mismatch detection with similarity scoring (name 70% threshold, GSTIN exact match, address 50% threshold)
  - Ledger mapping suggestions based on description keywords and HSN/SAC codes
  - India tax compliance fields: GST treatment, place of supply, Self-TDS (with section and rate), RCM
  - Excel import template with validation and bulk import
  - Upload tracking with batch management, timestamps, status tracking, and error logs
  - Review queue for extracted bills before syncing to master data (confirm-before-write pattern)
  - Database tables: `billUploadBatches` (batch tracking) and `billUploadItems` (individual file processing)
- **GST Reconciliation Module**: Complete India GST compliance with:
  - GSTR-2B/2A JSON upload and parsing (B2B invoices and CDNR credit/debit notes)
  - AI fuzzy matching engine using Levenshtein distance algorithm
  - Configurable tolerances for invoice numbers (exact/prefix/fuzzy), dates, and amounts
  - Match status tracking: matched, mismatched, missing_in_gstr, missing_in_books
  - ITC claim management: claimed, not_claimed, reversed, ineligible
  - GSTR-3B Table 4 generation with eligible/ineligible/reversed ITC breakdown
  - Bulk accept/defer/reject actions with audit trail
  - Database tables: `gstReturns`, `gstReturnInvoices`, `gstReconciliations`, `gstReconciliationItems`, `gstMatchingConfig`
- **MIS Dashboard & Reporting**: Comprehensive financial analytics including:
  - Net profit trend with monthly P&L visibility and variance analysis
  - Burn rate and runway calculations based on operating expenses and cash position
  - Cash position across multiple bank ledger accounts
  - Receivables aging with DSO (Days Sales Outstanding) metrics
  - Payables aging with DPO (Days Payable Outstanding) metrics
  - Expense breakdown by category with percentage analysis
  - External sync integrations (Zoho Books, Tally Prime) with last synced timestamp
  - Monthly MIS snapshot generation and storage
  - Database tables: `externalSyncIntegrations`, `syncLogs`, `bankLedgerAccounts`, `misMonthlySnapshots`

## Documentation
- **Documentation Index**: See `docs/README.md` for all available documentation
- **Architecture**: See `docs/architecture.md` for system architecture, technology stack, database schema, API design
- **Features**: See `docs/features.md` for comprehensive feature documentation with workflows and business rules
- **Local Deployment Guide**: See `docs/local-deployment-guide.md` for setup instructions for local development and production deployment
- **Features by Persona**: See `docs/features-by-persona.md` for a comprehensive list of all platform features organized by user role/persona
- **Test Cases**: See `docs/test-cases.md` for comprehensive unit, integration, and cross-persona test cases (485+ tests)
- **UAT Test Script**: See `docs/uat-test-script.md` for step-by-step User Acceptance Testing guide with demo credentials and sign-off template
- **User Guides**: Role-specific user guides available in `docs/`:
  - `user-guide-finance-admin.md` - Finance Admin/Controller
  - `user-guide-finance-approver.md` - Finance Approver
  - `user-guide-project-owner.md` - Project Owner/Delivery Manager
  - `user-guide-sales-crm.md` - Sales/CRM Owner
  - `user-guide-leadership.md` - Leadership
  - `user-guide-investor.md` - Investor
  - `user-guide-platform-admin.md` - Platform Admin
  - `user-guide-employee.md` - Employee

## External Dependencies
- **OpenAI GPT-4o**: For AI capabilities (via Replit AI Integrations).
- **Replit Auth**: For user authentication.
- **PostgreSQL**: Primary database.
- **Drizzle ORM**: For database interactions.
- **Wouter**: Frontend routing.
- **TanStack Query**: Data fetching and state management.
- **Tailwind CSS**: Styling framework.
- **shadcn/ui**: UI component library.
- **exceljs**: For generating Excel files.
- **node-cron**: For scheduling background jobs.