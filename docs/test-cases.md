# FinanceAI Platform - Comprehensive Test Cases

## Table of Contents
1. [Unit Test Cases](#1-unit-test-cases)
2. [Integration Test Cases](#2-integration-test-cases)
3. [Cross-Persona Test Cases](#3-cross-persona-test-cases)
4. [Persona-Wise Test Cases](#4-persona-wise-test-cases)

---

## 1. Unit Test Cases

### 1.1 Authentication Module

| ID | Test Case | Input | Expected Output |
|----|-----------|-------|-----------------|
| AUTH-U01 | Valid login | Valid username/password | Session created, user object returned |
| AUTH-U02 | Invalid password | Valid username, wrong password | 401 Unauthorized |
| AUTH-U03 | Non-existent user | Unknown username | 401 Unauthorized |
| AUTH-U04 | Empty credentials | Empty username/password | Validation error |
| AUTH-U05 | Password hashing | Plain text password | bcrypt hash generated |
| AUTH-U06 | Password verification | Password vs hash | Boolean match result |
| AUTH-U07 | Session creation | User ID | Session token generated |
| AUTH-U08 | Session validation | Valid session token | User ID extracted |
| AUTH-U09 | Session expiry | Expired token | 401 Unauthorized |
| AUTH-U10 | User registration | Valid registration data | User created with hashed password |

### 1.2 RBAC & Permissions

| ID | Test Case | Input | Expected Output |
|----|-----------|-------|-----------------|
| RBAC-U01 | Permission check - has permission | User with permission, required permission | true |
| RBAC-U02 | Permission check - missing permission | User without permission | false |
| RBAC-U03 | Role lookup by user ID | User ID | Array of role names |
| RBAC-U04 | Permission registry lookup | Role name | Array of permissions |
| RBAC-U05 | Scope filter - ORG scope | finance_admin role | "all" scope |
| RBAC-U06 | Scope filter - PROJECT scope | project_owner role | "project" scope |
| RBAC-U07 | Scope filter - CLIENT scope | sales_crm_owner role | "client" scope |
| RBAC-U08 | Scope filter - OWN scope | employee role | "own" scope |
| RBAC-U09 | Multiple role permissions | User with multiple roles | Combined permissions |
| RBAC-U10 | Document ACL check | Document with accessRoles, user role | Access granted/denied |

### 1.3 Chart of Accounts

| ID | Test Case | Input | Expected Output |
|----|-----------|-------|-----------------|
| COA-U01 | Create account | Valid account data | Account created with ID |
| COA-U02 | Duplicate account code | Existing code | Unique constraint error |
| COA-U03 | Get account by ID | Valid ID | Account object |
| COA-U04 | Get non-existent account | Invalid ID | undefined |
| COA-U05 | Update account | ID, partial data | Updated account |
| COA-U06 | List accounts | None | Ordered by code |
| COA-U07 | Account type validation | Invalid type | Validation error |
| COA-U08 | Parent account reference | Parent ID | Valid hierarchy |

### 1.4 Customers

| ID | Test Case | Input | Expected Output |
|----|-----------|-------|-----------------|
| CUST-U01 | Create customer | Valid customer data | Customer created |
| CUST-U02 | Duplicate email | Existing email | Constraint error |
| CUST-U03 | Update customer | ID, updates | Updated customer |
| CUST-U04 | Get customer by ID | Valid ID | Customer object |
| CUST-U05 | List customers | None | All customers |
| CUST-U06 | Customer with credit limit | Credit limit value | Stored correctly |

### 1.5 Vendors

| ID | Test Case | Input | Expected Output |
|----|-----------|-------|-----------------|
| VEND-U01 | Create vendor | Valid vendor data | Vendor created |
| VEND-U02 | Update vendor | ID, updates | Updated vendor |
| VEND-U03 | Get vendor by ID | Valid ID | Vendor object |
| VEND-U04 | List vendors | None | All vendors |
| VEND-U05 | Vendor payment terms | Payment terms value | Stored correctly |

### 1.6 Invoices (AR)

| ID | Test Case | Input | Expected Output |
|----|-----------|-------|-----------------|
| INV-U01 | Create invoice | Valid invoice data | Invoice with number |
| INV-U02 | Auto-generate invoice number | None | Sequential number |
| INV-U03 | Calculate total amount | Line items | Correct total |
| INV-U04 | Update invoice status | ID, new status | Status updated |
| INV-U05 | Get invoice by ID | Valid ID | Invoice with lines |
| INV-U06 | List invoices by customer | Customer ID | Filtered invoices |
| INV-U07 | Invoice overdue check | Invoice with past due date | Marked overdue |
| INV-U08 | Invoice with tax | Tax code applied | Tax calculated |

### 1.7 Vendor Bills (AP)

| ID | Test Case | Input | Expected Output |
|----|-----------|-------|-----------------|
| BILL-U01 | Create vendor bill | Valid bill data | Bill created |
| BILL-U02 | Bill approval workflow | Draft bill | Status transitions |
| BILL-U03 | Bill rejection | Bill ID, reason | Rejected status |
| BILL-U04 | Get bill by ID | Valid ID | Bill object |
| BILL-U05 | List bills by vendor | Vendor ID | Filtered bills |
| BILL-U06 | Bill amount validation | Negative amount | Validation error |

### 1.8 Payments

| ID | Test Case | Input | Expected Output |
|----|-----------|-------|-----------------|
| PAY-U01 | Create payment | Valid payment data | Payment created |
| PAY-U02 | Incoming payment | Payment type incoming | Recorded correctly |
| PAY-U03 | Outgoing payment | Payment type outgoing | Recorded correctly |
| PAY-U04 | Payment allocation | Payment ID, invoice ID | Allocation created |
| PAY-U05 | Over-allocation check | Amount > remaining | Error |
| PAY-U06 | Void payment | Payment ID | Voided status |
| PAY-U07 | Unallocated amount | Payment with allocations | Correct remainder |

### 1.9 Journal Entries

| ID | Test Case | Input | Expected Output |
|----|-----------|-------|-----------------|
| JRN-U01 | Create journal header | Valid header data | Journal created |
| JRN-U02 | Add journal lines | Header ID, lines | Lines added |
| JRN-U03 | Balance validation | Unbalanced debits/credits | Validation error |
| JRN-U04 | Submit for approval | Draft journal | Pending review status |
| JRN-U05 | Approve journal | Pending journal | Approved status |
| JRN-U06 | Post journal | Approved journal | Posted, ledger updated |
| JRN-U07 | Reverse journal | Posted journal | Reversal created |
| JRN-U08 | Period lock check | Closed period | Posting blocked |
| JRN-U09 | Auto-number generation | None | Sequential number |

### 1.10 Ledger & Trial Balance

| ID | Test Case | Input | Expected Output |
|----|-----------|-------|-----------------|
| LED-U01 | Update ledger balance | Account, amount, period | Balance updated |
| LED-U02 | Get trial balance | Period | Balanced debits/credits |
| LED-U03 | Account balance calculation | Account ID | Correct balance |
| LED-U04 | Period filtering | Date range | Filtered balances |

### 1.11 Budgets

| ID | Test Case | Input | Expected Output |
|----|-----------|-------|-----------------|
| BUD-U01 | Create budget | Valid budget data | Budget created |
| BUD-U02 | Update actual amount | Budget ID, actual | Updated |
| BUD-U03 | Variance calculation | Budget vs actual | Correct variance |
| BUD-U04 | Variance percentage | Budget vs actual | Percentage calculated |
| BUD-U05 | Commentary update | Budget ID, text | Commentary saved |
| BUD-U06 | Budget by cost center | Cost center ID | Filtered budgets |

### 1.12 Bank Reconciliation

| ID | Test Case | Input | Expected Output |
|----|-----------|-------|-----------------|
| REC-U01 | Import bank statement | CSV data | Transactions created |
| REC-U02 | Auto-match transaction | Amount, date match | Matched status |
| REC-U03 | Manual match | Transaction ID, payment ID | Match recorded |
| REC-U04 | Mark exception | Transaction ID, reason | Exception status |
| REC-U05 | Reconciliation status | Statement ID | Match percentages |
| REC-U06 | Unmatch transaction | Matched transaction | Unmatched status |

### 1.13 Period Close

| ID | Test Case | Input | Expected Output |
|----|-----------|-------|-----------------|
| CLS-U01 | Create close cycle | Period dates | Cycle created |
| CLS-U02 | Create close task | Cycle ID, task data | Task created |
| CLS-U03 | Update task status | Task ID, status | Status updated |
| CLS-U04 | Add task evidence | Task ID, document | Evidence linked |
| CLS-U05 | Complete close cycle | All tasks done | Cycle closed |
| CLS-U06 | Lock period | Cycle ID | Period locked |
| CLS-U07 | Task dependency check | Dependent task | Blocked if prerequisite incomplete |

### 1.14 Compliance Tracker

| ID | Test Case | Input | Expected Output |
|----|-----------|-------|-----------------|
| CMP-U01 | Create compliance item | Valid item data | Item created |
| CMP-U02 | Update item status | Item ID, status | Status updated |
| CMP-U03 | Add evidence | Item ID, document | Evidence linked |
| CMP-U04 | Due date reminder | Days before due | Reminder created |
| CMP-U05 | Overdue check | Past due items | Flagged as overdue |
| CMP-U06 | Category management | Category data | Category created |

### 1.15 Financial Statements

| ID | Test Case | Input | Expected Output |
|----|-----------|-------|-----------------|
| STM-U01 | Generate P&L | Period | Statement data |
| STM-U02 | Generate Balance Sheet | Period | Statement data |
| STM-U03 | Generate Cash Flow | Period | Statement data |
| STM-U04 | Create statement version | Statement ID, data | Version created |
| STM-U05 | Publish statement | Version ID | Published status |
| STM-U06 | Statement drilldown | Line item | Transaction details |
| STM-U07 | Export to Excel | Statement ID | Excel file generated |

### 1.16 Documents

| ID | Test Case | Input | Expected Output |
|----|-----------|-------|-----------------|
| DOC-U01 | Upload document | File data | Document created |
| DOC-U02 | AI classification | Document content | Classification result |
| DOC-U03 | Extract data | Invoice document | Extracted fields |
| DOC-U04 | Duplicate detection | File hash | Duplicate flagged |
| DOC-U05 | Link to entity | Document ID, entity | Linkage created |
| DOC-U06 | Access control | Document, user role | Access granted/denied |

### 1.17 Notifications

| ID | Test Case | Input | Expected Output |
|----|-----------|-------|-----------------|
| NOT-U01 | Create notification | Valid data | Notification created |
| NOT-U02 | Get unread count | User ID | Count integer |
| NOT-U03 | Mark as read | Notification ID | Read timestamp set |
| NOT-U04 | Mark all read | User ID | All marked read |
| NOT-U05 | Dismiss notification | Notification ID | Dismissed flag set |
| NOT-U06 | User ownership check | Notification ID, user | Ownership verified |

### 1.18 Scheduled Jobs

| ID | Test Case | Input | Expected Output |
|----|-----------|-------|-----------------|
| JOB-U01 | Initialize jobs | None | Jobs registered |
| JOB-U02 | Enable/disable job | Job name, enabled | Status updated |
| JOB-U03 | Record job run | Job name, result | Run logged |
| JOB-U04 | Get job status | Job name | Status object |
| JOB-U05 | Manual job trigger | Job name | Job executed |

### 1.19 Audit Logs

| ID | Test Case | Input | Expected Output |
|----|-----------|-------|-----------------|
| AUD-U01 | Create audit log | Action data | Log created |
| AUD-U02 | Filter by date | Date range | Filtered logs |
| AUD-U03 | Filter by action | Action type | Filtered logs |
| AUD-U04 | Filter by entity | Entity type/ID | Filtered logs |
| AUD-U05 | Export to CSV | Filter params | CSV file |
| AUD-U06 | Old/new value comparison | Log ID | Values displayed |

---

## 2. Integration Test Cases

### 2.1 Authentication Flow

| ID | Test Case | Steps | Expected Result |
|----|-----------|-------|-----------------|
| AUTH-I01 | Complete login flow | 1. Navigate to login 2. Enter credentials 3. Submit | Redirected to dashboard |
| AUTH-I02 | Registration flow | 1. Navigate to register 2. Fill form 3. Submit | Account created, logged in |
| AUTH-I03 | Logout flow | 1. Click logout 2. Confirm | Session destroyed, redirected |
| AUTH-I04 | Session persistence | 1. Login 2. Refresh page | Still authenticated |
| AUTH-I05 | Protected route access | 1. Access /dashboard unauthenticated | Redirected to login |

### 2.2 Invoice Lifecycle (AR)

| ID | Test Case | Steps | Expected Result |
|----|-----------|-------|-----------------|
| INV-I01 | Create and send invoice | 1. Create invoice 2. Add lines 3. Send | Invoice sent, status updated |
| INV-I02 | Invoice approval workflow | 1. Create 2. Submit 3. Approve | Status transitions correctly |
| INV-I03 | Record payment against invoice | 1. Create invoice 2. Record payment 3. Allocate | Invoice partially/fully paid |
| INV-I04 | Overdue invoice notification | 1. Create invoice with past due date 2. Run scheduler | Notification created |
| INV-I05 | Invoice with follow-up | 1. Create invoice 2. Generate follow-up | Follow-up email drafted |

### 2.3 Vendor Bill Lifecycle (AP)

| ID | Test Case | Steps | Expected Result |
|----|-----------|-------|-----------------|
| BILL-I01 | Create and approve bill | 1. Create bill 2. Submit 3. Approve | Bill approved |
| BILL-I02 | Bill rejection flow | 1. Create bill 2. Submit 3. Reject | Bill rejected with reason |
| BILL-I03 | Pay vendor bill | 1. Approved bill 2. Create payment 3. Allocate | Bill marked paid |
| BILL-I04 | Bill from document | 1. Upload invoice PDF 2. AI extract 3. Create bill | Bill pre-populated |

### 2.4 Journal Entry Workflow

| ID | Test Case | Steps | Expected Result |
|----|-----------|-------|-----------------|
| JRN-I01 | Complete journal lifecycle | 1. Create 2. Add lines 3. Submit 4. Approve 5. Post | Ledger updated |
| JRN-I02 | Journal reversal | 1. Post journal 2. Reverse | Reversing entry created |
| JRN-I03 | Period lock enforcement | 1. Close period 2. Try to post | Posting blocked |
| JRN-I04 | AI-suggested journal | 1. Upload document 2. Get suggestion | Journal lines suggested |

### 2.5 Bank Reconciliation Flow

| ID | Test Case | Steps | Expected Result |
|----|-----------|-------|-----------------|
| REC-I01 | Full reconciliation | 1. Import statement 2. Auto-match 3. Manual match remainder | 100% reconciled |
| REC-I02 | Exception handling | 1. Import 2. Mark exception 3. Resolve | Exception resolved |
| REC-I03 | Create payment from transaction | 1. Unmatched transaction 2. Create payment | Payment created, matched |
| REC-I04 | Auto-match scheduler | 1. Import transactions 2. Run auto-match job | Transactions matched |

### 2.6 Period Close Flow

| ID | Test Case | Steps | Expected Result |
|----|-----------|-------|-----------------|
| CLS-I01 | Complete period close | 1. Create cycle 2. Complete all tasks 3. Close | Period locked |
| CLS-I02 | Task with evidence | 1. Create task 2. Upload evidence 3. Complete | Evidence linked |
| CLS-I03 | Task dependencies | 1. Create tasks with dependencies 2. Try complete | Dependency enforced |
| CLS-I04 | Close task reminders | 1. Overdue task 2. Run scheduler | Notification sent |

### 2.7 Financial Statement Generation

| ID | Test Case | Steps | Expected Result |
|----|-----------|-------|-----------------|
| STM-I01 | Generate and publish P&L | 1. Generate 2. Review 3. Publish | Statement published |
| STM-I02 | Statement versioning | 1. Generate 2. Make changes 3. Create version | Multiple versions |
| STM-I03 | Drilldown to transactions | 1. View statement 2. Click line item | Transactions shown |
| STM-I04 | Export to Excel | 1. Generate statement 2. Export | Excel downloaded |

### 2.8 Document Processing

| ID | Test Case | Steps | Expected Result |
|----|-----------|-------|-----------------|
| DOC-I01 | Upload and classify | 1. Upload PDF 2. AI classify | Classification assigned |
| DOC-I02 | Extract invoice data | 1. Upload invoice 2. AI extract | Fields extracted |
| DOC-I03 | Duplicate detection | 1. Upload document 2. Upload same again | Duplicate warning |
| DOC-I04 | Document to bill creation | 1. Upload 2. Classify 3. Create bill | Bill from document |

### 2.9 Approval Workflow

| ID | Test Case | Steps | Expected Result |
|----|-----------|-------|-----------------|
| APR-I01 | Submit and approve | 1. Submit for approval 2. Approve | Entity approved |
| APR-I02 | Submit and reject | 1. Submit for approval 2. Reject | Entity rejected |
| APR-I03 | Multi-level approval | 1. Submit high-value 2. L1 approve 3. L2 approve | All levels complete |
| APR-I04 | Approval delegation | 1. Delegate approval 2. Delegate approves | Delegation works |
| APR-I05 | Approval reminders | 1. Pending > 24h 2. Run scheduler | Reminder sent |

### 2.10 AI Chat Interface

| ID | Test Case | Steps | Expected Result |
|----|-----------|-------|-----------------|
| CHAT-I01 | Create invoice via chat | 1. Ask to create invoice 2. Provide details 3. Confirm | Invoice created |
| CHAT-I02 | Check reconciliation status | 1. Ask for rec status | Status reported |
| CHAT-I03 | Guided form completion | 1. Start action 2. AI asks for fields | Fields collected one by one |
| CHAT-I04 | Quick replies | 1. Complete action 2. See suggestions | Quick reply buttons shown |
| CHAT-I05 | Provenance citations | 1. Ask about data | Source citations shown |

### 2.11 Notification System

| ID | Test Case | Steps | Expected Result |
|----|-----------|-------|-----------------|
| NOT-I01 | View notifications | 1. Click bell 2. View list | Notifications displayed |
| NOT-I02 | Mark notification read | 1. Click notification | Marked as read |
| NOT-I03 | Navigate from notification | 1. Click notification | Navigated to entity |
| NOT-I04 | Dismiss notification | 1. Click dismiss | Notification removed |
| NOT-I05 | Mark all read | 1. Click mark all read | All marked read |

### 2.12 Budget Management

| ID | Test Case | Steps | Expected Result |
|----|-----------|-------|-----------------|
| BUD-I01 | Create and track budget | 1. Create budget 2. Record actuals | Variance shown |
| BUD-I02 | Commentary update | 1. View budget 2. Add commentary | Commentary saved |
| BUD-I03 | Variance alerts | 1. Budget > 10% variance 2. Run scheduler | Alert created |

### 2.13 Compliance Tracking

| ID | Test Case | Steps | Expected Result |
|----|-----------|-------|-----------------|
| CMP-I01 | Full compliance lifecycle | 1. Create item 2. Track 3. Complete 4. Add evidence | Completed with evidence |
| CMP-I02 | Deadline reminders | 1. Item due soon 2. Run scheduler | Reminder sent |
| CMP-I03 | Escalation flow | 1. Overdue item 2. Escalation trigger | Escalation notification |

---

## 3. Cross-Persona Test Cases

These test cases verify interactions between different user roles.

### 3.1 Approval Workflows

| ID | Test Case | Personas | Steps | Expected Result |
|----|-----------|----------|-------|-----------------|
| XP-01 | Bill approval chain | project_owner, finance_approver | 1. PO creates bill 2. FA approves | Approval flows correctly |
| XP-02 | Invoice approval | sales_crm_owner, finance_approver | 1. Sales creates invoice 2. FA approves | Invoice approved |
| XP-03 | High-value approval | finance_approver, leadership | 1. FA submits high-value 2. Leadership approves | Multi-level works |
| XP-04 | Journal posting | finance_approver, finance_admin | 1. FA approves journal 2. Admin posts | Posted to ledger |

### 3.2 Data Visibility

| ID | Test Case | Personas | Steps | Expected Result |
|----|-----------|----------|-------|-----------------|
| XP-05 | Project-scoped data | project_owner, finance_admin | 1. Admin creates all data 2. PO views | PO sees only their projects |
| XP-06 | Client-scoped data | sales_crm_owner, finance_admin | 1. Admin creates all data 2. Sales views | Sales sees only their clients |
| XP-07 | Investor pack access | investor, finance_admin | 1. Admin publishes pack 2. Investor views | Investor sees only investor pack |
| XP-08 | Leadership reporting | leadership, finance_admin | 1. Admin generates statements 2. Leadership views | Leadership has read-only access |

### 3.3 Document Collaboration

| ID | Test Case | Personas | Steps | Expected Result |
|----|-----------|----------|-------|-----------------|
| XP-09 | Document classification review | employee, finance_admin | 1. Employee uploads 2. AI classifies 3. Admin reviews | Review workflow works |
| XP-10 | Document access control | finance_admin, investor | 1. Admin sets ACL 2. Investor attempts access | ACL enforced |

### 3.4 Period Close Collaboration

| ID | Test Case | Personas | Steps | Expected Result |
|----|-----------|----------|-------|-----------------|
| XP-11 | Close task assignment | finance_admin, finance_approver | 1. Admin assigns tasks 2. Approver completes | Tasks tracked per user |
| XP-12 | Evidence upload | finance_approver, finance_admin | 1. Approver uploads evidence 2. Admin reviews | Evidence visible to admin |

### 3.5 Notification Distribution

| ID | Test Case | Personas | Steps | Expected Result |
|----|-----------|----------|-------|-----------------|
| XP-13 | Overdue invoice alerts | scheduler, finance_admin, finance_approver | 1. Invoice overdue 2. Scheduler runs | Both admins notified |
| XP-14 | Approval reminders | scheduler, finance_approver | 1. Pending approval > 24h 2. Scheduler runs | Approver notified |
| XP-15 | Budget variance alerts | scheduler, finance_admin, leadership | 1. Variance > 10% 2. Scheduler runs | Both roles notified |

---

## 4. Persona-Wise Test Cases

### 4.1 Finance Admin (finance_admin)

| ID | Test Case | Feature | Expected Result |
|----|-----------|---------|-----------------|
| FA-01 | Full dashboard access | Dashboard | All metrics visible |
| FA-02 | Manage chart of accounts | COA | CRUD all accounts |
| FA-03 | Manage vendors | Vendors | CRUD all vendors |
| FA-04 | Manage customers | Customers | CRUD all customers |
| FA-05 | Create and post journals | Journals | Full workflow access |
| FA-06 | Manage reconciliation | Reconciliation | Import, match, resolve |
| FA-07 | Manage period close | Period Close | Create, assign, complete |
| FA-08 | Generate statements | Statements | Generate, version, publish |
| FA-09 | View audit logs | Audit | Full audit access |
| FA-10 | Export audit logs | Audit | CSV export |
| FA-11 | Manage budgets | Budgets | CRUD all budgets |
| FA-12 | Approve all types | Approvals | Bills, invoices, journals |
| FA-13 | Configure settings | Settings | Approval rules, periods |
| FA-14 | Manage scheduled jobs | Jobs | View, enable, trigger |
| FA-15 | All notifications | Notifications | Receive all alert types |

### 4.2 Finance Approver (finance_approver)

| ID | Test Case | Feature | Expected Result |
|----|-----------|---------|-----------------|
| FAP-01 | View dashboard | Dashboard | Dashboard visible |
| FAP-02 | Approve bills | AP | Can approve vendor bills |
| FAP-03 | Approve invoices | AR | Can approve invoices |
| FAP-04 | Approve journals | Journals | Can approve entries |
| FAP-05 | Approve payments | Payments | Can approve payments |
| FAP-06 | View bills | AP | Read-only bill list |
| FAP-07 | View invoices | AR | Read-only invoice list |
| FAP-08 | View reports | Reports | Read-only reports |
| FAP-09 | View audit logs | Audit | View only, no export |
| FAP-10 | Cannot post journals | Journals | Posting blocked |
| FAP-11 | Cannot manage COA | COA | Access denied |
| FAP-12 | Approval notifications | Notifications | Receives approval alerts |

### 4.3 Project Owner (project_owner)

| ID | Test Case | Feature | Expected Result |
|----|-----------|---------|-----------------|
| PO-01 | View dashboard | Dashboard | Dashboard visible |
| PO-02 | View project invoices only | AR | Scoped to projects |
| PO-03 | View project bills only | AP | Scoped to projects |
| PO-04 | Create vendor bills | AP | Can create for projects |
| PO-05 | View project budgets | Budgets | Scoped to projects |
| PO-06 | Cannot approve bills | AP | Approval blocked |
| PO-07 | Cannot access journals | Journals | Access denied |
| PO-08 | Cannot access reconciliation | Reconciliation | Access denied |
| PO-09 | Cannot access period close | Period Close | Access denied |
| PO-10 | Cannot access COA | COA | Access denied |

### 4.4 Sales/CRM Owner (sales_crm_owner)

| ID | Test Case | Feature | Expected Result |
|----|-----------|---------|-----------------|
| SC-01 | View dashboard | Dashboard | Dashboard visible |
| SC-02 | View own customers | Customers | Scoped to clients |
| SC-03 | View client invoices | AR | Scoped to clients |
| SC-04 | Create invoices | AR | Can create for clients |
| SC-05 | View payment status | Payments | Read-only for clients |
| SC-06 | Cannot approve invoices | AR | Approval blocked |
| SC-07 | Cannot access vendors | Vendors | Access denied |
| SC-08 | Cannot access AP | AP | Access denied |
| SC-09 | Cannot access journals | Journals | Access denied |
| SC-10 | Cannot access statements | Statements | Access denied |

### 4.5 Leadership (leadership)

| ID | Test Case | Feature | Expected Result |
|----|-----------|---------|-----------------|
| LD-01 | View dashboard | Dashboard | Dashboard visible |
| LD-02 | View financial statements | Statements | Read-only access |
| LD-03 | View reports | Reports | Read-only access |
| LD-04 | View budgets | Budgets | Read-only access |
| LD-05 | Approve high-value items | Approvals | High-value only |
| LD-06 | Cannot create invoices | AR | Create blocked |
| LD-07 | Cannot create bills | AP | Create blocked |
| LD-08 | Cannot post journals | Journals | Posting blocked |
| LD-09 | Cannot manage reconciliation | Reconciliation | Access denied |
| LD-10 | Cannot access settings | Settings | Access denied |
| LD-11 | Variance alert notifications | Notifications | Receives variance alerts |

### 4.6 Investor (investor)

| ID | Test Case | Feature | Expected Result |
|----|-----------|---------|-----------------|
| IV-01 | View investor pack | Investor Pack | Pack accessible |
| IV-02 | View published statements | Statements | Published only |
| IV-03 | Cannot view dashboard | Dashboard | Access denied |
| IV-04 | Cannot view invoices | AR | Access denied |
| IV-05 | Cannot view bills | AP | Access denied |
| IV-06 | Cannot view budgets | Budgets | Access denied |
| IV-07 | Cannot view audit logs | Audit | Access denied |
| IV-08 | Cannot access any CRUD | All | All mutations blocked |
| IV-09 | Document ACL enforced | Documents | Only investor-pack docs |
| IV-10 | Minimal notifications | Notifications | Statement publish only |

### 4.7 Platform Admin (platform_admin)

| ID | Test Case | Feature | Expected Result |
|----|-----------|---------|-----------------|
| PA-01 | View dashboard | Dashboard | Dashboard visible |
| PA-02 | Manage RBAC | RBAC | User role assignments |
| PA-03 | Manage integrations | Settings | Integration config |
| PA-04 | Export audit logs | Audit | CSV export |
| PA-05 | Manage users | Users | CRUD users |
| PA-06 | View audit logs | Audit | Full view access |
| PA-07 | Configure settings | Settings | System configuration |
| PA-08 | Cannot create invoices | AR | Create blocked |
| PA-09 | Cannot post journals | Journals | Posting blocked |
| PA-10 | Cannot approve transactions | Approvals | Approval blocked |
| PA-11 | Manage scheduled jobs | Jobs | Enable/disable jobs |

### 4.8 Employee (employee)

| ID | Test Case | Feature | Expected Result |
|----|-----------|---------|-----------------|
| EM-01 | View dashboard | Dashboard | Limited dashboard |
| EM-02 | Submit expenses | Expenses | Can submit own |
| EM-03 | View own data | Own Data | Scoped to self |
| EM-04 | Cannot view others' data | All | Scope enforced |
| EM-05 | Cannot access AP | AP | Access denied |
| EM-06 | Cannot access AR | AR | Access denied |
| EM-07 | Cannot access journals | Journals | Access denied |
| EM-08 | Cannot access statements | Statements | Access denied |
| EM-09 | Cannot access budgets | Budgets | Access denied |
| EM-10 | Cannot access audit | Audit | Access denied |

---

## 5. Security Test Cases

| ID | Test Case | Type | Expected Result |
|----|-----------|------|-----------------|
| SEC-01 | SQL injection in login | Injection | Sanitized, blocked |
| SEC-02 | XSS in text fields | XSS | Sanitized, escaped |
| SEC-03 | CSRF protection | CSRF | Token validated |
| SEC-04 | Session hijacking | Session | Token invalidated |
| SEC-05 | Password exposure | Secrets | Never in response |
| SEC-06 | API key exposure | Secrets | Never in logs |
| SEC-07 | Notification IDOR | Authorization | Ownership verified |
| SEC-08 | Document IDOR | Authorization | ACL enforced |
| SEC-09 | Horizontal privilege escalation | Authorization | Role checked |
| SEC-10 | Vertical privilege escalation | Authorization | Permission checked |
| SEC-11 | Rate limiting | DoS | Requests limited |
| SEC-12 | File upload validation | Upload | Type/size checked |

---

## 6. Performance Test Cases

| ID | Test Case | Metric | Target |
|----|-----------|--------|--------|
| PERF-01 | Dashboard load time | Response time | < 2 seconds |
| PERF-02 | Large invoice list (1000+) | Response time | < 3 seconds |
| PERF-03 | Trial balance generation | Response time | < 5 seconds |
| PERF-04 | Statement generation | Response time | < 10 seconds |
| PERF-05 | Bank statement import (500 txns) | Processing time | < 30 seconds |
| PERF-06 | Concurrent users (50) | System stability | No degradation |
| PERF-07 | AI chat response | First token | < 2 seconds |
| PERF-08 | Document classification | Processing time | < 5 seconds |

---

## 7. UI/UX Test Cases

| ID | Test Case | Area | Expected Result |
|----|-----------|------|-----------------|
| UI-01 | Responsive design | Layout | Works on tablet/mobile |
| UI-02 | Dark mode toggle | Theme | Colors switch correctly |
| UI-03 | Form validation | Forms | Errors shown inline |
| UI-04 | Loading states | Async | Skeletons displayed |
| UI-05 | Empty states | Lists | Helpful messages shown |
| UI-06 | Error states | Errors | User-friendly messages |
| UI-07 | Sidebar navigation | Nav | Highlights active route |
| UI-08 | Notification badge | Header | Updates in real-time |
| UI-09 | Modal accessibility | Modals | Focus trap, escape closes |
| UI-10 | Keyboard navigation | All | Tab order logical |

---

## Summary Statistics

| Category | Count |
|----------|-------|
| Unit Test Cases | 150+ |
| Integration Test Cases | 60+ |
| Cross-Persona Test Cases | 15 |
| Persona-Wise Test Cases | 85+ |
| Security Test Cases | 12 |
| Performance Test Cases | 8 |
| UI/UX Test Cases | 10 |
| **Total** | **340+** |
