# FinanceAI Platform Features by Persona

This document provides a comprehensive list of all platform features organized by user persona/role.

---

## 1. Finance Admin/Controller

**Scope**: Full organizational access - can view and manage all financial operations

### Core Accounting Operations
- **Accounts Payable**: Create, view, approve, and manage vendor bills with full workflow control
- **Accounts Receivable**: Create, view, approve, and manage customer invoices
- **Payments**: Create and approve payments with bank integration
- **Journal Entries**: Create, review, approve, and post general journal entries (Draft → Pending Review → Approved → Posted → Reversed workflow)
- **Trial Balance**: Generate and view trial balance reports with drilldown capabilities

### Financial Reporting
- **Financial Statements**: Generate and manage Trial Balance, Profit & Loss, Balance Sheet, and Cash Flow statements with version control and status workflows
- **MIS Dashboard**: Access comprehensive financial analytics including:
  - Net profit trend with monthly P&L visibility
  - Burn rate and runway calculations
  - Cash position across bank ledger accounts
  - Receivables aging with DSO (Days Sales Outstanding)
  - Payables aging with DPO (Days Payable Outstanding)
  - Expense breakdown by category
  - External sync status (Zoho/Tally)

### Budgeting & Planning
- **Budget Management**: Create, modify, and monitor budgets by cost center, department, or project
- **Variance Analysis**: Track budget vs. actual with automated alerts

### Reconciliation
- **Bank Reconciliation**: Match bank transactions with book entries, auto-match capabilities
- **GST Reconciliation** (India Compliance):
  - GSTR-2B/2A JSON upload and parsing
  - AI fuzzy matching with configurable tolerances
  - ITC claim management (claimed, not_claimed, reversed, ineligible)
  - GSTR-3B Table 4 generation
  - Bulk accept/defer/reject actions

### Period Close & Compliance
- **Period Close**: Manage close cycles with task templates, evidence attachment, and period lock
- **Compliance Tracker**: Manage regulatory filings, deadlines, reminders, and escalations

### Master Data Management
- **Chart of Accounts**: Full control over account structure, codes, and hierarchy
- **Vendors**: Create, edit, and manage vendor master data with GSTIN validation
- **Customers**: Create, edit, and manage customer master data

### Document Management
- **Document Upload**: Bulk upload with AI-powered OCR and classification
- **Vendor Bill Extraction**: AI extraction of vendor details, dates, line items, HSN/SAC codes, and tax breakdown

### AI Assistant
- **Chat-First Interface**: Natural language commands for all finance operations
- **Guided Conversational Forms**: AI-assisted data entry with validation
- **Confirm-Before-Write**: Review and approve all AI-drafted actions

### Audit & Administration
- **Audit Logs**: View and export complete audit trail of all actions
- **System Configuration**: Configure platform settings and integrations

---

## 2. Finance Approver

**Scope**: Organization-wide view with approval authority

### Approval Capabilities
- **Bill Approvals**: Review and approve/reject vendor bills
- **Invoice Approvals**: Review and approve/reject customer invoices
- **Journal Approvals**: Review and approve/reject journal entries
- **Payment Approvals**: Review and approve/reject payment requests

### Viewing Capabilities
- **Dashboard**: Access to main financial dashboard
- **Bills & Invoices**: View all bills and invoices
- **Reports**: Access to financial reports
- **Audit Logs**: View audit trail

### AI Assistant
- **Chat Interface**: Ask questions about pending approvals
- **Quick Actions**: Approve/reject through natural language commands

---

## 3. Project Owner/Delivery Manager

**Scope**: Project-specific access only

### Project Finance Management
- **Bill Creation**: Create bills for project-specific expenses
- **Project Invoices**: View and approve project-related invoices
- **Project Budgets**: View and monitor project budgets

### Viewing Capabilities
- **Dashboard**: Project-focused dashboard view
- **Bills**: View project-related bills
- **Invoices**: View project-related invoices

### AI Assistant
- **Chat Interface**: Query project financial status
- **Expense Submission**: Submit project expenses through chat

---

## 4. Sales/CRM Owner

**Scope**: Client-specific access

### Invoice Management
- **Invoice Requests**: Request invoices for clients
- **Payment Status**: Track payment status for client invoices
- **Invoice Creation**: Create invoices for assigned customers

### Customer Management
- **Customer Records**: View and manage assigned customer data
- **Invoice History**: View invoice history for customers

### Viewing Capabilities
- **Dashboard**: Client-focused dashboard view
- **Invoices**: View client invoices

### AI Assistant
- **Chat Interface**: Query client payment status
- **Invoice Requests**: Request invoices through natural language

---

## 5. Leadership

**Scope**: Read-only organization-wide access with high-value approval authority

### Financial Visibility
- **Dashboard**: Complete financial dashboard access
- **Financial Statements**: View all financial statements (P&L, Balance Sheet, Cash Flow)
- **Reports**: Access to all financial reports
- **Budgets**: View all budget information
- **MIS Dashboard**: Access to MIS analytics and trends

### Document Access
- **Bills**: View all vendor bills
- **Invoices**: View all customer invoices

### Approval Authority
- **High-Value Approvals**: Approve high-value transactions requiring executive sign-off

### AI Assistant
- **Chat Interface**: Query financial metrics and trends
- **Report Generation**: Request financial summaries through chat

---

## 6. Investor

**Scope**: Limited read-only access to investor-relevant information

### Investment Reporting
- **Investor Pack**: Access to curated investor reporting package
- **Financial Statements**: View published financial statements

### AI Assistant
- **Chat Interface**: Query investment-related financial metrics

---

## 7. Platform Admin

**Scope**: System administration with limited financial access

### User & Access Management
- **RBAC Management**: Configure roles and permissions
- **User Management**: Create, modify, and deactivate users
- **Role Assignment**: Assign roles to users

### System Configuration
- **Integrations**: Configure external integrations (Zoho, Tally, banks)
- **System Settings**: Platform-wide configuration

### Audit & Security
- **Audit Logs**: View and export complete audit trail
- **Export Capabilities**: Export audit data for compliance

### Viewing Capabilities
- **Dashboard**: Access to system health dashboard

### AI Assistant
- **Chat Interface**: Query system status and user activity

---

## 8. Employee

**Scope**: Personal data access only

### Expense Management
- **Expense Submission**: Submit personal expenses for reimbursement
- **Own Data**: View personal financial records

### Viewing Capabilities
- **Dashboard**: Personal dashboard with own data

### AI Assistant
- **Chat Interface**: Submit expenses and check reimbursement status

---

## Cross-Persona Platform Features

### AI Chat-First Experience (All Users)
- Natural language interface for all operations
- Guided conversational forms with validation
- Quick reply suggestions
- Provenance tracking for all AI actions
- Confirm-before-write workflow for all modifications

### Notification System (All Users)
- In-app notifications for relevant events
- Priority-based notification delivery
- Action buttons for quick responses

### Document Management (Based on Permissions)
- AI-powered OCR for scanned documents
- Automatic document classification
- Handwriting recognition
- PDF text extraction

### India Tax Compliance Features (Finance Roles)
- GST treatment and place of supply
- Self-TDS with section and rate configuration
- RCM (Reverse Charge Mechanism) support
- GSTIN validation (15-character)
- HSN/SAC code mapping
- CGST/SGST/IGST tax breakdown
- GSTR-2B/2A reconciliation
- GSTR-3B Table 4 ITC generation

### Audit & Compliance (Based on Permissions)
- Immutable audit logs for all actions
- Complete traceability for every transaction
- Evidence attachment for compliance
- Export capabilities for regulatory reporting

### External Integrations (Admin/Finance Admin)
- Zoho Books sync with timestamp tracking
- Tally Prime integration
- Bank ledger connections
- Sync logs and error tracking

---

## Permission Matrix Summary

| Feature Area | Finance Admin | Finance Approver | Project Owner | Sales/CRM | Leadership | Investor | Platform Admin | Employee |
|--------------|:-------------:|:----------------:|:-------------:|:---------:|:----------:|:--------:|:--------------:|:--------:|
| Dashboard | ✓ | ✓ | ✓ | ✓ | ✓ | - | ✓ | ✓ |
| MIS Dashboard | ✓ | - | - | - | ✓ | - | - | - |
| Create Bills | ✓ | - | ✓ | - | - | - | - | - |
| Create Invoices | ✓ | - | - | ✓ | - | - | - | - |
| Create Journals | ✓ | - | - | - | - | - | - | - |
| Create Payments | ✓ | - | - | - | - | - | - | - |
| Approve Bills | ✓ | ✓ | - | - | - | - | - | - |
| Approve Invoices | ✓ | ✓ | ✓* | - | - | - | - | - |
| Approve Journals | ✓ | ✓ | - | - | - | - | - | - |
| Approve Payments | ✓ | ✓ | - | - | - | - | - | - |
| View Reports | ✓ | ✓ | - | - | ✓ | - | - | - |
| View Statements | ✓ | - | - | - | ✓ | ✓ | - | - |
| Manage Budgets | ✓ | - | - | - | - | - | - | - |
| View Budgets | ✓ | - | ✓* | - | ✓ | - | - | - |
| GST Reconciliation | ✓ | - | - | - | - | - | - | - |
| Period Close | ✓ | - | - | - | - | - | - | - |
| Manage Chart of Accounts | ✓ | - | - | - | - | - | - | - |
| Manage Vendors | ✓ | - | - | - | - | - | - | - |
| Manage Customers | ✓ | - | - | ✓* | - | - | - | - |
| View Audit | ✓ | ✓ | - | - | - | - | ✓ | - |
| Export Audit | ✓ | - | - | - | - | - | ✓ | - |
| Manage RBAC | - | - | - | - | - | - | ✓ | - |
| Manage Users | - | - | - | - | - | - | ✓ | - |
| Manage Integrations | - | - | - | - | - | - | ✓ | - |
| Submit Expenses | - | - | - | - | - | - | - | ✓ |

*\* = Limited to own scope (project/client)*

---

*Document generated: January 2026*
*Platform: FinanceAI - AI Chat-First Accounting Operations Platform*
