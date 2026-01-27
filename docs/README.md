# FinanceAI Documentation

Welcome to the FinanceAI documentation. This folder contains comprehensive guides for all users of the platform.

---

## Quick Links

### Technical Documentation
- [Architecture](./architecture.md) - System architecture, technology stack, database schema, API design
- [Features](./features.md) - Comprehensive feature documentation with workflows and business rules
- [Local Deployment Guide](./local-deployment-guide.md) - Setup instructions for local development and production deployment

### Feature Documentation
- [Features by Persona](./features-by-persona.md) - Complete feature list organized by user role
- [Test Cases](./test-cases.md) - Comprehensive unit, integration, and cross-persona test cases
- [UAT Test Script](./uat-test-script.md) - Step-by-step User Acceptance Testing guide with sign-off template

### User Guides by Role

| Role | Guide | Description |
|------|-------|-------------|
| Finance Admin/Controller | [User Guide](./user-guide-finance-admin.md) | Full accounting operations, GST compliance, MIS dashboards |
| Finance Approver | [User Guide](./user-guide-finance-approver.md) | Approval workflows for bills, invoices, journals, payments |
| Project Owner | [User Guide](./user-guide-project-owner.md) | Project expense management and budget monitoring |
| Sales/CRM Owner | [User Guide](./user-guide-sales-crm.md) | Customer invoicing and payment tracking |
| Leadership | [User Guide](./user-guide-leadership.md) | Executive dashboards and financial oversight |
| Investor | [User Guide](./user-guide-investor.md) | Investor reporting and published statements |
| Platform Admin | [User Guide](./user-guide-platform-admin.md) | User management, integrations, system configuration |
| Employee | [User Guide](./user-guide-employee.md) | Expense submission and reimbursement tracking |

---

## Platform Overview

FinanceAI is an AI-powered accounting operations platform designed to automate day-to-day finance workflows through a natural language, chat-first interface.

### Core Principles

1. **AI Drafts, Humans Approve**: All actions require explicit user confirmation before execution
2. **Evidence-First**: Every transaction links to source documents for complete traceability
3. **RBAC + Audit by Default**: Role-based access control with immutable audit logs
4. **Confirm-Before-Write**: No silent actions - users review and approve all changes

### Key Modules

- **AI Chat-First Interface**: Natural language commands for all operations
- **Core Accounting**: AP, AR, Payments, Journals, Trial Balance
- **Financial Statements**: P&L, Balance Sheet, Cash Flow with drilldown
- **GST Compliance** (India): GSTR-2B/2A reconciliation, ITC management, Table 4 generation
- **MIS Dashboard**: Burn rate, runway, DSO/DPO, P&L trends
- **Period Close**: Managed close cycles with task templates
- **External Integrations**: Zoho Books, Tally Prime sync

---

## Getting Started

1. **Identify Your Role**: Check with your administrator which role you've been assigned
2. **Read Your Guide**: Navigate to the appropriate user guide above
3. **Log In**: Access the platform with your credentials
4. **Explore the AI Assistant**: Start by asking questions in natural language

---

## Common Tasks by Role

### Finance Admin
- Create and approve transactions
- Run GST reconciliation
- Generate financial statements
- Configure master data

### Finance Approver
- Review pending approvals
- Approve or reject transactions
- Monitor approval queues

### Project Owner
- Submit project expenses
- Monitor project budgets
- Approve project invoices

### Sales/CRM Owner
- Create customer invoices
- Track payment status
- Manage customer relationships

### Leadership
- Review dashboards and KPIs
- Access financial statements
- Monitor business health

### Platform Admin
- Manage user accounts
- Configure integrations
- Review audit logs

### Employee
- Submit expenses
- Track reimbursements

---

## Need Help?

1. **Use the AI Assistant**: Ask questions in natural language
2. **Check Your Guide**: Refer to your role-specific user guide
3. **Contact Admin**: Reach out to your Platform Admin for access issues
4. **Contact Finance**: Reach out to Finance Admin for accounting questions

---

*FinanceAI - AI Chat-First Accounting Operations Platform*
