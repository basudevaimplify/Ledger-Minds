import { sql } from "drizzle-orm";
import { index, jsonb, pgTable, timestamp, varchar, serial, integer, text } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table for express-session
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)]
);

// User storage table with password for custom auth
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: varchar("username", { length: 100 }).unique().notNull(),
  email: varchar("email").unique(),
  password: varchar("password").notNull(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  roleId: integer("role_id"),
  isActive: varchar("is_active").default("true"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Role definitions for RBAC
// Scopes: ORG (finance_admin), PROJECT (project_owner), CLIENT (sales_crm), READ-ONLY (leadership/investor)
export const ROLE_PERMISSIONS = {
  finance_admin: [
    // Core permissions
    "config", "review", "approvals", "posting", "close", "statements", "reporting",
    // Dashboard & Views  
    "view_dashboard", "view_reports", "view_statements", "view_budgets",
    // Master Data
    "manage_coa", "manage_vendors", "manage_customers",
    // Transactional - Create
    "create_bills", "create_invoices", "create_journals", "create_payments",
    "view_bills", "view_invoices",
    // Approvals
    "approve_bills", "approve_invoices", "approve_journals", "approve_payments",
    // Management
    "manage_budgets", "manage_reconciliation", "manage_close", 
    // Audit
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
} as const;

export type RoleName = keyof typeof ROLE_PERMISSIONS;
export type Permission = (typeof ROLE_PERMISSIONS)[RoleName][number];

export const ROLE_DISPLAY_NAMES: Record<RoleName, string> = {
  finance_admin: "Finance Admin/Controller",
  finance_approver: "Finance Approver",
  project_owner: "Project Owner/Delivery Manager",
  sales_crm_owner: "Sales/CRM Owner",
  leadership: "Leadership",
  investor: "Investor",
  platform_admin: "Platform Admin",
  employee: "Employee",
};

// Zod schemas
export const insertUserSchema = createInsertSchema(users).omit({ 
  id: true, 
  createdAt: true, 
  updatedAt: true 
});

export const loginSchema = z.object({
  username: z.string().min(3, "Username must be at least 3 characters"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const registerSchema = z.object({
  username: z.string().min(3, "Username must be at least 3 characters"),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  password: z.string().min(6, "Password must be at least 6 characters"),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  roleId: z.number().optional(),
});

export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;
export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
