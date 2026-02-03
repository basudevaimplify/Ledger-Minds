# FinanceAI Architecture Documentation

This document provides a comprehensive technical architecture overview of the FinanceAI platform, including system design, data models, API structure, and integration patterns.

---

## Table of Contents

1. [System Overview](#system-overview)
2. [Technology Stack](#technology-stack)
3. [Application Architecture](#application-architecture)
4. [Database Schema](#database-schema)
5. [API Design](#api-design)
6. [Authentication & Authorization](#authentication--authorization)
7. [AI Integration](#ai-integration)
8. [Background Jobs](#background-jobs)
9. [Security Architecture](#security-architecture)
10. [Deployment Architecture](#deployment-architecture)

---

## System Overview

FinanceAI is a full-stack accounting operations platform built with a modern JavaScript/TypeScript stack. The architecture follows a monolithic design with clear separation between frontend and backend concerns, optimized for rapid development and easy deployment on Replit.

### Core Design Principles

1. **AI-First Interface**: Natural language as the primary interaction model
2. **Confirm-Before-Write**: All mutations require explicit user confirmation
3. **Evidence-Based Audit**: Complete traceability for every transaction
4. **Role-Based Access**: Granular permissions with 8 distinct personas
5. **India Compliance**: Built-in GST/TDS handling for Indian tax requirements

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Client (Browser)                          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐   │
│  │   React UI   │  │ TanStack     │  │   Wouter Router      │   │
│  │  (shadcn/ui) │  │   Query      │  │                      │   │
│  └──────────────┘  └──────────────┘  └──────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              │ HTTP/REST
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Express.js Server                           │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐   │
│  │   REST API   │  │  Auth/RBAC   │  │   AI Service         │   │
│  │   Routes     │  │  Middleware  │  │   (OpenAI GPT-4o)    │   │
│  └──────────────┘  └──────────────┘  └──────────────────────┘   │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐   │
│  │  Background  │  │  Document    │  │   Journal            │   │
│  │  Scheduler   │  │  Processor   │  │   Service            │   │
│  └──────────────┘  └──────────────┘  └──────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              │ Drizzle ORM
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    PostgreSQL Database                           │
│                      (Neon-backed)                               │
└─────────────────────────────────────────────────────────────────┘
```

---

## Technology Stack

### Frontend

| Technology | Version | Purpose |
|------------|---------|---------|
| React | 18.x | UI framework |
| TypeScript | 5.x | Type safety |
| Vite | 5.x | Build tool & dev server |
| Wouter | 3.x | Client-side routing |
| TanStack Query | 5.x | Data fetching & caching |
| Tailwind CSS | 3.x | Utility-first styling |
| shadcn/ui | - | Component library |
| Lucide React | - | Icon library |
| Recharts | 2.x | Data visualization |

### Backend

| Technology | Version | Purpose |
|------------|---------|---------|
| Node.js | 20.x | Runtime environment |
| Express.js | 4.x | HTTP server framework |
| TypeScript | 5.x | Type safety |
| Drizzle ORM | 0.29.x | Database ORM |
| OpenAI SDK | 4.x | AI integration |
| node-cron | 3.x | Background job scheduling |
| multer | 1.x | File upload handling |
| bcrypt | 5.x | Password hashing |
| express-session | 1.x | Session management |

### Database

| Technology | Purpose |
|------------|---------|
| PostgreSQL 15 | Primary database (Neon-backed) |
| Drizzle Kit | Schema migrations |

### External Services

| Service | Purpose |
|---------|---------|
| OpenAI GPT-4o | AI chat, document OCR, data extraction |
| Replit Auth | Optional SSO authentication |

---

## Application Architecture

### Directory Structure

```
├── client/                    # Frontend React application
│   ├── src/
│   │   ├── components/        # Reusable UI components
│   │   │   ├── ui/           # shadcn/ui base components
│   │   │   └── ...           # Application-specific components
│   │   ├── hooks/            # Custom React hooks
│   │   ├── lib/              # Utility functions
│   │   ├── pages/            # Route components
│   │   ├── App.tsx           # Root component with routing
│   │   ├── main.tsx          # Client entry point
│   │   └── index.css         # Global styles
│   └── index.html
├── server/                    # Backend Express application
│   ├── src/
│   │   ├── handlers/          # API route handlers
│   │   │   ├── auth.ts        # Authentication logic
│   │   │   └── routes.ts      # API route definitions
│   │   ├── llm/               # AI/LLM integration services
│   │   ├── prompt_engineering/# LLM prompt templates
│   │   ├── utils/             # Core business logic and utilities
│   │   │   ├── storage.ts     # Database operations
│   │   │   ├── scheduler.ts   # Background job scheduler
│   │   │   ├── journal-service.ts # Journal entry logic
│   │   │   └── gst-reconciliation.ts # GST matching logic
│   │   └── index.ts           # Server entry point
├── shared/                    # Shared code between client/server
│   ├── models/                # Shared data models
│   └── schema.ts              # Drizzle schema & TypeScript types
├── docs/                      # Documentation
└── uploads/                   # Uploaded files storage
```

### Frontend Architecture

#### Component Hierarchy

```
App.tsx
├── SidebarProvider
│   ├── AppSidebar (navigation)
│   └── Main Content Area
│       ├── Header (with theme toggle)
│       └── Router
│           ├── Dashboard
│           ├── AccountsPayable
│           ├── AccountsReceivable
│           ├── Journals
│           ├── Payments
│           ├── Statements
│           ├── GstReconciliation
│           ├── ChartOfAccounts
│           ├── Settings
│           └── AuditLog
└── Toaster (notifications)
```

#### State Management

- **Server State**: TanStack Query for all API data
- **Form State**: React Hook Form with Zod validation
- **UI State**: React useState/useContext for local state
- **Auth State**: Custom AuthContext with session management

#### Data Fetching Pattern

```typescript
// Query pattern with TanStack Query
const { data, isLoading } = useQuery({
  queryKey: ['/api/vendor-bills'],
  // Default fetcher configured in queryClient
});

// Mutation pattern
const mutation = useMutation({
  mutationFn: (data) => apiRequest('/api/vendor-bills', 'POST', data),
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ['/api/vendor-bills'] });
  }
});
```

### Backend Architecture

#### Request Flow

```
HTTP Request
    │
    ▼
Express Middleware Chain
    │
    ├── CORS
    ├── Body Parser
    ├── Session Handler
    ├── Authentication Check (isAuthenticated)
    ├── Permission Check (requirePermission)
    │
    ▼
Route Handler
    │
    ├── Request Validation (Zod)
    ├── Business Logic
    ├── Database Operations (Drizzle)
    ├── Audit Logging
    │
    ▼
JSON Response
```

#### Service Layer Pattern

```typescript
// Journal Service Example
class JournalService {
  async createJournal(data: InsertJournalHeader): Promise<JournalHeader> {
    // Validate debit/credit balance
    // Create header and lines
    // Log audit entry
    // Return created journal
  }
  
  async postJournal(id: number): Promise<void> {
    // Validate status transition
    // Update ledger accounts
    // Create audit trail
  }
}
```

---

## Database Schema

### Entity Relationship Overview

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│    Users     │────▶│    Roles     │     │  Permissions │
└──────────────┘     └──────────────┘     └──────────────┘
       │                    │
       ▼                    ▼
┌──────────────┐     ┌──────────────┐
│   Sessions   │     │ Role_Perms   │
└──────────────┘     └──────────────┘

┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│   Vendors    │◀───▶│ Vendor Bills │◀───▶│  Bill Lines  │
└──────────────┘     └──────────────┘     └──────────────┘
                            │
                            ▼
                     ┌──────────────┐
                     │   Payments   │
                     └──────────────┘

┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│  Customers   │◀───▶│   Invoices   │◀───▶│Invoice Lines │
└──────────────┘     └──────────────┘     └──────────────┘

┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│    Chart     │◀───▶│   Journal    │◀───▶│ Journal      │
│  of Accounts │     │   Headers    │     │   Lines      │
└──────────────┘     └──────────────┘     └──────────────┘

┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│ GST Returns  │◀───▶│GST Invoices  │◀───▶│GST Recon     │
└──────────────┘     └──────────────┘     │   Items      │
                                          └──────────────┘
```

### Core Tables

#### Users & Authentication

```typescript
// Users table
users: {
  id: serial primary key,
  username: varchar(50) unique,
  email: varchar(255),
  password: varchar(255),        // bcrypt hashed
  firstName: varchar(100),
  lastName: varchar(100),
  roleId: integer -> roles.id,
  replitId: varchar(255),        // For Replit Auth
  createdAt: timestamp
}

// Roles table  
roles: {
  id: serial primary key,
  name: varchar(50) unique,      // e.g., 'finance_admin'
  description: varchar(255)
}

// Sessions table
sessions: {
  sid: varchar primary key,
  sess: json,
  expire: timestamp
}
```

#### Accounting Core

```typescript
// Chart of Accounts
chartOfAccounts: {
  id: serial primary key,
  code: varchar(20) unique,
  name: varchar(255),
  type: enum('asset', 'liability', 'equity', 'revenue', 'expense'),
  subType: varchar(50),
  parentId: integer -> self,
  isActive: boolean,
  balance: decimal(15, 2)
}

// Journal Headers
journalHeaders: {
  id: serial primary key,
  journalNumber: varchar(50) unique,
  date: date,
  description: text,
  status: enum('draft', 'pending_review', 'approved', 'posted', 'reversed'),
  totalDebit: decimal(15, 2),
  totalCredit: decimal(15, 2),
  createdBy: integer -> users.id,
  approvedBy: integer -> users.id,
  postedAt: timestamp
}

// Journal Lines
journalLines: {
  id: serial primary key,
  journalId: integer -> journalHeaders.id,
  accountId: integer -> chartOfAccounts.id,
  debit: decimal(15, 2),
  credit: decimal(15, 2),
  description: text
}
```

#### Accounts Payable

```typescript
// Vendors
vendors: {
  id: serial primary key,
  name: varchar(255),
  gstin: varchar(15),            // GST Identification Number
  pan: varchar(10),
  address: text,
  email: varchar(255),
  phone: varchar(20),
  paymentTerms: integer,         // Days
  isActive: boolean
}

// Vendor Bills
vendorBills: {
  id: serial primary key,
  billNumber: varchar(50),
  vendorId: integer -> vendors.id,
  billDate: date,
  dueDate: date,
  amount: decimal(15, 2),
  taxAmount: decimal(15, 2),
  totalAmount: decimal(15, 2),
  status: enum('draft', 'pending_approval', 'approved', 'paid', 'cancelled'),
  gstTreatment: varchar(50),
  placeOfSupply: varchar(50),
  selfTdsApplicable: boolean,
  tdsSection: varchar(20),
  tdsRate: decimal(5, 2),
  rcmApplicable: boolean
}

// Bill Line Items
billLineItems: {
  id: serial primary key,
  billId: integer -> vendorBills.id,
  description: text,
  hsnSacCode: varchar(20),
  quantity: decimal(10, 2),
  rate: decimal(15, 2),
  amount: decimal(15, 2),
  cgstRate: decimal(5, 2),
  cgstAmount: decimal(15, 2),
  sgstRate: decimal(5, 2),
  sgstAmount: decimal(15, 2),
  igstRate: decimal(5, 2),
  igstAmount: decimal(15, 2),
  accountId: integer -> chartOfAccounts.id
}
```

#### GST Compliance

```typescript
// GST Returns (GSTR-2B/2A uploads)
gstReturns: {
  id: serial primary key,
  returnType: enum('gstr_2b', 'gstr_2a'),
  period: varchar(10),           // e.g., '202401' for Jan 2024
  uploadedAt: timestamp,
  uploadedBy: integer -> users.id,
  fileHash: varchar(64),
  invoiceCount: integer,
  totalTaxableValue: decimal(15, 2),
  totalCgst: decimal(15, 2),
  totalSgst: decimal(15, 2),
  totalIgst: decimal(15, 2)
}

// GST Return Invoices
gstReturnInvoices: {
  id: serial primary key,
  returnId: integer -> gstReturns.id,
  supplierGstin: varchar(15),
  supplierName: varchar(255),
  invoiceNumber: varchar(50),
  invoiceDate: date,
  invoiceType: enum('b2b', 'cdnr'),
  taxableValue: decimal(15, 2),
  cgst: decimal(15, 2),
  sgst: decimal(15, 2),
  igst: decimal(15, 2),
  pos: varchar(2)                // Place of Supply
}

// GST Reconciliation Items
gstReconciliationItems: {
  id: serial primary key,
  reconciliationId: integer -> gstReconciliations.id,
  gstInvoiceId: integer -> gstReturnInvoices.id,
  bookInvoiceId: integer -> vendorBills.id,
  matchStatus: enum('matched', 'mismatched', 'missing_in_gstr', 'missing_in_books'),
  matchScore: decimal(5, 2),
  invoiceNumberVariance: boolean,
  dateVariance: integer,         // Days difference
  amountVariance: decimal(15, 2),
  itcStatus: enum('claimed', 'not_claimed', 'reversed', 'ineligible'),
  notes: text
}
```

### Migration Strategy

Schema changes are managed through Drizzle Kit:

```bash
# Push schema changes to database
npm run db:push

# Force push (for development)
npm run db:push --force
```

---

## API Design

### RESTful Conventions

| Method | Path | Purpose |
|--------|------|---------|
| GET | /api/{resource} | List resources |
| GET | /api/{resource}/:id | Get single resource |
| POST | /api/{resource} | Create resource |
| PATCH | /api/{resource}/:id | Update resource |
| DELETE | /api/{resource}/:id | Delete resource |
| POST | /api/{resource}/:id/{action} | Perform action |

### API Endpoints by Module

#### Authentication
```
POST   /api/auth/login          # Login with credentials
POST   /api/auth/logout         # Logout current session
GET    /api/auth/user           # Get current user
GET    /api/auth/roles          # List available roles
GET    /api/users               # List all users (admin only)
```

#### Dashboard
```
GET    /api/dashboard/stats     # Get dashboard KPIs
GET    /api/dashboard/mis       # Get MIS analytics
```

#### Accounts Payable
```
GET    /api/vendors             # List vendors
POST   /api/vendors             # Create vendor
GET    /api/vendor-bills        # List bills
POST   /api/vendor-bills        # Create bill
PATCH  /api/vendor-bills/:id    # Update bill
POST   /api/vendor-bills/:id/submit    # Submit for approval
POST   /api/vendor-bills/:id/approve   # Approve bill
```

#### Accounts Receivable
```
GET    /api/customers           # List customers
POST   /api/customers           # Create customer
GET    /api/invoices            # List invoices
POST   /api/invoices            # Create invoice
PATCH  /api/invoices/:id        # Update invoice
POST   /api/invoices/:id/approve       # Approve invoice
```

#### Journals
```
GET    /api/journals            # List journals
POST   /api/journals            # Create journal
PATCH  /api/journals/:id        # Update journal
POST   /api/journals/:id/submit        # Submit for review
POST   /api/journals/:id/approve       # Approve journal
POST   /api/journals/:id/post          # Post to ledger
POST   /api/journals/:id/reverse       # Reverse journal
```

#### GST Compliance
```
GET    /api/gst-returns                    # List GST returns
POST   /api/gst-returns/upload             # Upload GSTR-2B/2A
GET    /api/gst-reconciliations            # List reconciliations
POST   /api/gst-reconciliations/run        # Run matching
GET    /api/gst-reconciliations/:id/items  # Get recon items
POST   /api/gst-reconciliations/:id/claim  # Claim ITC
GET    /api/gst-reconciliations/table4     # Generate GSTR-3B Table 4
```

#### Financial Statements
```
GET    /api/statements/trial-balance   # Get trial balance
GET    /api/statements/profit-loss     # Get P&L statement
GET    /api/statements/balance-sheet   # Get balance sheet
GET    /api/statements/cash-flow       # Get cash flow
```

### Request/Response Format

#### Standard Response

```json
// Success
{
  "id": 1,
  "name": "Vendor Name",
  "createdAt": "2024-01-15T10:30:00Z"
}

// List
[
  { "id": 1, "name": "Item 1" },
  { "id": 2, "name": "Item 2" }
]

// Error
{
  "message": "Error description",
  "errors": ["Field validation error"]
}
```

#### Pagination

```
GET /api/vendor-bills?page=1&limit=20&status=pending
```

Response includes metadata:
```json
{
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "totalPages": 8
  }
}
```

---

## Authentication & Authorization

### Authentication Flow

```
┌──────────┐     ┌──────────┐     ┌──────────┐
│  Client  │────▶│ Express  │────▶│ Session  │
│          │     │  Server  │     │  Store   │
└──────────┘     └──────────┘     └──────────┘
     │                │                 │
     │   1. POST      │                 │
     │   /auth/login  │                 │
     │───────────────▶│                 │
     │                │  2. Validate    │
     │                │     password    │
     │                │────────────────▶│
     │                │  3. Create      │
     │                │     session     │
     │                │◀────────────────│
     │   4. Set       │                 │
     │   cookie       │                 │
     │◀───────────────│                 │
```

### Session Management

Sessions are stored in PostgreSQL using `connect-pg-simple`:

```typescript
// Session configuration
{
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000  // 24 hours
  }
}
```

### Role-Based Access Control (RBAC)

#### Role Hierarchy

| Role | Description | Permission Level |
|------|-------------|------------------|
| platform_admin | System administrator | Highest |
| finance_admin | Full accounting access | High |
| finance_approver | Approval authority | Medium-High |
| leadership | Executive oversight | Medium |
| project_owner | Project management | Medium |
| sales_crm_owner | Sales operations | Medium |
| employee | Basic access | Low |
| investor | Read-only financial | Lowest |

#### Permission Matrix

```typescript
const ROLE_PERMISSIONS = {
  finance_admin: [
    'view_dashboard', 'view_reports',
    'manage_ap', 'approve_ap',
    'manage_ar', 'approve_ar',
    'manage_journals', 'approve_journals', 'post_journals',
    'manage_payments', 'approve_payments',
    'manage_coa', 'manage_customers', 'manage_vendors',
    'manage_reconciliation', 'manage_statements',
    'view_audit'
  ],
  finance_approver: [
    'view_dashboard',
    'approve_ap', 'approve_ar', 
    'approve_journals', 'approve_payments'
  ],
  // ... other roles
};
```

#### Middleware Implementation

```typescript
// Authentication middleware
export const isAuthenticated = (req, res, next) => {
  if (!req.session?.userId) {
    return res.status(401).json({ message: 'Not authenticated' });
  }
  next();
};

// Permission middleware
export const requirePermission = (permission: string) => {
  return async (req, res, next) => {
    const userPermissions = await getUserPermissions(req.session.userId);
    if (!userPermissions.includes(permission)) {
      return res.status(403).json({ message: 'Access denied' });
    }
    next();
  };
};
```

---

## AI Integration

### OpenAI Configuration

```typescript
const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY
});
```

### AI Capabilities

#### 1. Chat Assistant

Natural language interface for accounting operations:

```typescript
// Chat completion with streaming response (Action Block Protocol)
import { FINANCE_SYSTEM_PROMPT } from "../prompt_engineering/finance-prompts";

const stream = await openai.chat.completions.create({
  model: "gpt-4o",
  messages: [
    { role: "system", content: FINANCE_SYSTEM_PROMPT },
    ...history,
    { role: "user", content: message }
  ],
  stream: true,
  max_completion_tokens: 2000,
});
```

#### 2. Document OCR & Extraction

Vision API for processing invoices and bills:

```typescript
// Image analysis for data extraction
const response = await openai.chat.completions.create({
  model: 'gpt-4o',
  messages: [{
    role: 'user',
    content: [
      { type: 'text', text: 'Extract invoice data...' },
      { type: 'image_url', image_url: { url: imageBase64 } }
    ]
  }]
});
```

Extracted fields:
- Vendor name and GSTIN
- Invoice number and date
- Line items with HSN/SAC codes
- Tax breakdown (CGST/SGST/IGST)
- Total amounts

#### 3. GST Fuzzy Matching

AI-powered invoice matching algorithm:

```typescript
interface MatchingConfig {
  invoiceNumberTolerance: 'exact' | 'prefix' | 'fuzzy';
  dateTolerance: number;        // Days
  amountTolerance: number;      // Percentage
}

// Levenshtein distance for fuzzy matching
function calculateSimilarity(str1: string, str2: string): number {
  // Returns 0-100 similarity score
}
```

#### 4. Tax Categorization

Automatic TDS/GST classification:

```typescript
// AI suggests tax treatment based on:
// - Vendor type
// - Transaction nature
// - HSN/SAC codes
// - Amount thresholds
```

---

## Background Jobs

### Scheduler Configuration

```typescript
// node-cron schedule format: second minute hour day month weekday

const jobs = [
  {
    name: 'check_overdue_invoices',
    schedule: '0 8 * * *',      // Daily at 8 AM
    handler: checkOverdueInvoices
  },
  {
    name: 'check_pending_approvals',
    schedule: '0 9 * * *',      // Daily at 9 AM
    handler: sendApprovalReminders
  },
  {
    name: 'check_compliance_deadlines',
    schedule: '0 7 * * *',      // Daily at 7 AM
    handler: checkComplianceDeadlines
  },
  {
    name: 'auto_match_reconciliation',
    schedule: '0 2 * * *',      // Daily at 2 AM
    handler: runAutoReconciliation
  },
  {
    name: 'check_budget_variances',
    schedule: '0 6 * * 1',      // Weekly on Monday at 6 AM
    handler: checkBudgetVariances
  }
];
```

### Job Functions

| Job | Purpose | Frequency |
|-----|---------|-----------|
| check_overdue_invoices | Send overdue notifications | Daily |
| check_pending_approvals | Remind approvers of pending items | Daily |
| check_compliance_deadlines | Alert on upcoming GST/TDS due dates | Daily |
| auto_match_reconciliation | Run GST reconciliation matching | Daily |
| check_budget_variances | Alert on budget overspends | Weekly |
| detect_self_transfers | Identify and pair self-transfers | Daily |
| auto_categorize_tax | AI-based tax categorization | Daily |

---

## Security Architecture

### Security Layers

```
┌─────────────────────────────────────────┐
│           Transport Security            │
│              (HTTPS/TLS)                │
├─────────────────────────────────────────┤
│         Session Management              │
│      (HttpOnly, Secure cookies)         │
├─────────────────────────────────────────┤
│         Authentication                  │
│       (bcrypt password hashing)         │
├─────────────────────────────────────────┤
│          Authorization                  │
│          (RBAC middleware)              │
├─────────────────────────────────────────┤
│          Input Validation               │
│         (Zod schema validation)         │
├─────────────────────────────────────────┤
│           Audit Logging                 │
│       (Immutable audit trail)           │
└─────────────────────────────────────────┘
```

### Security Measures

1. **Password Security**
   - bcrypt hashing with salt rounds
   - Minimum password requirements enforced

2. **Session Security**
   - Secure, HttpOnly cookies
   - Session expiration
   - CSRF protection

3. **Input Validation**
   - All inputs validated via Zod schemas
   - SQL injection prevention via Drizzle ORM
   - XSS prevention via React

4. **Audit Trail**
   - All mutations logged with user, timestamp, details
   - Immutable logs (no edit/delete)
   - Export capability for compliance

5. **Access Control**
   - Permission checks on every protected route
   - Scope-based data filtering
   - Document-level access control

6. **Rate Limiting**
   - Global API limit (DoS protection)
   - Strict login limits (Brute-force protection)
   - Resource-specific limits (AI, Uploads)
   - Trust Proxy configuration for load balancers

---

## Deployment Architecture

### Replit Deployment

```
┌─────────────────────────────────────────┐
│            Replit Platform              │
│  ┌──────────────────────────────────┐  │
│  │         Application Container     │  │
│  │  ┌────────────┐ ┌──────────────┐ │  │
│  │  │   Vite     │ │   Express    │ │  │
│  │  │  (Frontend)│ │   (Backend)  │ │  │
│  │  └────────────┘ └──────────────┘ │  │
│  └──────────────────────────────────┘  │
│                    │                    │
│  ┌──────────────────────────────────┐  │
│  │      PostgreSQL (Neon)            │  │
│  └──────────────────────────────────┘  │
└─────────────────────────────────────────┘
                    │
                    ▼
            ┌──────────────┐
            │   Users      │
            │  (Browser)   │
            └──────────────┘
```

### Environment Variables

| Variable | Purpose |
|----------|---------|
| DATABASE_URL | PostgreSQL connection string |
| SESSION_SECRET | Session encryption key |
| AI_INTEGRATIONS_OPENAI_API_KEY | OpenAI API key |
| NODE_ENV | Environment (development/production) |

### Build & Run

```bash
# Development
npm run dev           # Starts Vite + Express

# Production build
npm run build         # Builds React app
npm start             # Runs production server
```

---

## Performance Considerations

### Database Optimization

1. **Indexes**
   - Primary keys on all tables
   - Foreign key indexes
   - Composite indexes on frequently queried columns

2. **Query Optimization**
   - Selective column fetching
   - Pagination for large datasets
   - Eager loading for related data

### Frontend Optimization

1. **Data Fetching**
   - TanStack Query caching
   - Stale-while-revalidate pattern
   - Optimistic updates

2. **Bundle Size**
   - Code splitting by route
   - Tree shaking
   - Lazy loading of components

---

*FinanceAI Architecture Documentation v1.0*
