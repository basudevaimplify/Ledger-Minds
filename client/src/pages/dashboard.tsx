import { useQuery } from "@tanstack/react-query";
import { TrendingUp, DollarSign, Receipt, FileText, Users, Building2 } from "lucide-react";
import { MetricCard, BudgetCard, AgingCard, ApprovalQueueCard, CloseReadinessCard } from "@/components/dashboard-cards";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";

const cashFlowData = [
  { month: "Jan", inflow: 45000, outflow: 32000 },
  { month: "Feb", inflow: 52000, outflow: 38000 },
  { month: "Mar", inflow: 48000, outflow: 35000 },
  { month: "Apr", inflow: 61000, outflow: 42000 },
  { month: "May", inflow: 55000, outflow: 39000 },
  { month: "Jun", inflow: 67000, outflow: 45000 },
];

const expenseByCategory = [
  { category: "Payroll", amount: 85000 },
  { category: "Software", amount: 12000 },
  { category: "Marketing", amount: 8500 },
  { category: "Office", amount: 6200 },
  { category: "Travel", amount: 4800 },
  { category: "Other", amount: 3500 },
];

export default function Dashboard() {
  const { data: stats, isLoading } = useQuery({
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

  const dashboardStats = stats || {
    totalRevenue: 328500,
    totalExpenses: 191000,
    netIncome: 137500,
    accountsReceivable: 85400,
    accountsPayable: 42300,
    pendingApprovals: 12,
    customersCount: 48,
    vendorsCount: 32,
    arAging: [
      { label: "Current", amount: 45000, count: 8 },
      { label: "1-30 days", amount: 22400, count: 5 },
      { label: "31-60 days", amount: 12000, count: 3 },
      { label: "61-90 days", amount: 4000, count: 2 },
      { label: "90+ days", amount: 2000, count: 1 },
    ],
    apAging: [
      { label: "Current", amount: 18000, count: 6 },
      { label: "1-30 days", amount: 14300, count: 4 },
      { label: "31-60 days", amount: 7000, count: 2 },
      { label: "61-90 days", amount: 2000, count: 1 },
      { label: "90+ days", amount: 1000, count: 1 },
    ],
    budgets: [
      { name: "Marketing", budget: 15000, actual: 12500, period: "Q4 2024" },
      { name: "Engineering", budget: 95000, actual: 102000, period: "Q4 2024" },
      { name: "Operations", budget: 25000, actual: 21000, period: "Q4 2024" },
    ],
    closeCycle: {
      id: 1,
      name: "Q4 2024",
      completedTasks: 8,
      totalTasks: 12,
      blockedTasks: 1,
      dueDate: "Jan 15, 2025",
    },
    pendingInvoices: 5,
    pendingBills: 3,
    pendingJournals: 2,
    pendingPayments: 2,
  };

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
          change="+12.5%"
          changeType="positive"
          icon={<TrendingUp className="h-4 w-4" />}
          subtitle="vs last month"
        />
        <MetricCard
          title="Total Expenses"
          value={`$${dashboardStats.totalExpenses.toLocaleString()}`}
          change="+8.2%"
          changeType="negative"
          icon={<Receipt className="h-4 w-4" />}
          subtitle="vs last month"
        />
        <MetricCard
          title="Net Income"
          value={`$${dashboardStats.netIncome.toLocaleString()}`}
          change="+18.3%"
          changeType="positive"
          icon={<DollarSign className="h-4 w-4" />}
          subtitle="vs last month"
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
