import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { NotificationBell } from "@/components/notification-bell";
import { useAuth } from "@/hooks/use-auth";

import LoginPage from "@/pages/login";
import Home from "@/pages/home";
import Dashboard from "@/pages/dashboard";
import AccountsPayable from "@/pages/accounts-payable";
import AccountsReceivable from "@/pages/accounts-receivable";
import Payments from "@/pages/payments";
import Journals from "@/pages/journals";
import Budgets from "@/pages/budgets";
import Reconciliation from "@/pages/reconciliation";
import PeriodClose from "@/pages/period-close";
import Compliance from "@/pages/compliance";
import ChartOfAccounts from "@/pages/chart-of-accounts";
import Customers from "@/pages/customers";
import Vendors from "@/pages/vendors";
import Documents from "@/pages/documents";
import Approvals from "@/pages/approvals";
import AuditLog from "@/pages/audit-log";
import Settings from "@/pages/settings";
import CostCenters from "@/pages/cost-centers";
import TaxCodes from "@/pages/tax-codes";
import ApprovalRules from "@/pages/approval-rules";
import FiscalPeriods from "@/pages/fiscal-periods";
import InvoiceTemplates from "@/pages/invoice-templates";
import TrialBalance from "@/pages/trial-balance";
import FinancialStatements from "@/pages/financial-statements";
import GstReconciliation from "@/pages/gst-reconciliation";
import MisDashboard from "@/pages/mis-dashboard";
import NotFound from "@/pages/not-found";

function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const style = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <SidebarProvider style={style as React.CSSProperties}>
      <div className="flex h-screen w-full">
        <AppSidebar />
        <div className="flex flex-col flex-1 overflow-hidden">
          <header className="flex items-center justify-between px-4 py-2 border-b border-border bg-background">
            <SidebarTrigger data-testid="button-sidebar-toggle" />
            <div className="flex items-center gap-2">
              <NotificationBell />
              <ThemeToggle />
            </div>
          </header>
          <main className="flex-1 overflow-auto bg-background">
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}

function Router() {
  const { isAuthenticated, isLoading } = useAuth();
  const [location] = useLocation();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return (
    <AuthenticatedLayout>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/dashboard" component={Dashboard} />
        <Route path="/ap" component={AccountsPayable} />
        <Route path="/ar" component={AccountsReceivable} />
        <Route path="/payments" component={Payments} />
        <Route path="/journals" component={Journals} />
        <Route path="/budgets" component={Budgets} />
        <Route path="/reconciliation" component={Reconciliation} />
        <Route path="/close" component={PeriodClose} />
        <Route path="/compliance" component={Compliance} />
        <Route path="/coa" component={ChartOfAccounts} />
        <Route path="/customers" component={Customers} />
        <Route path="/vendors" component={Vendors} />
        <Route path="/documents" component={Documents} />
        <Route path="/approvals" component={Approvals} />
        <Route path="/audit" component={AuditLog} />
        <Route path="/settings" component={Settings} />
        <Route path="/cost-centers" component={CostCenters} />
        <Route path="/tax-codes" component={TaxCodes} />
        <Route path="/approval-rules" component={ApprovalRules} />
        <Route path="/fiscal-periods" component={FiscalPeriods} />
        <Route path="/invoice-templates" component={InvoiceTemplates} />
        <Route path="/trial-balance" component={TrialBalance} />
        <Route path="/statements" component={FinancialStatements} />
        <Route path="/gst-reconciliation" component={GstReconciliation} />
        <Route path="/mis" component={MisDashboard} />
        <Route component={NotFound} />
      </Switch>
    </AuthenticatedLayout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="light" storageKey="finance-ai-theme">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
