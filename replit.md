# FinanceAI - AI Chat-First Accounting Operations Platform

## Overview
FinanceAI is an AI-powered accounting operations platform that automates day-to-day finance workflows through natural language interactions. Users can manage invoices, payments, budgets, reconciliation, and period close activities through an intelligent AI assistant.

## Key Principles
- **AI Drafts, Humans Approve**: All actions require explicit user confirmation before execution
- **Evidence-First**: Every transaction links to source documents for complete traceability
- **RBAC + Audit by Default**: Role-based access control with immutable audit logs for every action
- **Confirm-Before-Write**: No silent actions - users review and approve all changes

## Tech Stack
- **Frontend**: React + TypeScript, Wouter routing, TanStack Query, Tailwind CSS, shadcn/ui
- **Backend**: Express.js, PostgreSQL, Drizzle ORM
- **AI**: OpenAI GPT-4o via Replit AI Integrations (no API key required)
- **Auth**: Replit Auth (supports Google, GitHub, X, Apple, email login)

## Project Structure
```
├── client/src/
│   ├── components/     # React components (sidebar, chat, dialogs, tables)
│   ├── pages/          # Page components (dashboard, AP, AR, journals, etc.)
│   ├── hooks/          # Custom hooks (useAuth)
│   └── lib/            # Query client configuration
├── server/
│   ├── routes.ts       # API endpoints
│   ├── storage.ts      # Database operations
│   └── db.ts           # Database connection
├── shared/
│   ├── schema.ts       # Drizzle schema + Zod validation
│   └── models/         # Auth and chat models
└── design_guidelines.md # Frontend design system
```

## Pages & Features
- **AI Assistant (/)**: Chat-first interface for natural language finance operations
- **Dashboard (/dashboard)**: KPIs, charts, aging summaries, budget status
- **Accounts Payable (/ap)**: Vendor bills management
- **Accounts Receivable (/ar)**: Invoice management
- **Payments (/payments)**: Payment tracking and allocation
- **Journals (/journals)**: General ledger journal entries with full workflow (Draft → Pending Review → Approved → Posted → Reversed)
- **Trial Balance (/trial-balance)**: Account balance summary report with period filtering
- **Budgets (/budgets)**: Budget planning and variance tracking
- **Reconciliation (/reconciliation)**: Bank statement matching
- **Period Close (/close)**: Close cycle checklists with evidence
- **Compliance Tracker (/compliance)**: Regulatory filings, deadlines, and evidence tracking
- **Chart of Accounts (/coa)**: Ledger account structure
- **Customers (/customers)**: Customer master data
- **Vendors (/vendors)**: Vendor master data
- **Documents (/documents)**: Document inbox with AI classification
- **Approvals (/approvals)**: Pending approval workflows
- **Audit Log (/audit)**: Complete action history
- **Settings (/settings)**: User and organization preferences

## Database Models
- Users, Roles, UserRoles (RBAC)
- Chart of Accounts, Cost Centers, Tax Codes
- Customers, Vendors
- Invoices, Vendor Bills, Line Items
- Payments, Payment Allocations
- Journal Headers, Journal Lines, Ledger Balances
- Budgets
- Bank Statements, Bank Transactions
- Close Cycles, Close Tasks, Close Evidence
- Compliance Categories, Compliance Items, Compliance Evidence, Compliance Reminders
- Approval Requests, Approval Rules
- Fiscal Periods (with period lock enforcement)
- Invoice Templates
- Audit Logs
- Documents
- Finance Chat Messages

## Journal Workflow System
The journal system supports a full approval workflow:
- **Draft**: Initial state, can be edited or deleted
- **Pending Review**: Submitted for review, awaiting approval
- **Approved**: Approved by reviewer, ready to post
- **Posted**: Posted to ledger, updates account balances
- **Reversed**: Posted journal that has been reversed (creates reversal journal)

Auto-generation from source documents:
- Vendor bills → AP journal (Debit: Expense, Credit: AP Payable)
- Customer invoices → AR journal (Debit: AR Receivable, Credit: Revenue)
- Payments → Cash journal (adjusts AP/AR and Cash accounts)

Period lock enforcement:
- Hard-closed periods block all new postings
- Soft-closed periods optionally allow posting based on configuration

## AR/Invoicing Workflow System
Invoice statuses: draft → pending_approval → approved → sent → paid/partially_paid/overdue

Key features:
- **Invoice Creation**: Create invoices with customer, dates, subtotal, tax, terms, notes
- **Line Items**: Add/edit/delete line items with auto-calculated amounts (quantity × unit price)
- **Approval Workflow**: Submit for approval, approve, reject actions with status tracking
- **PDF Generation**: Generate HTML/PDF invoices via /api/invoices/:id/pdf
- **Send Invoice**: Mark invoice as sent with recipient email tracking
- **Payment Recording**: Record full or partial payments against invoices
- **AR Aging Report**: Customer-wise breakdown by aging buckets (current, 1-30, 31-60, 61-90, 90+ days)
- **AI Follow-ups**: Generate AI-powered follow-up emails for overdue invoices

UI Components:
- InvoiceDialog: Tabbed interface with Details and Line Items tabs
- LineItemsEditor: CRUD interface for invoice line items with auto-save
- AR page tabs: Draft Invoices, Sent, Paid, AR Aging

## Payments & Cash Tracking Module
Payment statuses: pending → completed/voided

Key features:
- **Record Payments**: Create incoming (received) or outgoing (sent) payments with evidence fields
- **Payment Evidence**: Capture reference/advice #, bank statement reference, and description
- **Many-to-Many Allocation**: Allocate single payment to multiple invoices or vendor bills
- **Over-allocation Prevention**: UI and server-side validation prevents allocating more than available
- **Unallocated Payments**: Visual alerts for payments that need allocation
- **Void Payments**: Mark payments as voided with audit trail

API Endpoints:
- GET /api/payments - List all payments
- POST /api/payments - Record new payment
- PATCH /api/payments/:id - Update payment (limited to status, reference, bankReference, description)
- GET /api/payments/stats - Payment statistics
- POST /api/payments/allocate - Allocate payment to invoices/bills
- GET /api/payments/:id/allocations - Get allocations for a payment

UI Components:
- PaymentDialog: Form for recording new payments with evidence fields
- PaymentAllocationDialog: Many-to-many allocation interface with validation
- PaymentDetailsDialog: View payment details and allocation history
- Payments page tabs: All Payments, Incoming, Outgoing

## Bank Reconciliation Module
Match statuses: unmatched → matched/exception

Key features:
- **CSV Import**: Import bank statements with flexible column mapping (date, amount/debit/credit, description, reference)
- **Auto-Match Engine**: Intelligent matching algorithm with confidence scoring (50-100%)
  - Exact match: Amount + reference match gives high confidence
  - Fuzzy match: Close amounts with similar dates/references
- **Manual Matching**: Select from suggested payments with confidence indicators
- **Create Payment**: Generate payment record directly from unmatched bank transaction
- **Exception Handling**: Mark transactions for manual review

Match Confidence Thresholds:
- 80%+: High confidence (green) - exact amount and reference match
- 60-79%: Medium confidence (yellow) - close amount or date match
- <60%: Low confidence (orange) - partial matches

API Endpoints:
- GET /api/bank-statements - List all bank statements
- POST /api/bank-statements/import - Import CSV bank statement
- GET /api/bank-transactions - List all bank transactions
- GET /api/bank-transactions/:id/suggestions - Get match suggestions with confidence scores
- POST /api/bank-transactions/:id/match - Match transaction to payment
- POST /api/bank-transactions/:id/unmatch - Unmatch a transaction
- POST /api/bank-transactions/:id/exception - Mark as exception
- POST /api/bank-transactions/:id/create-payment - Create payment from transaction
- POST /api/reconciliation/auto-match - Run auto-match algorithm
- GET /api/reconciliation/stats - Get reconciliation statistics

UI Components:
- ImportStatementDialog: CSV file upload with preview and column mapping
- MatchTransactionDialog: Show payment suggestions with confidence scores
- Reconciliation page tabs: All, Needs Review, Matched, Exceptions
- Stats dashboard: Match rate, matched/unmatched/exception counts

## Period Close Module
Close cycle statuses: open → in_progress → closed

Key features:
- **Close Cycle Creation**: Create monthly, quarterly, or annual close cycles with customizable task templates
- **Task Templates**: Pre-configured close checklist with 8 standard tasks (bank reconciliation, AR aging, AP cutoff, etc.)
- **Evidence Attachment**: Add text descriptions to tasks as evidence; documentId links to documents table
- **Close Readiness Summary**: Real-time display of blockers, overdue tasks, and completion progress
- **Task Status Tracking**: pending → in_progress → completed (or blocked)
- **Period Lock**: Server-side enforcement - all tasks must be completed before closing

Task Template Defaults:
1. Bank Reconciliation
2. AR Aging Review
3. AP Cutoff Review
4. Revenue Recognition
5. Expense Accruals
6. Intercompany Reconciliation (optional)
7. Trial Balance Review
8. Management Review Package

API Endpoints:
- GET /api/close-cycles - List all close cycles
- POST /api/close-cycles - Create close cycle with tasks
- PATCH /api/close-cycles/:id - Update cycle (status change to closed requires all tasks completed)
- GET /api/close-cycles/:id/readiness - Get readiness summary with blockers
- GET /api/close-tasks - List close tasks (optionally filter by cycleId)
- PATCH /api/close-tasks/:id - Update task status
- GET /api/close-tasks/:id/evidence - Get evidence for a task
- POST /api/close-tasks/:id/evidence - Add evidence to a task

UI Components:
- CloseCycleDialog: Form for creating new close cycles with task template selection
- EvidenceUploadDialog: Add evidence descriptions and mark tasks complete
- Readiness summary card: Shows blockers, overdue tasks, and completion percentage
- Task checklist: Visual checklist with status badges and evidence counts

## Compliance Tracker Module
Compliance item statuses: pending → in_progress → completed/overdue

Key features:
- **Filing Types**: tax_filing, regulatory_report, license_renewal, audit, insurance, contract, other
- **Frequencies**: one_time, monthly, quarterly, annual
- **Priority Levels**: low, medium, high, critical
- **Reminder System**: Configurable reminder days (default 7) before due date
- **Escalation Alerts**: Configurable escalation days (default 3) for urgent attention
- **Evidence Attachment**: Link documents from document inbox as supporting evidence
- **Calendar View**: Monthly calendar view with due date visualization
- **Stats Dashboard**: Total, completed, overdue, due soon, in progress counts

API Endpoints:
- GET /api/compliance/categories - List compliance categories
- POST /api/compliance/categories - Create compliance category
- GET /api/compliance/items - List all compliance items
- GET /api/compliance/items/:id - Get specific compliance item
- POST /api/compliance/items - Create compliance item
- PATCH /api/compliance/items/:id - Update item (status, details)
- GET /api/compliance/items/:id/evidence - Get evidence for item
- POST /api/compliance/items/:id/evidence - Add evidence (description and/or documentId)
- GET /api/compliance/stats - Get compliance statistics dashboard
- GET /api/compliance/calendar - Get items with category info for calendar view

UI Components:
- ComplianceItemDialog: Form for creating/editing compliance items
- ComplianceEvidenceDialog: Add evidence descriptions and link documents
- Calendar view: Monthly grid with deadline visualization
- Stats cards: Overdue, Due Soon, Completed, Total Items
- Tabs: All, Overdue, Due Soon, In Progress, Completed, Calendar

## Design System
Following Modern Fintech Design principles (Ramp, Brex, Mercury inspired):
- **Fonts**: Inter (UI), JetBrains Mono (numbers/codes)
- **Colors**: Neutral base with accent highlights for status
- **Components**: shadcn/ui with custom finance extensions
- **Theme**: Light/dark mode support

## Running the Project
- The app runs on port 5000 via `npm run dev`
- Database schema pushed via `npm run db:push`
- Frontend at root, API at `/api/*`
