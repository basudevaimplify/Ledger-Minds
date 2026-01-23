import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { 
  TrendingUp, TrendingDown, DollarSign, Wallet, CreditCard, 
  ArrowUpRight, ArrowDownRight, Clock, RefreshCw, Building2,
  BarChart3, PieChart, Calendar, AlertCircle, CheckCircle2
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, 
  ResponsiveContainer, BarChart, Bar, LineChart, Line, Cell
} from "recharts";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface MisDashboardData {
  revenue: number;
  revenueChange: number;
  expenses: number;
  expenseChange: number;
  netProfit: number;
  netProfitChange: number;
  netProfitMargin: number;
  cashBalance: number;
  burnRate: number;
  runwayMonths: number | null;
  bankAccounts: {
    id: number;
    name: string;
    bank: string;
    balance: number;
    type: string;
    currency: string;
  }[];
  receivables: number;
  payables: number;
  dso: number;
  dsoChange: number;
  dpo: number;
  dpoChange: number;
  expensesByCategory: { category: string; amount: number; percentage: number }[];
  monthlyTrend: {
    period: string;
    revenue: number;
    expenses: number;
    netProfit: number;
    burnRate: number;
    cash: number;
  }[];
  lastSyncedAt: string | null;
  syncIntegrations: {
    id: number;
    name: string;
    status: string;
    lastSyncAt: string | null;
    lastSyncStatus: string | null;
  }[];
  currentPeriod: {
    year: number;
    month: number;
    label: string;
  };
}

function MetricCard({ 
  title, 
  value, 
  change, 
  icon, 
  subtitle,
  format = "currency" 
}: { 
  title: string; 
  value: number | string; 
  change?: number; 
  icon: React.ReactNode; 
  subtitle?: string;
  format?: "currency" | "number" | "days" | "months" | "percent";
}) {
  const formatValue = (val: number | string) => {
    if (typeof val === "string") return val;
    switch (format) {
      case "currency": return `₹${val.toLocaleString("en-IN")}`;
      case "days": return `${val} days`;
      case "months": return `${val} months`;
      case "percent": return `${val}%`;
      default: return val.toLocaleString();
    }
  };

  const isPositive = change !== undefined && change >= 0;
  const showChange = change !== undefined && change !== 0;

  return (
    <Card className="hover-elevate" data-testid={`metric-card-${title.toLowerCase().replace(/\s+/g, "-")}`}>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <div className="h-8 w-8 rounded-md bg-primary/10 flex items-center justify-center text-primary">
          {icon}
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold font-mono">{formatValue(value)}</div>
        <div className="flex items-center gap-2 mt-1">
          {showChange && (
            <Badge variant={isPositive ? "default" : "destructive"} className="text-xs">
              {isPositive ? <ArrowUpRight className="h-3 w-3 mr-1" /> : <ArrowDownRight className="h-3 w-3 mr-1" />}
              {Math.abs(change).toFixed(1)}%
            </Badge>
          )}
          {subtitle && <span className="text-xs text-muted-foreground">{subtitle}</span>}
        </div>
      </CardContent>
    </Card>
  );
}

function BurnRateCard({ burnRate, runwayMonths, cashBalance }: { burnRate: number; runwayMonths: number | null; cashBalance: number }) {
  const runwayColor = runwayMonths === null ? "muted" : runwayMonths > 12 ? "green" : runwayMonths > 6 ? "amber" : "red";
  
  return (
    <Card className="hover-elevate" data-testid="card-burn-rate">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm font-medium">Burn Rate & Runway</CardTitle>
          <div className="h-8 w-8 rounded-md bg-orange-500/10 flex items-center justify-center text-orange-600">
            <TrendingDown className="h-4 w-4" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-sm text-muted-foreground">Monthly Burn</span>
            <span className="text-lg font-bold font-mono">₹{burnRate.toLocaleString("en-IN")}</span>
          </div>
        </div>
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-muted-foreground">Runway</span>
            <Badge variant={runwayMonths && runwayMonths > 12 ? "default" : "destructive"}>
              {runwayMonths ? `${runwayMonths.toFixed(1)} months` : "N/A"}
            </Badge>
          </div>
          {runwayMonths && (
            <Progress 
              value={Math.min((runwayMonths / 24) * 100, 100)} 
              className="h-2"
            />
          )}
        </div>
        <div className="pt-2 border-t">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Cash Balance</span>
            <span className="text-base font-semibold font-mono">₹{cashBalance.toLocaleString("en-IN")}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function CashPositionCard({ bankAccounts }: { bankAccounts: MisDashboardData["bankAccounts"] }) {
  const total = bankAccounts.reduce((sum, acc) => sum + acc.balance, 0);
  
  return (
    <Card className="hover-elevate" data-testid="card-cash-position">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm font-medium">Cash Position</CardTitle>
          <div className="h-8 w-8 rounded-md bg-green-500/10 flex items-center justify-center text-green-600">
            <Wallet className="h-4 w-4" />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold font-mono mb-4">₹{total.toLocaleString("en-IN")}</div>
        
        {bankAccounts.length > 0 ? (
          <div className="space-y-3">
            {bankAccounts.map((acc) => (
              <div key={acc.id} className="flex items-center justify-between py-2 border-b last:border-0">
                <div>
                  <div className="font-medium text-sm">{acc.name}</div>
                  <div className="text-xs text-muted-foreground">{acc.bank}</div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-sm">₹{acc.balance.toLocaleString("en-IN")}</div>
                  <Badge variant="secondary" className="text-xs">{acc.type}</Badge>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-sm text-muted-foreground">No bank accounts configured</div>
        )}
      </CardContent>
    </Card>
  );
}

function AgingMetricsCard({ 
  receivables, 
  payables, 
  dso, 
  dsoChange, 
  dpo, 
  dpoChange 
}: { 
  receivables: number; 
  payables: number; 
  dso: number; 
  dsoChange: number;
  dpo: number; 
  dpoChange: number;
}) {
  return (
    <Card className="hover-elevate" data-testid="card-aging-metrics">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">Receivables & Payables</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="p-3 rounded-lg bg-green-500/5 border border-green-500/20">
            <div className="flex items-center gap-2 mb-1">
              <TrendingUp className="h-4 w-4 text-green-600" />
              <span className="text-xs text-muted-foreground">Receivables</span>
            </div>
            <div className="text-lg font-bold font-mono">₹{receivables.toLocaleString("en-IN")}</div>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-xs">DSO:</span>
              <Badge variant="secondary" className="text-xs">{dso} days</Badge>
              {dsoChange !== 0 && (
                <span className={`text-xs ${dsoChange < 0 ? "text-green-600" : "text-red-600"}`}>
                  {dsoChange > 0 ? "+" : ""}{dsoChange.toFixed(1)}%
                </span>
              )}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-amber-500/5 border border-amber-500/20">
            <div className="flex items-center gap-2 mb-1">
              <CreditCard className="h-4 w-4 text-amber-600" />
              <span className="text-xs text-muted-foreground">Payables</span>
            </div>
            <div className="text-lg font-bold font-mono">₹{payables.toLocaleString("en-IN")}</div>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-xs">DPO:</span>
              <Badge variant="secondary" className="text-xs">{dpo} days</Badge>
              {dpoChange !== 0 && (
                <span className={`text-xs ${dpoChange > 0 ? "text-green-600" : "text-red-600"}`}>
                  {dpoChange > 0 ? "+" : ""}{dpoChange.toFixed(1)}%
                </span>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function SyncStatusCard({ 
  integrations, 
  lastSyncedAt,
  onSync 
}: { 
  integrations: MisDashboardData["syncIntegrations"]; 
  lastSyncedAt: string | null;
  onSync: (id: number) => void;
}) {
  return (
    <Card data-testid="card-sync-status">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm font-medium">Data Sync Status</CardTitle>
          <div className="h-8 w-8 rounded-md bg-blue-500/10 flex items-center justify-center text-blue-600">
            <RefreshCw className="h-4 w-4" />
          </div>
        </div>
        {lastSyncedAt && (
          <CardDescription className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            Last synced: {new Date(lastSyncedAt).toLocaleString()}
          </CardDescription>
        )}
      </CardHeader>
      <CardContent>
        {integrations.length > 0 ? (
          <div className="space-y-3">
            {integrations.map((int) => (
              <div key={int.id} className="flex items-center justify-between py-2 border-b last:border-0">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <div className="font-medium text-sm">{int.name}</div>
                    {int.lastSyncAt && (
                      <div className="text-xs text-muted-foreground">
                        {new Date(int.lastSyncAt).toLocaleDateString()}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={int.status === "connected" ? "default" : "secondary"}>
                    {int.status === "connected" ? (
                      <><CheckCircle2 className="h-3 w-3 mr-1" /> Connected</>
                    ) : (
                      <><AlertCircle className="h-3 w-3 mr-1" /> {int.status}</>
                    )}
                  </Badge>
                  {int.status === "connected" && (
                    <Button 
                      size="sm" 
                      variant="ghost"
                      onClick={() => onSync(int.id)}
                      data-testid={`button-sync-${int.id}`}
                    >
                      <RefreshCw className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-sm text-muted-foreground py-4 text-center">
            No integrations configured. Connect Zoho Books or Tally Prime in Settings.
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function MisDashboard() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("overview");

  const { data: dashboard, isLoading } = useQuery<MisDashboardData>({
    queryKey: ["/api/mis/dashboard"],
  });

  const syncMutation = useMutation({
    mutationFn: async (integrationId: number) => {
      return apiRequest("POST", `/api/integrations/${integrationId}/sync`, { syncType: "manual" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/mis/dashboard"] });
      toast({ title: "Sync started", description: "Data sync has been initiated." });
    },
    onError: () => {
      toast({ title: "Sync failed", description: "Failed to trigger sync.", variant: "destructive" });
    },
  });

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-32" />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  const data = dashboard || {
    revenue: 0,
    revenueChange: 0,
    expenses: 0,
    expenseChange: 0,
    netProfit: 0,
    netProfitChange: 0,
    netProfitMargin: 0,
    cashBalance: 0,
    burnRate: 0,
    runwayMonths: null,
    bankAccounts: [],
    receivables: 0,
    payables: 0,
    dso: 0,
    dsoChange: 0,
    dpo: 0,
    dpoChange: 0,
    expensesByCategory: [],
    monthlyTrend: [],
    lastSyncedAt: null,
    syncIntegrations: [],
    currentPeriod: { year: 2026, month: 1, label: "Jan 2026" },
  };

  return (
    <div className="p-6 space-y-6" data-testid="page-mis-dashboard">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-semibold">MIS Dashboard</h1>
          <p className="text-muted-foreground">
            Financial metrics and KPIs for {data.currentPeriod.label}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {data.lastSyncedAt && (
            <Badge variant="secondary" className="text-xs">
              <Clock className="h-3 w-3 mr-1" />
              Synced: {new Date(data.lastSyncedAt).toLocaleDateString()}
            </Badge>
          )}
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList>
          <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
          <TabsTrigger value="pnl" data-testid="tab-pnl">P&L Trend</TabsTrigger>
          <TabsTrigger value="cash" data-testid="tab-cash">Cash Flow</TabsTrigger>
          <TabsTrigger value="aging" data-testid="tab-aging">Aging</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              title="Revenue"
              value={data.revenue}
              change={data.revenueChange}
              icon={<TrendingUp className="h-4 w-4" />}
              subtitle="vs last month"
            />
            <MetricCard
              title="Expenses"
              value={data.expenses}
              change={data.expenseChange}
              icon={<TrendingDown className="h-4 w-4" />}
              subtitle="vs last month"
            />
            <MetricCard
              title="Net Profit"
              value={data.netProfit}
              change={data.netProfitChange}
              icon={<DollarSign className="h-4 w-4" />}
              subtitle="vs last month"
            />
            <MetricCard
              title="Profit Margin"
              value={data.netProfitMargin}
              icon={<BarChart3 className="h-4 w-4" />}
              format="percent"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base font-medium">Net Profit Trend</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={280}>
                  <AreaChart data={data.monthlyTrend}>
                    <defs>
                      <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--chart-1))" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="period" tick={{ fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis tick={{ fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => `₹${v / 1000}k`} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--popover))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "6px",
                      }}
                      formatter={(value: number) => [`₹${value.toLocaleString("en-IN")}`, ""]}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="netProfit" 
                      stroke="hsl(var(--chart-1))" 
                      fillOpacity={1} 
                      fill="url(#colorProfit)" 
                      name="Net Profit" 
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <BurnRateCard 
              burnRate={data.burnRate} 
              runwayMonths={data.runwayMonths} 
              cashBalance={data.cashBalance} 
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <CashPositionCard bankAccounts={data.bankAccounts} />
            <AgingMetricsCard
              receivables={data.receivables}
              payables={data.payables}
              dso={data.dso}
              dsoChange={data.dsoChange}
              dpo={data.dpo}
              dpoChange={data.dpoChange}
            />
            <SyncStatusCard
              integrations={data.syncIntegrations}
              lastSyncedAt={data.lastSyncedAt}
              onSync={(id) => syncMutation.mutate(id)}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base font-medium">Expenses by Category</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={data.expensesByCategory} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" horizontal vertical={false} />
                    <XAxis type="number" tick={{ fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => `₹${v / 1000}k`} />
                    <YAxis dataKey="category" type="category" tick={{ fill: "hsl(var(--muted-foreground))" }} width={100} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--popover))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "6px",
                      }}
                      formatter={(value: number) => [`₹${value.toLocaleString("en-IN")}`, "Amount"]}
                    />
                    <Bar dataKey="amount" fill="hsl(var(--chart-2))" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base font-medium">Revenue vs Expenses</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={data.monthlyTrend}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="period" tick={{ fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis tick={{ fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => `₹${v / 1000}k`} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--popover))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "6px",
                      }}
                      formatter={(value: number) => [`₹${value.toLocaleString("en-IN")}`, ""]}
                    />
                    <Line type="monotone" dataKey="revenue" stroke="hsl(var(--chart-1))" strokeWidth={2} name="Revenue" />
                    <Line type="monotone" dataKey="expenses" stroke="hsl(var(--chart-5))" strokeWidth={2} name="Expenses" />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="pnl" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Profit & Loss Trend (12 Months)</CardTitle>
              <CardDescription>Monthly revenue, expenses, and net profit</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={400}>
                <AreaChart data={data.monthlyTrend}>
                  <defs>
                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--chart-1))" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colorExpenses" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--chart-5))" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(var(--chart-5))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="period" tick={{ fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tick={{ fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => `₹${v / 100000}L`} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--popover))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "6px",
                    }}
                    formatter={(value: number) => [`₹${value.toLocaleString("en-IN")}`, ""]}
                  />
                  <Area type="monotone" dataKey="revenue" stroke="hsl(var(--chart-1))" fillOpacity={1} fill="url(#colorRevenue)" name="Revenue" />
                  <Area type="monotone" dataKey="expenses" stroke="hsl(var(--chart-5))" fillOpacity={1} fill="url(#colorExpenses)" name="Expenses" />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="cash" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <CashPositionCard bankAccounts={data.bankAccounts} />
            <BurnRateCard 
              burnRate={data.burnRate} 
              runwayMonths={data.runwayMonths} 
              cashBalance={data.cashBalance} 
            />
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Cash Balance Trend</CardTitle>
              <CardDescription>Monthly cash position over time</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={data.monthlyTrend}>
                  <defs>
                    <linearGradient id="colorCash" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--chart-3))" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(var(--chart-3))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="period" tick={{ fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tick={{ fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => `₹${v / 100000}L`} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--popover))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "6px",
                    }}
                    formatter={(value: number) => [`₹${value.toLocaleString("en-IN")}`, "Cash"]}
                  />
                  <Area type="monotone" dataKey="cash" stroke="hsl(var(--chart-3))" fillOpacity={1} fill="url(#colorCash)" />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="aging" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <AgingMetricsCard
              receivables={data.receivables}
              payables={data.payables}
              dso={data.dso}
              dsoChange={data.dsoChange}
              dpo={data.dpo}
              dpoChange={data.dpoChange}
            />
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
