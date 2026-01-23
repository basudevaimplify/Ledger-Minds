import { Link, useLocation } from "wouter";
import {
  MessageSquare,
  LayoutDashboard,
  FileText,
  Users,
  Building2,
  Receipt,
  CreditCard,
  BookOpen,
  PiggyBank,
  RefreshCcw,
  Calendar,
  Shield,
  ClipboardList,
  Settings,
  CheckSquare,
  TrendingUp,
  LogOut,
  Percent,
  Lock,
  FileSignature,
  Workflow,
  Scale,
  FileBarChart,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/use-auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type RoleName = "finance_admin" | "finance_approver" | "project_owner" | "sales_crm_owner" | "leadership" | "investor" | "platform_admin" | "employee";

const ROLE_DISPLAY_NAMES: Record<RoleName, string> = {
  finance_admin: "Finance Admin",
  finance_approver: "Finance Approver",
  project_owner: "Project Owner",
  sales_crm_owner: "Sales/CRM Owner",
  leadership: "Leadership",
  investor: "Investor",
  platform_admin: "Platform Admin",
  employee: "Employee",
};

interface NavItem {
  title: string;
  url: string;
  permissions?: string[];
}

const mainNavItems: NavItem[] = [
  { title: "AI Assistant", url: "/" },
  { title: "Dashboard", url: "/dashboard", permissions: ["view_dashboard"] },
  { title: "MIS Dashboard", url: "/mis", permissions: ["view_dashboard"] },
];

const financeItems: NavItem[] = [
  { title: "Accounts Payable", url: "/ap", permissions: ["create_bills", "view_bills"] },
  { title: "Accounts Receivable", url: "/ar", permissions: ["create_invoices", "view_invoices"] },
  { title: "Payments", url: "/payments", permissions: ["create_payments", "view_payment_status"] },
  { title: "Journal Entries", url: "/journals", permissions: ["create_journals"] },
  { title: "Trial Balance", url: "/trial-balance", permissions: ["view_reports", "create_journals"] },
  { title: "Financial Statements", url: "/statements", permissions: ["view_reports"] },
];

const managementItems: NavItem[] = [
  { title: "Budgets", url: "/budgets", permissions: ["manage_budgets", "view_budgets", "view_project_budgets"] },
  { title: "Reconciliation", url: "/reconciliation", permissions: ["manage_reconciliation"] },
  { title: "GST Reconciliation", url: "/gst-reconciliation", permissions: ["manage_reconciliation"] },
  { title: "Period Close", url: "/close", permissions: ["manage_close", "close"] },
  { title: "Compliance", url: "/compliance", permissions: ["config", "manage_close", "review"] },
];

const configItems: NavItem[] = [
  { title: "Chart of Accounts", url: "/coa", permissions: ["manage_coa", "config"] },
  { title: "Cost Centers", url: "/cost-centers", permissions: ["config", "manage_coa"] },
  { title: "Tax Codes", url: "/tax-codes", permissions: ["config", "manage_coa"] },
  { title: "Customers", url: "/customers", permissions: ["manage_customers", "view_customers"] },
  { title: "Vendors", url: "/vendors", permissions: ["manage_vendors"] },
  { title: "Documents", url: "/documents", permissions: ["review"] },
  { title: "Invoice Templates", url: "/invoice-templates", permissions: ["config"] },
  { title: "Fiscal Periods", url: "/fiscal-periods", permissions: ["config", "close", "manage_close"] },
  { title: "Approval Rules", url: "/approval-rules", permissions: ["config", "approvals"] },
];

const adminItems: NavItem[] = [
  { title: "Approvals", url: "/approvals", permissions: ["approvals", "approve_bills", "approve_invoices"] },
  { title: "Audit Log", url: "/audit", permissions: ["view_audit", "export_audit"] },
  { title: "Settings", url: "/settings", permissions: ["config", "manage_rbac"] },
];

const iconMap: Record<string, any> = {
  "AI Assistant": MessageSquare,
  "Dashboard": LayoutDashboard,
  "MIS Dashboard": LayoutDashboard,
  "Accounts Payable": Receipt,
  "Accounts Receivable": TrendingUp,
  "Payments": CreditCard,
  "Journal Entries": BookOpen,
  "Trial Balance": Scale,
  "Financial Statements": FileBarChart,
  "Budgets": PiggyBank,
  "Reconciliation": RefreshCcw,
  "GST Reconciliation": RefreshCcw,
  "Period Close": Calendar,
  "Compliance": Shield,
  "Chart of Accounts": ClipboardList,
  "Cost Centers": Building2,
  "Tax Codes": Percent,
  "Customers": Users,
  "Vendors": Building2,
  "Documents": FileText,
  "Invoice Templates": FileSignature,
  "Fiscal Periods": Lock,
  "Approval Rules": Workflow,
  "Approvals": CheckSquare,
  "Audit Log": Shield,
  "Settings": Settings,
};

function hasAnyPermission(userPermissions: string[], requiredPermissions?: string[]): boolean {
  if (!requiredPermissions || requiredPermissions.length === 0) return true;
  return requiredPermissions.some(p => userPermissions.includes(p));
}

function NavSection({ 
  label, 
  items, 
  userPermissions, 
  isActive 
}: { 
  label?: string; 
  items: NavItem[]; 
  userPermissions: string[];
  isActive: (url: string) => boolean;
}) {
  const visibleItems = items.filter(item => hasAnyPermission(userPermissions, item.permissions));
  
  if (visibleItems.length === 0) return null;

  return (
    <SidebarGroup>
      {label && <SidebarGroupLabel>{label}</SidebarGroupLabel>}
      <SidebarGroupContent>
        <SidebarMenu>
          {visibleItems.map((item) => {
            const Icon = iconMap[item.title] || MessageSquare;
            return (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton asChild isActive={isActive(item.url)}>
                  <Link href={item.url} data-testid={`nav-${item.title.toLowerCase().replace(/\s/g, "-")}`}>
                    <Icon className="h-4 w-4" />
                    <span>{item.title}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

export function AppSidebar() {
  const [location] = useLocation();
  const { user, permissions, logout } = useAuth();

  const isActive = (url: string) => {
    if (url === "/") return location === "/";
    return location.startsWith(url);
  };

  const handleLogout = async () => {
    await logout();
  };

  const roleName = (user?.roleName || "employee") as RoleName;
  const displayName = user?.firstName 
    ? `${user.firstName}${user.lastName ? ` ${user.lastName}` : ""}`
    : user?.username || "User";

  return (
    <Sidebar>
      <SidebarHeader className="border-b border-sidebar-border p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div className="flex flex-col">
            <span className="font-semibold text-sidebar-foreground">FinanceAI</span>
            <span className="text-xs text-muted-foreground">Accounting Ops</span>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <NavSection items={mainNavItems} userPermissions={permissions} isActive={isActive} />
        <NavSection label="Finance Operations" items={financeItems} userPermissions={permissions} isActive={isActive} />
        <NavSection label="Management" items={managementItems} userPermissions={permissions} isActive={isActive} />
        <NavSection label="Configuration" items={configItems} userPermissions={permissions} isActive={isActive} />
        <NavSection label="Administration" items={adminItems} userPermissions={permissions} isActive={isActive} />
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border p-4">
        {user && (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <Avatar className="h-8 w-8">
                <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                  {displayName[0]?.toUpperCase() || "U"}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col overflow-hidden flex-1">
                <span className="text-sm font-medium text-sidebar-foreground truncate">
                  {displayName}
                </span>
                <Badge variant="secondary" className="w-fit text-xs">
                  {ROLE_DISPLAY_NAMES[roleName] || roleName}
                </Badge>
              </div>
            </div>
            <Button 
              variant="ghost" 
              size="sm" 
              className="w-full justify-start gap-2" 
              onClick={handleLogout}
              data-testid="button-logout"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </Button>
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
