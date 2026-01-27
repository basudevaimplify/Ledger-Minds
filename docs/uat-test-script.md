# FinanceAI UAT Test Script

This document provides step-by-step User Acceptance Testing (UAT) scripts for validating all platform features. Each test case includes prerequisites, steps, and expected results.

---

## Test Environment Setup

### Demo User Credentials

All demo users use the password: **Demo123!**

| Username | Role | Key Permissions |
|----------|------|-----------------|
| admin | Finance Admin | Full accounting operations, GST, statements |
| approver | Finance Approver | Approve transactions, view dashboards |
| projectowner | Project Owner | Project expenses, budget monitoring |
| sales | Sales/CRM Owner | Customer invoicing, AR management |
| leader | Leadership | Executive dashboards, read-only access |
| demo_investor | Investor | Published statements only |
| platformadmin | Platform Admin | User management, system configuration |
| demo_employee | Employee | Expense submission |

### Application URL
Access the application at: `https://[your-replit-url].replit.app`

---

## UAT Test Cases

### Section 1: Authentication & Authorization

#### UAT-1.1: Login Flow
**Objective**: Verify login functionality works correctly

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Navigate to login page | Login form displayed with username and password fields |
| 2 | Enter username: `admin` | Username field accepts input |
| 3 | Enter password: `Demo123!` | Password field accepts input (masked) |
| 4 | Click "Sign In" button | Redirected to Dashboard, user menu shows "admin" |

#### UAT-1.2: Permission-Based Navigation
**Objective**: Verify sidebar shows only permitted menu items

| User | Should See | Should NOT See |
|------|------------|----------------|
| admin | All menu items | - |
| approver | Dashboard, AP, AR, Journals, Payments | GST Reconciliation actions, user management |
| demo_investor | Dashboard, Statements | AP, AR, Journals, Payments, Settings |
| demo_employee | Dashboard, Expenses | Most other modules |

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Login as `approver` | Dashboard displayed |
| 2 | Check sidebar navigation | Only permitted modules visible |
| 3 | Logout and login as `demo_investor` | Limited menu options shown |
| 4 | Attempt direct URL access to `/accounts-payable` | Access denied or redirected |

#### UAT-1.3: Logout
**Objective**: Verify logout clears session

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Login as any user | Successfully logged in |
| 2 | Click user menu | Dropdown appears |
| 3 | Click "Logout" | Redirected to login page |
| 4 | Use browser back button | Cannot access protected pages |

---

### Section 2: Dashboard & MIS

#### UAT-2.1: Dashboard KPIs
**Objective**: Verify dashboard displays key metrics

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Login as `admin` | Dashboard loads |
| 2 | Verify KPI cards displayed | Cash Position, Receivables, Payables, Revenue visible |
| 3 | Check values are formatted | Currency amounts show proper formatting |
| 4 | Verify trend indicators | Up/down arrows show movement direction |

#### UAT-2.2: MIS Dashboard
**Objective**: Verify MIS analytics display correctly

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Navigate to Dashboard | MIS section visible |
| 2 | Check Net Profit Trend | Chart displays monthly data |
| 3 | Verify Burn Rate/Runway | Calculated values shown |
| 4 | Check DSO/DPO metrics | Days values displayed |
| 5 | Verify Expense Breakdown | Category percentages shown |

---

### Section 3: Accounts Payable (Vendor Bills)

#### UAT-3.1: View Vendor Bills
**Objective**: Verify bill listing functionality

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Login as `admin` | Dashboard loads |
| 2 | Navigate to "Accounts Payable" | Bill list displayed |
| 3 | Verify columns visible | Bill #, Vendor, Amount, Due Date, Status shown |
| 4 | Check status badges | Color-coded status indicators |

#### UAT-3.2: Create Vendor Bill
**Objective**: Verify bill creation workflow

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Click "Create Bill" button | Bill form opens |
| 2 | Select vendor from dropdown | Vendor populated |
| 3 | Enter bill number: `BILL-TEST-001` | Field accepts input |
| 4 | Enter amount: `10000` | Amount field accepts number |
| 5 | Select due date | Date picker works |
| 6 | Add line items | Line items grid functional |
| 7 | Click "Save as Draft" | Bill saved with "Draft" status |
| 8 | Verify in bill list | New bill appears in list |

#### UAT-3.3: Bulk Upload Bills
**Objective**: Verify AI-powered bulk upload

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Click "Bulk Upload" button | Upload dialog opens |
| 2 | Drag and drop PDF/image files | Files queued for upload |
| 3 | Click "Upload" | Processing begins |
| 4 | Wait for AI extraction | Extracted data shown in review queue |
| 5 | Verify extracted fields | Vendor, GSTIN, amounts, line items populated |
| 6 | Review and approve | Bills created from extracted data |

#### UAT-3.4: Approval Workflow
**Objective**: Verify bill approval process

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | As `admin`, create bill and submit for approval | Bill status changes to "Pending Approval" |
| 2 | Login as `approver` | Dashboard shows pending approval count |
| 3 | Navigate to Accounts Payable | Pending bills visible |
| 4 | Click on pending bill | Bill details displayed |
| 5 | Click "Approve" | Confirmation dialog appears |
| 6 | Confirm approval | Bill status changes to "Approved" |

---

### Section 4: Accounts Receivable (Invoices)

#### UAT-4.1: View Customer Invoices
**Objective**: Verify invoice listing

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Navigate to "Accounts Receivable" | Invoice list displayed |
| 2 | Verify columns | Invoice #, Customer, Amount, Due Date, Status |
| 3 | Check aging indicators | Overdue invoices highlighted |

#### UAT-4.2: Create Invoice
**Objective**: Verify invoice creation

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Click "Create Invoice" | Invoice form opens |
| 2 | Select customer | Customer dropdown works |
| 3 | Enter invoice details | All fields accept input |
| 4 | Add line items with GST | Tax calculations automatic |
| 5 | Save invoice | Invoice created successfully |

#### UAT-4.3: Record Payment
**Objective**: Verify payment recording against invoice

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Open existing invoice | Invoice details shown |
| 2 | Click "Record Payment" | Payment form opens |
| 3 | Enter payment amount | Amount validated |
| 4 | Select payment method | Dropdown options available |
| 5 | Submit payment | Payment recorded, balance updated |

---

### Section 5: Journal Entries

#### UAT-5.1: Create Journal Entry
**Objective**: Verify journal entry creation

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Navigate to "Journals" | Journal list displayed |
| 2 | Click "Create Journal" | Journal form opens |
| 3 | Enter description | Field accepts text |
| 4 | Add debit line | Account, amount entered |
| 5 | Add credit line | Account, amount entered |
| 6 | Verify balance check | Debits must equal Credits |
| 7 | Save as draft | Journal created in Draft status |

#### UAT-5.2: Journal Workflow
**Objective**: Verify journal status progression

| Status Flow | Action Required |
|-------------|-----------------|
| Draft | Edit, Submit for Review |
| Pending Review | Approve or Reject |
| Approved | Post to ledger |
| Posted | Can reverse only |
| Reversed | Read-only |

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Submit draft journal | Status changes to "Pending Review" |
| 2 | Login as approver | Journal visible in pending list |
| 3 | Approve journal | Status changes to "Approved" |
| 4 | Post journal | Status changes to "Posted" |
| 5 | Reverse posted journal | Reversing entry created |

---

### Section 6: GST Reconciliation (India Compliance)

#### UAT-6.1: Upload GSTR-2B
**Objective**: Verify GST return upload

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Login as `admin` | Dashboard loads |
| 2 | Navigate to "GST Reconciliation" | Module loads |
| 3 | Click "Upload GSTR-2B" | Upload dialog opens |
| 4 | Select JSON file from GST portal | File accepted |
| 5 | Click Upload | Processing begins |
| 6 | Verify parsed invoices | Invoice list populated |

#### UAT-6.2: Run Reconciliation
**Objective**: Verify AI matching engine

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Click "Run Reconciliation" | Matching process starts |
| 2 | Wait for completion | Match results displayed |
| 3 | Verify match statuses | Matched, Mismatched, Missing categories shown |
| 4 | Check match details | Variance amounts calculated |

#### UAT-6.3: ITC Claim Management
**Objective**: Verify ITC claim workflow

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | View matched invoices | ITC status column visible |
| 2 | Select invoice for ITC claim | Checkbox or action available |
| 3 | Click "Claim ITC" | Status changes to "Claimed" |
| 4 | Defer ITC on another invoice | Status changes to "Deferred" |

#### UAT-6.4: Generate GSTR-3B Table 4
**Objective**: Verify Table 4 generation

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Click "Generate Table 4" | Report generated |
| 2 | Verify eligible ITC | CGST, SGST, IGST breakdown shown |
| 3 | Check ineligible/reversed ITC | Categories properly classified |
| 4 | Export report | Download available |

---

### Section 7: Financial Statements

#### UAT-7.1: Trial Balance
**Objective**: Verify trial balance generation

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Navigate to "Statements" | Statement options shown |
| 2 | Select "Trial Balance" | Trial balance loads |
| 3 | Verify accounts listed | Chart of accounts displayed |
| 4 | Check debit/credit totals | Totals balance (equal) |
| 5 | Click on account | Drilldown to transactions |

#### UAT-7.2: Profit & Loss Statement
**Objective**: Verify P&L generation

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Select "Profit & Loss" | P&L statement loads |
| 2 | Select date range | Period filter applied |
| 3 | Verify revenue section | Income accounts grouped |
| 4 | Verify expense section | Expense accounts grouped |
| 5 | Check net income calculation | Revenue minus expenses |

#### UAT-7.3: Balance Sheet
**Objective**: Verify balance sheet generation

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Select "Balance Sheet" | Balance sheet loads |
| 2 | Verify Assets section | Current, fixed assets shown |
| 3 | Verify Liabilities section | Current, long-term shown |
| 4 | Verify Equity section | Retained earnings included |
| 5 | Check equation | Assets = Liabilities + Equity |

---

### Section 8: Master Data Management

#### UAT-8.1: Chart of Accounts
**Objective**: Verify COA management

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Navigate to "Chart of Accounts" | Account list displayed |
| 2 | Click "Add Account" | Form opens |
| 3 | Enter account details | Code, name, type accepted |
| 4 | Save account | Account added to list |
| 5 | Edit existing account | Edit form populates |
| 6 | Toggle active/inactive | Status updates |

#### UAT-8.2: Customers
**Objective**: Verify customer management

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Navigate to "Customers" | Customer list shown |
| 2 | Add new customer | Form accepts all fields |
| 3 | Enter GSTIN (15 chars) | Validation enforced |
| 4 | Save customer | Customer created |

#### UAT-8.3: Vendors
**Objective**: Verify vendor management

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Navigate to "Vendors" | Vendor list shown |
| 2 | Add new vendor | Form opens |
| 3 | Enter vendor details with GSTIN | All fields validated |
| 4 | Save vendor | Vendor created |

---

### Section 9: Audit Trail

#### UAT-9.1: View Audit Logs
**Objective**: Verify audit log visibility

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Login as `admin` or `platformadmin` | Access granted |
| 2 | Navigate to "Audit Log" | Log entries displayed |
| 3 | Verify log columns | Timestamp, User, Action, Entity, Details |
| 4 | Filter by date range | Results filtered |
| 5 | Filter by action type | Results filtered |
| 6 | Export logs | Download available |

#### UAT-9.2: Audit Log Immutability
**Objective**: Verify logs cannot be modified

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | View any audit log entry | Entry displayed read-only |
| 2 | Attempt to edit | No edit option available |
| 3 | Attempt to delete | No delete option available |

---

### Section 10: User Management (Platform Admin)

#### UAT-10.1: View Users
**Objective**: Verify user listing

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Login as `platformadmin` | Dashboard loads |
| 2 | Navigate to "Settings" | User Management section visible |
| 3 | Verify user table | All users listed with roles |

#### UAT-10.2: Create User
**Objective**: Verify user creation

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Click "Add User" | User form opens |
| 2 | Enter username, email | Fields validated |
| 3 | Enter password | Password requirements shown |
| 4 | Select role | Role dropdown works |
| 5 | Save user | User created successfully |
| 6 | New user can login | Credentials work |

#### UAT-10.3: Role Management
**Objective**: Verify role visibility

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | View Role Management section | All 8 roles displayed |
| 2 | Check user counts | Users per role shown |
| 3 | View role permissions | Permission list visible |

---

### Section 11: AI Chat Assistant

#### UAT-11.1: Basic Chat Interaction
**Objective**: Verify AI assistant responds

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Click AI chat icon | Chat panel opens |
| 2 | Type: "What is my current cash balance?" | AI responds with data |
| 3 | Type: "Show pending invoices" | AI lists pending items |

#### UAT-11.2: Action Confirmation
**Objective**: Verify confirm-before-write pattern

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Ask: "Create a new vendor called Test Corp" | AI drafts action |
| 2 | Review AI proposal | Details shown for confirmation |
| 3 | Click "Confirm" | Action executed |
| 4 | Click "Cancel" on another request | Action cancelled |

---

### Section 12: Cross-Persona Workflows

#### UAT-12.1: Procure-to-Pay (P2P)
**Objective**: Verify end-to-end P2P process

| Step | User | Action | Expected Result |
|------|------|--------|-----------------|
| 1 | admin | Create vendor bill | Bill in Draft |
| 2 | admin | Submit for approval | Status: Pending Approval |
| 3 | approver | Approve bill | Status: Approved |
| 4 | admin | Create payment | Payment linked to bill |
| 5 | approver | Approve payment | Payment executed |
| 6 | - | Verify ledger | Entries posted correctly |

#### UAT-12.2: Order-to-Cash (O2C)
**Objective**: Verify end-to-end O2C process

| Step | User | Action | Expected Result |
|------|------|--------|-----------------|
| 1 | sales | Create customer invoice | Invoice in Draft |
| 2 | sales | Submit invoice | Status: Pending Approval |
| 3 | approver | Approve invoice | Status: Approved |
| 4 | admin | Record payment | Payment applied |
| 5 | - | Verify receivables | Balance updated |

---

## Defect Reporting Template

When reporting issues found during UAT, use this format:

```
Defect ID: UAT-DEFECT-XXX
Test Case: [Reference test case ID]
Severity: Critical / High / Medium / Low
Summary: [One line description]
Steps to Reproduce:
1. 
2. 
3. 
Expected Result: 
Actual Result: 
Screenshots: [Attach if applicable]
Browser/Device: 
Tester: 
Date: 
```

---

## UAT Sign-Off

### Tester Information
- Name: _________________
- Role: _________________
- Date: _________________

### Test Summary
| Section | Total Tests | Passed | Failed | Blocked |
|---------|-------------|--------|--------|---------|
| Authentication | | | | |
| Dashboard & MIS | | | | |
| Accounts Payable | | | | |
| Accounts Receivable | | | | |
| Journal Entries | | | | |
| GST Reconciliation | | | | |
| Financial Statements | | | | |
| Master Data | | | | |
| Audit Trail | | | | |
| User Management | | | | |
| AI Chat Assistant | | | | |
| Cross-Persona | | | | |
| **TOTAL** | | | | |

### Sign-Off
- [ ] All critical tests passed
- [ ] All high-priority defects resolved
- [ ] Application ready for production

Signature: _________________ Date: _________________

---

*FinanceAI UAT Test Script v1.0*
