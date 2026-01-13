import { TrendingUp, TrendingDown, DollarSign, Receipt, FileText, AlertTriangle, CheckCircle, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

interface MetricCardProps {
  title: string;
  value: string;
  change?: string;
  changeType?: "positive" | "negative" | "neutral";
  icon: React.ReactNode;
  subtitle?: string;
}

export function MetricCard({ title, value, change, changeType = "neutral", icon, subtitle }: MetricCardProps) {
  return (
    <Card className="hover-elevate">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <div className="h-8 w-8 rounded-md bg-primary/10 flex items-center justify-center text-primary">
          {icon}
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold font-mono">{value}</div>
        <div className="flex items-center gap-2 mt-1">
          {change && (
            <div className={`flex items-center text-xs ${
              changeType === "positive" ? "text-green-600 dark:text-green-400" :
              changeType === "negative" ? "text-red-600 dark:text-red-400" :
              "text-muted-foreground"
            }`}>
              {changeType === "positive" && <TrendingUp className="h-3 w-3 mr-1" />}
              {changeType === "negative" && <TrendingDown className="h-3 w-3 mr-1" />}
              {change}
            </div>
          )}
          {subtitle && <span className="text-xs text-muted-foreground">{subtitle}</span>}
        </div>
      </CardContent>
    </Card>
  );
}

interface BudgetCardProps {
  name: string;
  budget: number;
  actual: number;
  period: string;
}

export function BudgetCard({ name, budget, actual, period }: BudgetCardProps) {
  const percentage = Math.min((actual / budget) * 100, 100);
  const variance = actual - budget;
  const isOverBudget = actual > budget;

  return (
    <Card className="hover-elevate">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium">{name}</CardTitle>
          <Badge variant={isOverBudget ? "destructive" : "secondary"} className="text-xs">
            {period}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Actual</span>
            <span className="font-mono font-medium">${actual.toLocaleString()}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Budget</span>
            <span className="font-mono">${budget.toLocaleString()}</span>
          </div>
          <Progress value={percentage} className={`h-2 ${isOverBudget ? "[&>div]:bg-destructive" : ""}`} />
          <div className={`text-xs flex items-center justify-end ${isOverBudget ? "text-destructive" : "text-green-600 dark:text-green-400"}`}>
            {isOverBudget ? (
              <>
                <TrendingUp className="h-3 w-3 mr-1" />
                ${Math.abs(variance).toLocaleString()} over
              </>
            ) : (
              <>
                <TrendingDown className="h-3 w-3 mr-1" />
                ${Math.abs(variance).toLocaleString()} under
              </>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

interface AgingBucket {
  label: string;
  amount: number;
  count: number;
}

interface AgingCardProps {
  title: string;
  type: "ar" | "ap";
  buckets: AgingBucket[];
  total: number;
}

export function AgingCard({ title, type, buckets, total }: AgingCardProps) {
  const colorClass = type === "ar" ? "text-green-600 dark:text-green-400" : "text-amber-600 dark:text-amber-400";
  const bgClass = type === "ar" ? "bg-green-500/10" : "bg-amber-500/10";

  return (
    <Card className="hover-elevate">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium">{title}</CardTitle>
          <div className={`h-8 w-8 rounded-md ${bgClass} flex items-center justify-center ${colorClass}`}>
            {type === "ar" ? <TrendingUp className="h-4 w-4" /> : <Receipt className="h-4 w-4" />}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold font-mono mb-3">${total.toLocaleString()}</div>
        <div className="space-y-2">
          {buckets.map((bucket) => (
            <div key={bucket.label} className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">{bucket.label}</span>
              <div className="flex items-center gap-2">
                <span className="font-mono">${bucket.amount.toLocaleString()}</span>
                <Badge variant="outline" className="text-xs">{bucket.count}</Badge>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

interface ApprovalQueueCardProps {
  pendingInvoices: number;
  pendingBills: number;
  pendingJournals: number;
  pendingPayments: number;
}

export function ApprovalQueueCard({ pendingInvoices, pendingBills, pendingJournals, pendingPayments }: ApprovalQueueCardProps) {
  const total = pendingInvoices + pendingBills + pendingJournals + pendingPayments;

  return (
    <Card className="hover-elevate border-amber-500/30">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium">Pending Approvals</CardTitle>
          <div className="h-8 w-8 rounded-md bg-amber-500/10 flex items-center justify-center text-amber-600">
            <Clock className="h-4 w-4" />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold mb-3">{total}</div>
        <div className="space-y-2">
          {pendingInvoices > 0 && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Invoices</span>
              <Badge variant="secondary">{pendingInvoices}</Badge>
            </div>
          )}
          {pendingBills > 0 && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Vendor Bills</span>
              <Badge variant="secondary">{pendingBills}</Badge>
            </div>
          )}
          {pendingJournals > 0 && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Journals</span>
              <Badge variant="secondary">{pendingJournals}</Badge>
            </div>
          )}
          {pendingPayments > 0 && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Payments</span>
              <Badge variant="secondary">{pendingPayments}</Badge>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

interface CloseReadinessCardProps {
  cycleId: number;
  cycleName: string;
  completedTasks: number;
  totalTasks: number;
  blockedTasks: number;
  dueDate: string;
}

export function CloseReadinessCard({ cycleName, completedTasks, totalTasks, blockedTasks, dueDate }: CloseReadinessCardProps) {
  const percentage = Math.round((completedTasks / totalTasks) * 100);
  const isReady = completedTasks === totalTasks;

  return (
    <Card className={`hover-elevate ${isReady ? "border-green-500/30" : blockedTasks > 0 ? "border-red-500/30" : ""}`}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium">Period Close</CardTitle>
          <div className={`h-8 w-8 rounded-md flex items-center justify-center ${
            isReady ? "bg-green-500/10 text-green-600" : 
            blockedTasks > 0 ? "bg-red-500/10 text-red-600" :
            "bg-primary/10 text-primary"
          }`}>
            {isReady ? <CheckCircle className="h-4 w-4" /> : 
             blockedTasks > 0 ? <AlertTriangle className="h-4 w-4" /> :
             <Clock className="h-4 w-4" />}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between mb-2">
          <span className="font-medium">{cycleName}</span>
          <Badge variant={isReady ? "default" : "secondary"}>{percentage}%</Badge>
        </div>
        <Progress value={percentage} className={`h-2 ${isReady ? "[&>div]:bg-green-500" : ""}`} />
        <div className="flex items-center justify-between mt-3 text-sm">
          <span className="text-muted-foreground">{completedTasks}/{totalTasks} tasks</span>
          <span className="text-muted-foreground">Due: {dueDate}</span>
        </div>
        {blockedTasks > 0 && (
          <div className="flex items-center gap-1 mt-2 text-xs text-red-600 dark:text-red-400">
            <AlertTriangle className="h-3 w-3" />
            {blockedTasks} blocked tasks
          </div>
        )}
      </CardContent>
    </Card>
  );
}
