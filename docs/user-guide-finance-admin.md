# User Guide: Finance Admin/Controller

Welcome to FinanceAI! As a Finance Admin, you have full access to all accounting operations. This guide will help you navigate the platform effectively.

---

## Getting Started

### Logging In
1. Navigate to the FinanceAI platform
2. Enter your username and password
3. Click "Sign In"

### Your Dashboard
After logging in, you'll see your main dashboard with:
- Key financial metrics (revenue, expenses, net profit)
- Pending approvals requiring your attention
- Recent transactions and activities
- Quick action buttons

---

## Daily Operations

### Managing Accounts Payable (Vendor Bills)

**Creating a New Bill:**
1. Navigate to **Accounts Payable** from the sidebar
2. Click **"New Bill"**
3. Fill in the required fields:
   - Vendor (select from dropdown or create new)
   - Bill number and date
   - Due date
   - Line items with amounts
   - Tax details (GST/TDS if applicable)
4. Attach supporting documents
5. Click **"Save as Draft"** or **"Submit for Approval"**

**Using AI to Create Bills:**
1. Go to the **AI Assistant** (home page)
2. Type: "Create a bill for [vendor name] for [amount]"
3. The AI will guide you through the process with questions
4. Review the AI-drafted bill before confirming

**Bulk Bill Upload:**
1. Navigate to **Accounts Payable** > **Bulk Upload**
2. Drag and drop multiple bill images/PDFs
3. AI will automatically extract:
   - Vendor details and GSTIN
   - Invoice number and dates
   - Line items with HSN/SAC codes
   - Tax breakdown (CGST/SGST/IGST)
4. Review extracted data in the queue
5. Approve or correct each bill before syncing

### Managing Accounts Receivable (Customer Invoices)

**Creating a New Invoice:**
1. Navigate to **Accounts Receivable** from the sidebar
2. Click **"New Invoice"**
3. Select the customer
4. Add line items with descriptions and amounts
5. Apply taxes as needed
6. Choose payment terms
7. Click **"Generate Invoice"**

**Using AI to Create Invoices:**
1. Go to the **AI Assistant**
2. Type: "Create an invoice for [customer] for [services/products]"
3. Follow the guided conversation
4. Confirm the final invoice

### Processing Payments

**Recording a Payment:**
1. Navigate to **Payments** from the sidebar
2. Click **"New Payment"**
3. Select payment type (vendor payment or customer receipt)
4. Enter payment details:
   - Amount
   - Payment method
   - Reference number
   - Date
5. Link to related bills/invoices
6. Submit for approval or post directly

### Journal Entries

**Creating a Journal Entry:**
1. Navigate to **Journal Entries** from the sidebar
2. Click **"New Entry"**
3. Add debit and credit lines (must balance)
4. Add narration/description
5. Attach supporting documents
6. Submit for review

**Journal Workflow:**
- **Draft**: Entry created but not submitted
- **Pending Review**: Awaiting approval
- **Approved**: Approved, ready to post
- **Posted**: Recorded in general ledger
- **Reversed**: Entry has been reversed

---

## Month-End & Period Close

### Running Period Close

1. Navigate to **Period Close** from the sidebar
2. Click **"Start New Close"** or select an existing close cycle
3. Complete the checklist tasks:
   - Reconcile all bank accounts
   - Review pending transactions
   - Accrue expenses
   - Review AR/AP aging
   - Generate trial balance
4. Attach evidence for each task
5. Mark tasks as complete
6. Lock the period when all tasks are done

### Generating Financial Statements

1. Navigate to **Financial Statements** from the sidebar
2. Select statement type:
   - Trial Balance
   - Profit & Loss
   - Balance Sheet
   - Cash Flow Statement
3. Choose the period
4. Click **"Generate"**
5. Review and approve the statement
6. Export as PDF or Excel

---

## GST Compliance (India)

### GST Reconciliation

**Uploading GSTR-2B/2A:**
1. Navigate to **GST Reconciliation** from the sidebar
2. Click **"Upload GSTR Return"**
3. Select return type (GSTR-2B or GSTR-2A)
4. Upload the JSON file from GST portal
5. System will parse and import all invoices

**Running Reconciliation:**
1. Click **"Run Matching"**
2. AI will match GSTR invoices with your books using:
   - Invoice number matching (exact, prefix, or fuzzy)
   - Date tolerance (configurable)
   - Amount tolerance (configurable)
3. Review match results:
   - **Matched**: Automatically paired
   - **Mismatched**: Differences found
   - **Missing in GSTR**: In books but not in GSTR
   - **Missing in Books**: In GSTR but not in books

**Managing ITC Claims:**
1. Review each reconciliation item
2. Set ITC status:
   - Claimed
   - Not Claimed
   - Reversed
   - Ineligible
3. Add remarks for audit trail

**Generating GSTR-3B Table 4:**
1. Click **"Generate Table 4"**
2. System calculates ITC breakdown:
   - Eligible ITC
   - Ineligible ITC
   - Reversed ITC
3. Export for filing

---

## MIS Dashboard & Reporting

### Accessing MIS Dashboard

1. Navigate to **MIS Dashboard** from the sidebar
2. View key metrics:
   - Net Profit Trend
   - Burn Rate & Runway
   - Cash Position
   - DSO (Days Sales Outstanding)
   - DPO (Days Payable Outstanding)

### Understanding Metrics

- **Burn Rate**: Monthly operating expenses
- **Runway**: Cash balance / Burn Rate (months of runway)
- **DSO**: (Receivables / Revenue) × Days - how long to collect payments
- **DPO**: (Payables / Expenses) × Days - how long to pay vendors

### Generating MIS Snapshots

1. Go to the **P&L Trend** tab
2. Click **"Generate Snapshot"**
3. Select year and month
4. System calculates and stores all metrics
5. Historical snapshots build your trend charts

---

## Master Data Management

### Chart of Accounts

1. Navigate to **Chart of Accounts** from the sidebar
2. View account hierarchy by type:
   - Assets
   - Liabilities
   - Equity
   - Revenue
   - Expenses
3. Click **"Add Account"** to create new accounts
4. Set account code, name, type, and parent account

### Managing Vendors

1. Navigate to **Vendors** from the sidebar
2. Click **"Add Vendor"** to create new vendor
3. Enter vendor details:
   - Name and contact information
   - GSTIN (validated automatically)
   - Payment terms
   - Bank details
4. Set default expense accounts

### Managing Customers

1. Navigate to **Customers** from the sidebar
2. Click **"Add Customer"** to create new customer
3. Enter customer details:
   - Name and contact information
   - GSTIN (if applicable)
   - Credit terms
   - Billing address

---

## Using the AI Assistant

### Quick Commands

Try these commands in the AI Assistant:

- "Show me pending approvals"
- "What's our current cash position?"
- "Create a bill for [vendor]"
- "Generate trial balance for [month]"
- "What invoices are overdue?"
- "Show me DSO trend"
- "Run GST reconciliation"

### Confirm-Before-Write

All AI actions require your confirmation:
1. AI drafts the action
2. You review the details
3. Click **"Confirm"** to execute or **"Cancel"** to abort
4. All actions are logged in the audit trail

---

## Audit & Compliance

### Viewing Audit Logs

1. Navigate to **Audit Log** from the sidebar
2. Filter by:
   - Date range
   - User
   - Action type
   - Entity type
3. Click any entry to see full details
4. Export logs for compliance reporting

### Best Practices

- Always attach evidence documents to transactions
- Review audit logs regularly
- Use the AI Assistant for complex queries
- Generate monthly MIS snapshots for trend analysis
- Complete period close checklists before locking periods

---

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl + K` | Open AI Assistant |
| `Ctrl + N` | New transaction |
| `Ctrl + S` | Save current form |
| `Esc` | Close modal/dialog |

---

## Getting Help

- Use the AI Assistant for questions about features
- Check the audit log if something seems wrong
- Contact your Platform Admin for access issues

---

*FinanceAI - AI Chat-First Accounting Operations Platform*
