# User Guide: Platform Admin

Welcome to FinanceAI! As a Platform Admin, you manage system configuration, user access, and integrations. This guide covers all administrative functions.

---

## Getting Started

### Logging In
1. Navigate to the FinanceAI platform
2. Enter your username and password
3. Click "Sign In"

### Your Dashboard
After logging in, you'll see an admin-focused dashboard with:
- System health status
- User activity summary
- Integration status
- Recent administrative actions

---

## Your Capabilities

As a Platform Admin, you can:
- Manage user accounts and roles (RBAC)
- **Integrations**: Configure bank ledger connections
- View and export audit logs
- Configure system settings
- View the main dashboard

---

## User Management

### Viewing Users

1. Navigate to **Settings** > **Users** (or User Management)
2. View all user accounts with:
   - Username and email
   - Assigned role
   - Account status
   - Last login

### Creating a New User

1. Click **"Add User"**
2. Fill in user details:
   - Username (required)
   - Email address
   - First and last name
   - Password (temporary)
3. Assign a role:
   - Finance Admin
   - Finance Approver
   - Project Owner
   - Sales/CRM Owner
   - Leadership
   - Investor
   - Platform Admin
   - Employee
4. Click **"Create User"**
5. Share credentials securely with the user

### Editing User Accounts

1. Find the user in the list
2. Click **"Edit"**
3. Modify:
   - Profile information
   - Role assignment
   - Account status (active/inactive)
4. Save changes

### Deactivating Users

1. Find the user in the list
2. Click **"Deactivate"** or toggle status
3. Confirm the action

**Note**: Deactivated users cannot log in but their data is preserved for audit purposes.

---

## Role-Based Access Control (RBAC)

### Understanding Roles

| Role | Scope | Key Permissions |
|------|-------|-----------------|
| Finance Admin | Organization | Full access to all accounting operations |
| Finance Approver | Organization | Approve transactions, view reports |
| Project Owner | Project | Create bills, view project data |
| Sales/CRM Owner | Client | Create invoices, view customer data |
| Leadership | Organization | Read-only access to all data |
| Investor | Limited | View published statements only |
| Platform Admin | System | User management, integrations |
| Employee | Personal | Submit expenses, view own data |

### Managing Role Assignments

1. Navigate to **Settings** > **RBAC** (or Roles)
2. View current role assignments
3. To change a user's role:
   - Edit the user account
   - Select new role
   - Save changes

### Role Permissions

Each role has predefined permissions. See `docs/features-by-persona.md` for complete permission details.

---

## External Integrations

### Available Integrations

FinanceAI supports integration with:
- **Zoho Books**: Accounting data sync
- **Tally Prime**: Accounting data sync
- **Bank Connections**: Bank ledger data

### Setting Up Zoho Books Integration

1. Navigate to **Settings** > **Integrations**
2. Click **"Add Integration"**
3. Select **Zoho Books**
4. Enter connection details:
   - Organization ID
   - API credentials
   - Sync preferences
5. Test the connection
6. Enable the integration

### Setting Up Tally Prime Integration

1. Navigate to **Settings** > **Integrations**
2. Click **"Add Integration"**
3. Select **Tally Prime**
4. Configure:
   - Connection URL
   - Company name
   - Sync settings
5. Test and enable

### Managing Bank Ledger Accounts

1. Navigate to **Settings** > **Bank Accounts** (or Bank Ledgers)
2. Add bank accounts:
   - Account name
   - Account number
   - Bank name
   - Opening balance
3. These accounts appear in MIS cash position

### Monitoring Sync Status

1. Go to **MIS Dashboard** > **Overview**
2. View the Sync Status card
3. Check:
   - Last sync timestamp
   - Sync health
   - Error logs
4. Trigger manual sync if needed

### Viewing Sync Logs

1. Navigate to **Settings** > **Integrations**
2. Select an integration
3. View sync history:
   - Sync timestamps
   - Records synced
   - Errors encountered

---

## Audit Logs

### Viewing Audit Logs

1. Navigate to **Audit Log** from the sidebar
2. View all system activity:
   - User actions
   - System events
   - API calls
   - Configuration changes

### Filtering Logs

Filter by:
- **Date range**: Start and end dates
- **User**: Specific user's actions
- **Action type**: Create, update, delete, approve, etc.
- **Entity type**: Bills, invoices, users, etc.

### Exporting Audit Logs

1. Apply desired filters
2. Click **"Export"**
3. Choose format (CSV, Excel)
4. Download the file

### Audit Log Retention

- Audit logs are immutable (cannot be modified)
- Logs are retained according to compliance requirements
- Export regularly for backup and compliance

---

## System Configuration

### General Settings

Navigate to **Settings** to configure:
- Organization details
- Default currency
- Fiscal year settings
- Date formats

### Notification Settings

Configure system notifications:
- Email notification preferences
- In-app notification types
- Alert thresholds

### Security Settings

Manage security:
- Password policies
- Session timeout
- Login attempt limits

---

## Using the AI Assistant

### Admin Queries

- "Show me all users"
- "Who logged in today?"
- "What's the integration status?"
- "Show me failed syncs"
- "Export audit log for this week"

### Troubleshooting

- "Why did sync fail?"
- "Show me errors from today"
- "What changes were made to [user]?"

---

## Troubleshooting Common Issues

### User Can't Log In

1. Check if account is active
2. Verify username spelling
3. Reset password if needed
4. Check for account lockout

### Integration Sync Failing

1. Check sync logs for errors
2. Verify API credentials
3. Test connection
4. Check external service status

### Permission Issues

1. Verify user's assigned role
2. Check role permissions
3. Ensure role is appropriate for requested action

---

## Best Practices

### User Management

1. **Principle of least privilege**: Assign minimum necessary permissions
2. **Regular reviews**: Audit user access quarterly
3. **Deactivate promptly**: Remove access for departed employees
4. **Document changes**: Note reasons for role changes

### Integration Management

1. **Monitor sync health**: Check daily
2. **Review sync logs**: Investigate errors promptly
3. **Test after changes**: Verify integrations after updates
4. **Document credentials**: Store securely

### Audit & Compliance

1. **Export regularly**: Backup audit logs monthly
2. **Review anomalies**: Investigate unusual activity
3. **Maintain trail**: Never attempt to modify audit logs
4. **Compliance reporting**: Generate reports as required

---

## Security Responsibilities

As Platform Admin, you are responsible for:
- Protecting user credentials
- Monitoring for suspicious activity
- Maintaining access controls
- Responding to security incidents
- Ensuring compliance with policies

---

## Getting Help

- Use the AI Assistant for system queries
- Contact Replit support for platform issues
- Escalate security concerns immediately

---

*FinanceAI - AI Chat-First Accounting Operations Platform*
