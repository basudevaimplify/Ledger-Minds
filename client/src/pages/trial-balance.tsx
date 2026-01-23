import { useQuery } from "@tanstack/react-query";
import { Scale, Download, Calendar, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";
import type { ChartOfAccount, FiscalPeriod } from "@shared/schema";

interface TrialBalanceItem {
  account: ChartOfAccount;
  debit: string;
  credit: string;
}

interface TrialBalanceResponse {
  items: TrialBalanceItem[];
  totalDebit: string;
  totalCredit: string;
  isBalanced: boolean;
}

export default function TrialBalance() {
  const [selectedPeriod, setSelectedPeriod] = useState<string>("");

  const { data: periods = [] } = useQuery<FiscalPeriod[]>({
    queryKey: ["/api/fiscal-periods"],
  });

  const trialBalanceUrl = selectedPeriod ? `/api/trial-balance?periodId=${selectedPeriod}` : "/api/trial-balance";
  const { data: trialBalance, isLoading } = useQuery<TrialBalanceResponse>({
    queryKey: [trialBalanceUrl],
  });

  const formatCurrency = (value: string) => {
    const num = parseFloat(value);
    if (num === 0) return "-";
    return `$${num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const groupedItems = trialBalance?.items.reduce((acc, item) => {
    const type = item.account.type;
    if (!acc[type]) acc[type] = [];
    acc[type].push(item);
    return acc;
  }, {} as Record<string, TrialBalanceItem[]>) || {};

  const accountTypeOrder = ["asset", "liability", "equity", "revenue", "expense"];
  const accountTypeLabels: Record<string, string> = {
    asset: "Assets",
    liability: "Liabilities",
    equity: "Equity",
    revenue: "Revenue",
    expense: "Expenses",
  };

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6" data-testid="page-trial-balance">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold">Trial Balance</h1>
          <p className="text-muted-foreground">Summary of all ledger account balances</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Select value={selectedPeriod || "all"} onValueChange={(val) => setSelectedPeriod(val === "all" ? "" : val)}>
            <SelectTrigger className="w-[200px]" data-testid="select-period">
              <Calendar className="h-4 w-4 mr-2" />
              <SelectValue placeholder="All periods" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Periods</SelectItem>
              {periods.map((period) => (
                <SelectItem key={period.id} value={period.id.toString()}>
                  {period.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" data-testid="button-export-trial-balance">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Debits</CardTitle>
            <Scale className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">
              ${parseFloat(trialBalance?.totalDebit || "0").toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Credits</CardTitle>
            <Scale className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">
              ${parseFloat(trialBalance?.totalCredit || "0").toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Balance Status</CardTitle>
            {trialBalance?.isBalanced ? (
              <CheckCircle2 className="h-4 w-4 text-green-500" />
            ) : (
              <AlertCircle className="h-4 w-4 text-red-500" />
            )}
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              {trialBalance?.isBalanced ? (
                <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                  Balanced
                </Badge>
              ) : (
                <Badge variant="destructive">
                  Unbalanced: ${Math.abs(parseFloat(trialBalance?.totalDebit || "0") - parseFloat(trialBalance?.totalCredit || "0")).toFixed(2)}
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Account Balances</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted">
                <tr>
                  <th className="p-3 text-left font-medium">Account Code</th>
                  <th className="p-3 text-left font-medium">Account Name</th>
                  <th className="p-3 text-right font-medium">Debit</th>
                  <th className="p-3 text-right font-medium">Credit</th>
                </tr>
              </thead>
              <tbody>
                {accountTypeOrder.map((type) => {
                  const items = groupedItems[type] || [];
                  if (items.length === 0) return null;

                  const typeDebit = items.reduce((sum, item) => sum + parseFloat(item.debit), 0);
                  const typeCredit = items.reduce((sum, item) => sum + parseFloat(item.credit), 0);

                  return (
                    <tbody key={type}>
                      <tr className="bg-muted/50">
                        <td colSpan={4} className="p-3 font-semibold text-muted-foreground uppercase text-xs tracking-wider">
                          {accountTypeLabels[type]}
                        </td>
                      </tr>
                      {items.map((item) => (
                        <tr key={item.account.id} className="border-t hover-elevate" data-testid={`row-account-${item.account.id}`}>
                          <td className="p-3 font-mono">{item.account.code}</td>
                          <td className="p-3">{item.account.name}</td>
                          <td className="p-3 text-right font-mono">{formatCurrency(item.debit)}</td>
                          <td className="p-3 text-right font-mono">{formatCurrency(item.credit)}</td>
                        </tr>
                      ))}
                      <tr className="border-t bg-muted/30">
                        <td className="p-2"></td>
                        <td className="p-2 text-right text-sm text-muted-foreground">Subtotal {accountTypeLabels[type]}</td>
                        <td className="p-2 text-right font-mono font-medium">{typeDebit > 0 ? formatCurrency(typeDebit.toString()) : "-"}</td>
                        <td className="p-2 text-right font-mono font-medium">{typeCredit > 0 ? formatCurrency(typeCredit.toString()) : "-"}</td>
                      </tr>
                    </tbody>
                  );
                })}
                {(!trialBalance?.items || trialBalance.items.length === 0) && (
                  <tr>
                    <td colSpan={4} className="p-8 text-center text-muted-foreground">
                      No ledger balances recorded yet. Post journal entries to see balances here.
                    </td>
                  </tr>
                )}
              </tbody>
              {trialBalance?.items && trialBalance.items.length > 0 && (
                <tfoot className="bg-muted font-semibold">
                  <tr className="border-t-2">
                    <td colSpan={2} className="p-3">Total</td>
                    <td className="p-3 text-right font-mono">{formatCurrency(trialBalance.totalDebit)}</td>
                    <td className="p-3 text-right font-mono">{formatCurrency(trialBalance.totalCredit)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
