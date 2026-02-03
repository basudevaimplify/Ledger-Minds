import pg from 'pg';
import bcrypt from 'bcryptjs';

const { Client } = pg;

const client = new Client({
    connectionString: 'postgresql://financeai_user:password@localhost:5432/financeai'
});

// We can use the postgres user since we set up .env with it
// Or we can use the connection string from .env
// Let's rely on the environment variable approach if possible, but for a standalone script, hardcoding or reading .env is needed.
// Since I know the .env content I set, I will use that.
// DATABASE_URL=postgresql://postgres:postgres@localhost:5432/financeai

const connectionString = 'postgresql://postgres:postgres@localhost:5432/financeai';
const db = new Client({ connectionString });

const ROLE_PERMISSIONS = {
    finance_admin: [
        "config", "review", "approvals", "posting", "close", "statements", "reporting",
        "view_dashboard", "view_reports", "view_statements", "view_budgets",
        "manage_coa", "manage_vendors", "manage_customers",
        "create_bills", "create_invoices", "create_journals", "create_payments",
        "view_bills", "view_invoices",
        "approve_bills", "approve_invoices", "approve_journals", "approve_payments",
        "manage_budgets", "manage_reconciliation", "manage_close",
        "view_audit", "export_audit",
    ],
    finance_approver: [
        "approvals", "view_dashboard", "review",
        "approve_bills", "approve_invoices", "approve_journals", "approve_payments",
        "view_bills", "view_invoices", "view_reports",
        "view_audit",
    ],
    project_owner: [
        "view_dashboard", "approve_project_invoices", "view_project_budgets",
        "view_invoices", "view_bills", "create_bills",
    ],
    sales_crm_owner: [
        "view_dashboard", "request_invoices", "view_payment_status",
        "view_customers", "view_invoices", "create_invoices",
    ],
    leadership: [
        "view_dashboard", "view_statements", "approve_high_value",
        "view_reports", "view_budgets", "view_invoices", "view_bills",
    ],
    investor: [
        "view_investor_pack", "view_statements",
    ],
    platform_admin: [
        "manage_rbac", "manage_integrations", "export_audit", "manage_users",
        "view_audit", "config", "view_dashboard",
    ],
    employee: [
        "view_dashboard", "submit_expenses", "view_own_data",
    ],
};

const ROLE_DISPLAY_NAMES = {
    finance_admin: "Finance Admin/Controller",
    finance_approver: "Finance Approver",
    project_owner: "Project Owner/Delivery Manager",
    sales_crm_owner: "Sales/CRM Owner",
    leadership: "Leadership",
    investor: "Investor",
    platform_admin: "Platform Admin",
    employee: "Employee",
};

// Order matches the IDs we want (1-8)
const ROLES_ORDER = [
    "finance_admin",
    "finance_approver",
    "project_owner",
    "sales_crm_owner",
    "leadership",
    "investor",
    "platform_admin",
    "employee"
];

async function seed() {
    try {
        await db.connect();
        console.log('Connected to database');

        // 1. Clear existing roles and users (optional, but good for reset)
        // await db.query('TRUNCATE TABLE user_roles CASCADE');
        // await db.query('TRUNCATE TABLE users CASCADE');
        // await db.query('TRUNCATE TABLE roles CASCADE');

        // Check if roles exist
        const { rows: existingRoles } = await db.query('SELECT count(*) FROM roles');
        if (parseInt(existingRoles[0].count) === 0) {
            console.log('Seeding roles...');

            for (const roleKey of ROLES_ORDER) {
                const name = roleKey;
                const description = ROLE_DISPLAY_NAMES[roleKey];
                const permissions = JSON.stringify(ROLE_PERMISSIONS[roleKey]);

                await db.query(
                    'INSERT INTO roles (name, description, permissions) VALUES ($1, $2, $3)',
                    [name, description, permissions]
                );
                console.log(`Created role: ${name}`);
            }
        } else {
            console.log('Roles already exist, skipping role seeding.');
        }

        // 2. Create Admin User
        const adminUsername = 'admin';
        const adminPassword = 'password123'; // Simple password

        const { rows: existingUser } = await db.query('SELECT * FROM users WHERE username = $1', [adminUsername]);

        if (existingUser.length === 0) {
            console.log('Creating admin user...');
            const hashedPassword = await bcrypt.hash(adminPassword, 10);

            // Get ID of platform_admin role (should be 7 based on insertion order, but let's query it)
            const { rows: roleRows } = await db.query("SELECT id FROM roles WHERE name = 'platform_admin'");
            const roleId = roleRows[0]?.id || 7;

            await db.query(
                'INSERT INTO users (username, password, first_name, last_name, role_id, email) VALUES ($1, $2, $3, $4, $5, $6)',
                [adminUsername, hashedPassword, 'System', 'Admin', roleId, 'admin@financeai.com']
            );
            console.log(`Admin user created. Username: ${adminUsername}, Password: ${adminPassword}`);
        } else {
            console.log('Admin user already exists.');
        }

    } catch (error) {
        console.error('Error seeding data:', error);
    } finally {
        await db.end();
    }
}

seed();
