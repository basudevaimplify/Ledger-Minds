import { useQuery } from "@tanstack/react-query";
import { TrendingUp, DollarSign, Receipt, FileText, Users, Building2 } from "lucide-react";
import { MetricCard, BudgetCard, AgingCard, ApprovalQueueCard, CloseReadinessCard } from "@/components/dashboard-cards";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";

interface DashboardStats {
  totalRevenue: number;
  totalExpenses: number;
  netIncome: number;
  accountsReceivable: number;
  accountsPayable: number;
  pendingApprovals: number;
  customersCount: number;
  vendorsCount: number;
  arAging: { label: string; amount: number; count: number }[];
  apAging: { label: string; amount: number; count: number }[];
  budgets: { name: string; budget: number; actual: number; period: string }[];
  closeCycle: {
    id: number;
    name: string;
    completedTasks: number;
    totalTasks: number;
    blockedTasks: number;
    dueDate: string;
  };
  pendingInvoices: number;
  pendingBills: number;
  pendingJournals: number;
  pendingPayments: number;
  cashFlowData: { periodLabel: string; totalRevenue: string; totalExpenses: string }[];
  expensesByCategory: { category: string; amount: number; percentage: number }[];
}

export default function Dashboard() {
  const { data: stats, isLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/dashboard/stats"],
  });

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  // Safety fallback if API fails or returns null, though typically react-query handles 'error' status
  // We expect the API to match the shape defined in routes.ts
  const dashboardStats: DashboardStats = stats || {
    totalRevenue: 0,
    totalExpenses: 0,
    netIncome: 0,
    accountsReceivable: 0,
    accountsPayable: 0,
    pendingApprovals: 0,
    customersCount: 0,
    vendorsCount: 0,
    arAging: [],
    apAging: [],
    budgets: [],
    closeCycle: {
      id: 0,
      name: "N/A",
      completedTasks: 0,
      totalTasks: 0,
      blockedTasks: 0,
      dueDate: "",
    },
    pendingInvoices: 0,
    pendingBills: 0,
    pendingJournals: 0,
    pendingPayments: 0,
    cashFlowData: [],
    expensesByCategory: []
  };

  // Transform backend data for Charts
  // Backend returns DESC order (newest first), so we reverse for chronological chart
  const cashFlowData = (dashboardStats.cashFlowData || []).map((d: any) => ({
    month: d.periodLabel.split(" ")[0], // "Jan 2025" -> "Jan"
    inflow: Number(d.totalRevenue),
    outflow: Number(d.totalExpenses),
  })).reverse();

  // Expenses are already in correct format { category, amount, percentage }
  const expenseByCategory = dashboardStats.expensesByCategory || [];

  return (
    <div className="p-6 space-y-6" data-testid="page-dashboard">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Finance Dashboard</h1>
          <p className="text-muted-foreground">Overview of your financial operations</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Total Revenue"
          value={`$${dashboardStats.totalRevenue.toLocaleString()}`}
          change="+0.0%" // Trend calc requires prev month comparison, can add later
          changeType="neutral"
          icon={<TrendingUp className="h-4 w-4" />}
          subtitle="current month"
        />
        <MetricCard
          title="Total Expenses"
          value={`$${dashboardStats.totalExpenses.toLocaleString()}`}
          change="+0.0%"
          changeType="neutral"
          icon={<Receipt className="h-4 w-4" />}
          subtitle="current month"
        />
        <MetricCard
          title="Net Income"
          value={`$${dashboardStats.netIncome.toLocaleString()}`}
          change="+0.0%"
          changeType="neutral"
          icon={<DollarSign className="h-4 w-4" />}
          subtitle="current month"
        />
        <MetricCard
          title="Pending Approvals"
          value={dashboardStats.pendingApprovals.toString()}
          icon={<FileText className="h-4 w-4" />}
          subtitle="items need review"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base font-medium">Cash Flow Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={cashFlowData}>
                <defs>
                  <linearGradient id="colorInflow" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--chart-1))" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorOutflow" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--chart-5))" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="hsl(var(--chart-5))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="month" className="text-xs" tick={{ fill: "hsl(var(--muted-foreground))" }} />
                <YAxis className="text-xs" tick={{ fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => `$${v / 1000}k`} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--popover))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "6px",
                  }}
                  formatter={(value: number) => [`$${value.toLocaleString()}`, ""]}
                />
                <Area type="monotone" dataKey="inflow" stroke="hsl(var(--chart-1))" fillOpacity={1} fill="url(#colorInflow)" name="Inflow" />
                <Area type="monotone" dataKey="outflow" stroke="hsl(var(--chart-5))" fillOpacity={1} fill="url(#colorOutflow)" name="Outflow" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <ApprovalQueueCard
          pendingInvoices={dashboardStats.pendingInvoices}
          pendingBills={dashboardStats.pendingBills}
          pendingJournals={dashboardStats.pendingJournals}
          pendingPayments={dashboardStats.pendingPayments}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <AgingCard
          title="Accounts Receivable"
          type="ar"
          buckets={dashboardStats.arAging}
          total={dashboardStats.accountsReceivable}
        />
        <AgingCard
          title="Accounts Payable"
          type="ap"
          buckets={dashboardStats.apAging}
          total={dashboardStats.accountsPayable}
        />
        <CloseReadinessCard
          cycleId={dashboardStats.closeCycle.id}
          cycleName={dashboardStats.closeCycle.name}
          completedTasks={dashboardStats.closeCycle.completedTasks}
          totalTasks={dashboardStats.closeCycle.totalTasks}
          blockedTasks={dashboardStats.closeCycle.blockedTasks}
          dueDate={dashboardStats.closeCycle.dueDate}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-medium">Expenses by Category</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={expenseByCategory} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" horizontal={true} vertical={false} />
                <XAxis type="number" tick={{ fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => `$${v / 1000}k`} />
                <YAxis dataKey="category" type="category" tick={{ fill: "hsl(var(--muted-foreground))" }} width={80} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--popover))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "6px",
                  }}
                  formatter={(value: number) => [`$${value.toLocaleString()}`, "Amount"]}
                />
                <Bar dataKey="amount" fill="hsl(var(--chart-2))" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <h3 className="text-base font-medium">Budget Overview</h3>
          {dashboardStats.budgets.map((budget: { name: string; budget: number; actual: number; period: string }) => (
            <BudgetCard
              key={budget.name}
              name={budget.name}
              budget={budget.budget}
              actual={budget.actual}
              period={budget.period}
            />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <MetricCard
          title="Active Customers"
          value={dashboardStats.customersCount.toString()}
          icon={<Users className="h-4 w-4" />}
          subtitle="total active"
        />
        <MetricCard
          title="Active Vendors"
          value={dashboardStats.vendorsCount.toString()}
          icon={<Building2 className="h-4 w-4" />}
          subtitle="total active"
        />
      </div>
    </div>
  );
}
