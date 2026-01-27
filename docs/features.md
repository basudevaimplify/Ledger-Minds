# FinanceAI Feature Documentation

This document provides comprehensive documentation for all platform features, including functionality, workflows, and business rules.

---

## Table of Contents

1. [AI Chat-First Interface](#ai-chat-first-interface)
2. [Dashboard & MIS Analytics](#dashboard--mis-analytics)
3. [Accounts Payable](#accounts-payable)
4. [Accounts Receivable](#accounts-receivable)
5. [Journal Entries](#journal-entries)
6. [Payments](#payments)
7. [GST Compliance](#gst-compliance)
8. [Financial Statements](#financial-statements)
9. [Master Data Management](#master-data-management)
10. [Period Close](#period-close)
11. [Audit Trail](#audit-trail)
12. [User Management](#user-management)
13. [Document Management](#document-management)
14. [Notifications](#notifications)
15. [External Integrations](#external-integrations)

---

## AI Chat-First Interface

### Overview

The AI Chat Assistant is the primary interface for interacting with FinanceAI. Users can perform accounting operations using natural language commands instead of navigating through menus.

### Capabilities

| Category | Example Commands |
|----------|-----------------|
| Queries | "What is my current cash balance?" |
| | "Show me overdue invoices" |
| | "How much do we owe vendor XYZ?" |
| Actions | "Create a bill for ABC Corp for Rs. 50,000" |
| | "Generate invoice for customer DEF" |
| | "Record payment of Rs. 25,000 against invoice #INV-001" |
| Reports | "Show me this month's P&L" |
| | "Generate trial balance for Q4" |
| | "What's our DSO trend?" |

### Confirm-Before-Write Pattern

All AI-initiated actions require explicit user confirmation:

```
User: "Create a vendor bill for Tech Solutions, Rs. 15,000"

AI: "I'll create a vendor bill with the following details:
     - Vendor: Tech Solutions
     - Amount: Rs. 15,000
     - Due Date: [30 days from today]
     
     Please confirm to proceed."

[Confirm] [Cancel] [Edit]
```

### Provenance Tracking

Every AI-assisted action includes:
- Timestamp of request
- Original user prompt
- AI interpretation
- Human confirmation status
- Audit log entry

---

## Dashboard & MIS Analytics

### Key Performance Indicators

| KPI | Description | Calculation |
|-----|-------------|-------------|
| Cash Position | Total cash across all bank accounts | Sum of bank account balances |
| Accounts Receivable | Outstanding customer invoices | Sum of unpaid invoice amounts |
| Accounts Payable | Outstanding vendor bills | Sum of unpaid bill amounts |
| Net Revenue | Current period revenue | Total revenue - returns/discounts |

### MIS Dashboard Components

#### 1. Net Profit Trend
- Monthly P&L visibility for the past 12 months
- Variance analysis (month-over-month, year-over-year)
- Visual trend indicators

#### 2. Burn Rate & Runway
- **Burn Rate**: Average monthly operating expenses
- **Runway**: Months of operation at current burn rate
- Calculation: Cash Position / Monthly Burn Rate

#### 3. Receivables Aging
| Bucket | Range |
|--------|-------|
| Current | 0-30 days |
| 31-60 | 31-60 days |
| 61-90 | 61-90 days |
| 90+ | Over 90 days |

**DSO (Days Sales Outstanding)**:
```
DSO = (Average Accounts Receivable / Net Credit Sales) × 365
```

#### 4. Payables Aging
Similar buckets to receivables.

**DPO (Days Payable Outstanding)**:
```
DPO = (Average Accounts Payable / Cost of Goods Sold) × 365
```

#### 5. Expense Breakdown
- Pie chart of expense categories
- Percentage of total expenses
- Trend vs. previous period

### Refresh & Export
- Auto-refresh every 5 minutes
- Manual refresh available
- Export to Excel/PDF

---

## Accounts Payable

### Vendor Bill Lifecycle

```
┌─────────┐    ┌─────────────────┐    ┌──────────┐    ┌────────┐
│  Draft  │───▶│ Pending Approval│───▶│ Approved │───▶│  Paid  │
└─────────┘    └─────────────────┘    └──────────┘    └────────┘
     │                 │                    │
     ▼                 ▼                    │
┌─────────────────────────────────────┐     │
│           Cancelled                  │◀────┘
└─────────────────────────────────────┘
```

### Bill Creation

#### Manual Entry
1. Select vendor from dropdown
2. Enter bill number (unique per vendor)
3. Set bill date and due date
4. Add line items with:
   - Description
   - HSN/SAC code
   - Quantity and rate
   - Tax rates (CGST/SGST or IGST)
   - Ledger account mapping

#### AI Bulk Upload
1. Drag and drop multiple PDFs/images
2. AI extracts:
   - Vendor details and GSTIN
   - Invoice number and dates
   - Line items with codes
   - Tax breakdown
3. Review extracted data
4. Approve or correct
5. Bills created automatically

#### Excel Import
1. Download template
2. Fill in bill data
3. Upload completed file
4. System validates and imports

### GST Fields (India)

| Field | Description | Options |
|-------|-------------|---------|
| GST Treatment | Tax treatment type | Registered, Unregistered, SEZ, etc. |
| Place of Supply | State where supply is made | State list |
| Self-TDS | Applicable TDS deduction | Yes/No |
| TDS Section | TDS section code | 194C, 194J, etc. |
| TDS Rate | Percentage to deduct | 1%, 2%, 10%, etc. |
| RCM | Reverse Charge Mechanism | Yes/No |

### Approval Workflow

**Thresholds**:
- Below Rs. 10,000: Auto-approve (if configured)
- Rs. 10,000 - Rs. 1,00,000: Single approver
- Above Rs. 1,00,000: Multi-level approval

**Actions**:
- **Approve**: Moves to Approved status
- **Reject**: Returns to Draft with comments
- **Request Info**: Holds for additional information

### Payment Processing

Once approved, bills can be paid:
1. Individual payment
2. Batch payment for multiple bills
3. Partial payment (tracks balance)

---

## Accounts Receivable

### Invoice Lifecycle

```
┌─────────┐    ┌─────────────────┐    ┌──────────┐    ┌────────┐
│  Draft  │───▶│ Pending Approval│───▶│  Sent    │───▶│  Paid  │
└─────────┘    └─────────────────┘    └──────────┘    └────────┘
     │                 │                    │              │
     ▼                 ▼                    ▼              ▼
┌─────────────────────────────────────────────────────────────┐
│                      Cancelled / Void                        │
└─────────────────────────────────────────────────────────────┘
```

### Invoice Creation

1. Select customer
2. Enter invoice details:
   - Invoice number (auto-generated or manual)
   - Invoice date and due date
   - Payment terms
3. Add line items:
   - Product/service description
   - HSN/SAC code
   - Quantity and rate
   - Applicable GST
4. Add terms and notes
5. Save or submit for approval

### Invoice Actions

| Action | Description |
|--------|-------------|
| Send | Email invoice to customer |
| Print | Generate PDF for printing |
| Record Payment | Log received payment |
| Void | Cancel invoice (creates reversal) |
| Duplicate | Create copy for new invoice |

### Payment Recording

When payment is received:
1. Select invoice(s)
2. Enter payment amount
3. Select payment method (Bank, Cash, UPI, etc.)
4. Enter reference number
5. Record payment

Supports:
- Full payment
- Partial payment
- Over-payment (creates credit)
- Payment against multiple invoices

---

## Journal Entries

### Journal Types

| Type | Purpose |
|------|---------|
| Standard | Regular accounting entries |
| Adjusting | Period-end adjustments |
| Reversing | Auto-reverse next period |
| Closing | Year-end closing entries |

### Journal Workflow

```
┌─────────┐    ┌────────────────┐    ┌──────────┐    ┌────────┐
│  Draft  │───▶│ Pending Review │───▶│ Approved │───▶│ Posted │
└─────────┘    └────────────────┘    └──────────┘    └────────┘
                                                          │
                                                          ▼
                                                     ┌──────────┐
                                                     │ Reversed │
                                                     └──────────┘
```

### Business Rules

1. **Balanced Entry**: Total debits must equal total credits
2. **Valid Accounts**: Only active chart of accounts
3. **Period Lock**: Cannot post to closed periods
4. **Audit Trail**: Every change logged

### Journal Entry Structure

```
Journal Header:
- Journal Number (auto-generated)
- Date
- Description
- Reference
- Status

Journal Lines (minimum 2):
- Account
- Debit Amount OR Credit Amount
- Description
- Dimensions (project, department, etc.)
```

### Reversal Process

1. Select posted journal
2. Click "Reverse"
3. Select reversal date
4. System creates mirror entry
5. Original marked as "Reversed"

---

## Payments

### Payment Types

| Type | Direction | Purpose |
|------|-----------|---------|
| Vendor Payment | Outgoing | Pay vendor bills |
| Customer Receipt | Incoming | Receive customer payments |
| Expense Payment | Outgoing | Direct expense payments |
| Transfer | Internal | Inter-account transfers |

### Payment Workflow

```
┌─────────┐    ┌─────────────────┐    ┌───────────┐    ┌───────────┐
│  Draft  │───▶│ Pending Approval│───▶│ Approved  │───▶│ Completed │
└─────────┘    └─────────────────┘    └───────────┘    └───────────┘
                      │                      │
                      ▼                      ▼
                ┌──────────┐           ┌───────────┐
                │ Rejected │           │  Failed   │
                └──────────┘           └───────────┘
```

### Payment Methods

- Bank Transfer
- UPI
- NEFT/RTGS
- Cheque
- Cash
- Credit Card

### Batch Payments

1. Select multiple approved bills
2. Review payment list
3. Set payment date
4. Select bank account
5. Generate payment batch
6. Export for bank upload

---

## GST Compliance

### GSTR-2B/2A Upload

#### Upload Process
1. Download JSON from GST portal
2. Upload to FinanceAI
3. System parses invoices
4. Validates GSTIN format
5. Stores for reconciliation

#### Parsed Data
- Supplier GSTIN and name
- Invoice number and date
- Invoice type (B2B, CDNR)
- Taxable value
- CGST, SGST, IGST amounts
- Place of supply

### GST Reconciliation

#### Matching Engine

Uses AI-powered fuzzy matching with configurable tolerances:

| Parameter | Options | Default |
|-----------|---------|---------|
| Invoice Number | Exact, Prefix, Fuzzy | Fuzzy |
| Date Tolerance | 0-30 days | 7 days |
| Amount Tolerance | 0-5% | 1% |

#### Match Statuses

| Status | Description |
|--------|-------------|
| Matched | GSTR and books match within tolerance |
| Mismatched | Found in both but values differ |
| Missing in GSTR | In books but not in GSTR |
| Missing in Books | In GSTR but not in books |

#### Matching Algorithm

```
1. Exact match on supplier GSTIN
2. Fuzzy match on invoice number (Levenshtein distance)
3. Date within tolerance window
4. Amount within percentage tolerance
5. Calculate overall match score (0-100)
6. Apply threshold (default 80%) for match decision
```

### ITC Claim Management

#### ITC Statuses

| Status | Description |
|--------|-------------|
| Not Claimed | Eligible but not yet claimed |
| Claimed | Included in GSTR-3B |
| Reversed | Previously claimed, now reversed |
| Ineligible | Not eligible for ITC |
| Deferred | Deferred to future period |

#### ITC Actions

| Action | Result |
|--------|--------|
| Claim | Move to Claimed, include in Table 4 |
| Defer | Move to next period |
| Reject | Mark as Ineligible |
| Reverse | Create reversal entry |

### GSTR-3B Table 4 Generation

Automatically generates Table 4 (Eligible ITC) with:

| Row | Description |
|-----|-------------|
| 4(A)(1) | ITC from registered suppliers |
| 4(A)(2) | ITC from imports |
| 4(A)(3) | ITC on reverse charge |
| 4(B)(1) | Ineligible ITC (Section 17(5)) |
| 4(B)(2) | Ineligible ITC (Others) |
| 4(C) | ITC reversed (Rule 42/43) |
| 4(D) | Ineligible ITC (Rule 38A) |

---

## Financial Statements

### Trial Balance

- List of all accounts with balances
- Debit and credit columns
- Account hierarchy view
- Drilldown to transactions
- Date range filtering

### Profit & Loss Statement

```
Revenue
├── Sales Revenue
├── Service Revenue
└── Other Income
────────────────────
Gross Revenue

Less: Cost of Goods Sold
├── Direct Materials
├── Direct Labor
└── Manufacturing Overhead
────────────────────
Gross Profit

Less: Operating Expenses
├── Salaries & Wages
├── Rent & Utilities
├── Marketing
├── Administrative
└── Depreciation
────────────────────
Operating Profit (EBIT)

Less: Interest Expense
────────────────────
Profit Before Tax

Less: Income Tax
────────────────────
Net Profit
```

### Balance Sheet

```
ASSETS
Current Assets
├── Cash & Bank
├── Accounts Receivable
├── Inventory
└── Prepaid Expenses

Non-Current Assets
├── Property & Equipment
├── Intangible Assets
└── Investments

TOTAL ASSETS

LIABILITIES
Current Liabilities
├── Accounts Payable
├── Short-term Loans
├── Accrued Expenses
└── Current Tax Payable

Non-Current Liabilities
├── Long-term Loans
├── Deferred Tax
└── Other Liabilities

TOTAL LIABILITIES

EQUITY
├── Share Capital
├── Retained Earnings
└── Reserves

TOTAL LIABILITIES + EQUITY
```

### Cash Flow Statement

```
Operating Activities
├── Net Income
├── Adjustments for Non-cash Items
└── Changes in Working Capital
────────────────────
Net Cash from Operations

Investing Activities
├── Purchase of Fixed Assets
├── Sale of Investments
└── Other Investing Activities
────────────────────
Net Cash from Investing

Financing Activities
├── Proceeds from Loans
├── Repayment of Loans
├── Dividends Paid
└── Share Issuance
────────────────────
Net Cash from Financing

Net Change in Cash
Opening Cash Balance
────────────────────
Closing Cash Balance
```

### Statement Features

- **Period Comparison**: Current vs. previous period
- **Variance Analysis**: Actual vs. budget
- **Drilldown**: Click amounts to see transactions
- **Version Control**: Track statement revisions
- **Publish Workflow**: Draft → Review → Published

---

## Master Data Management

### Chart of Accounts

#### Account Structure
```
Account Code | Account Name | Type | Sub-Type
1000         | Cash & Bank  | Asset | Current
1001         | ├── Cash     | Asset | Current
1002         | └── Bank     | Asset | Current
2000         | Liabilities  | Liability | -
3000         | Equity       | Equity | -
4000         | Revenue      | Revenue | -
5000         | Expenses     | Expense | -
```

#### Account Types
- Asset
- Liability
- Equity
- Revenue
- Expense

#### Account Properties
- Code (unique, hierarchical)
- Name
- Type and Sub-Type
- Parent Account (for hierarchy)
- Currency
- Is Active flag
- Opening Balance

### Customers

| Field | Description |
|-------|-------------|
| Name | Customer name |
| GSTIN | 15-character GST number |
| PAN | 10-character PAN |
| Billing Address | Primary address |
| Shipping Address | Delivery address |
| Email | Contact email |
| Phone | Contact number |
| Payment Terms | Default payment days |
| Credit Limit | Maximum credit allowed |

### Vendors

| Field | Description |
|-------|-------------|
| Name | Vendor name |
| GSTIN | 15-character GST number |
| PAN | 10-character PAN |
| Address | Vendor address |
| Email | Contact email |
| Phone | Contact number |
| Payment Terms | Default payment days |
| TDS Applicable | Default TDS section |
| Bank Details | For payments |

---

## Period Close

### Close Cycle Management

```
┌─────────┐    ┌────────────┐    ┌──────────┐    ┌────────┐
│  Open   │───▶│ In Progress│───▶│  Review  │───▶│ Closed │
└─────────┘    └────────────┘    └──────────┘    └────────┘
```

### Close Tasks

| Task | Description | Owner |
|------|-------------|-------|
| Bank Reconciliation | Reconcile all bank accounts | Finance Admin |
| AP Cutoff | Ensure all bills recorded | Finance Admin |
| AR Cutoff | Ensure all invoices recorded | Finance Admin |
| Accruals | Record accrued expenses | Finance Admin |
| Prepayments | Adjust prepaid expenses | Finance Admin |
| Depreciation | Run depreciation entries | Finance Admin |
| GST Filing | Complete GST returns | Finance Admin |
| Review | Management review | Finance Approver |

### Task Templates

Pre-configured checklists for:
- Monthly Close
- Quarterly Close
- Year-End Close
- GST Period Close

### Evidence Attachment

Each close task can have:
- Supporting documents
- Screenshots
- Reconciliation reports
- Sign-off comments

### Period Lock

Once closed:
- No new transactions allowed
- Cannot modify existing entries
- Reversals only (creates new period entry)

---

## Audit Trail

### Logged Events

| Category | Events |
|----------|--------|
| Authentication | Login, Logout, Failed attempts |
| Transactions | Create, Update, Delete, Approve |
| Master Data | Customer, Vendor, COA changes |
| Settings | Configuration changes |
| User Management | Create, Update, Deactivate users |
| Reports | Generate, Export |

### Audit Log Entry

```json
{
  "id": 12345,
  "timestamp": "2024-01-15T10:30:45Z",
  "userId": 1,
  "userName": "admin",
  "action": "approve",
  "entity": "vendor_bill",
  "entityId": 567,
  "details": {
    "billNumber": "BILL-2024-001",
    "amount": 15000,
    "previousStatus": "pending_approval",
    "newStatus": "approved"
  },
  "ipAddress": "192.168.1.100",
  "userAgent": "Mozilla/5.0..."
}
```

### Immutability

- No edit or delete of audit logs
- Stored with timestamp and user
- Cryptographic integrity (optional)

### Audit Features

- Filter by date range
- Filter by user
- Filter by action type
- Filter by entity
- Export to CSV/PDF
- Compliance reporting

---

## User Management

### User Lifecycle

```
┌──────────┐    ┌────────┐    ┌─────────────┐    ┌─────────────┐
│ Invited  │───▶│ Active │───▶│ Deactivated │───▶│  Deleted    │
└──────────┘    └────────┘    └─────────────┘    └─────────────┘
```

### Role Assignment

| Role | Permissions Summary |
|------|---------------------|
| Finance Admin | Full accounting access |
| Finance Approver | Approve transactions |
| Project Owner | Project expenses, budgets |
| Sales/CRM Owner | Customer invoicing |
| Leadership | Read-only dashboards |
| Investor | Published statements |
| Platform Admin | User management, settings |
| Employee | Expense submission |

### User Properties

- Username (unique)
- Email
- First Name, Last Name
- Role
- Status (Active/Inactive)
- Last Login
- Password (hashed)

---

## Document Management

### Document Types

- Vendor Bills
- Customer Invoices
- Receipts
- Contracts
- Bank Statements
- GST Returns
- Supporting Evidence

### Document Processing

#### Upload
1. Drag and drop files
2. Or click to browse
3. Supported: PDF, JPEG, PNG, GIF
4. Max size: 10 MB per file

#### AI Classification
System automatically:
1. Detects document type
2. Extracts key data
3. Suggests entity linking
4. Flags duplicates

#### OCR Capabilities
- Printed text extraction
- Handwritten text (limited)
- Table detection
- Multi-page processing

### Document Storage

- Files stored in `/uploads` directory
- Hash-based deduplication
- Original preserved
- Linked to transactions

---

## Notifications

### Notification Types

| Type | Priority | Example |
|------|----------|---------|
| Approval | High | Bill pending your approval |
| Deadline | High | GST filing due in 3 days |
| Overdue | High | Invoice #123 overdue |
| Reminder | Medium | Pending close task |
| Info | Low | Report generated |

### Delivery Channels

- In-app notifications
- Email (configurable)
- Dashboard alerts

### Notification Settings

Users can configure:
- Which notifications to receive
- Email preferences
- Digest frequency

---

## External Integrations

### Zoho Books

| Sync Type | Data |
|-----------|------|
| Import | Vendors, Customers, Invoices, Bills |
| Export | Journals, Payments |

### Tally Prime

| Sync Type | Data |
|-----------|------|
| Import | Masters, Vouchers |
| Export | Journals, Ledger entries |

### Integration Status

- Last sync timestamp
- Sync status (Success/Failed)
- Error logs
- Manual sync trigger

### Configuration

1. Enter API credentials
2. Map accounts between systems
3. Configure sync frequency
4. Enable/disable specific entities

---

*FinanceAI Feature Documentation v1.0*
