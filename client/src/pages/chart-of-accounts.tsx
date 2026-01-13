import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, ClipboardList, Download, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { ChartOfAccount } from "@shared/schema";

function AccountRow({ account, level = 0 }: { account: ChartOfAccount; level?: number }) {
  const getTypeColor = (type: string) => {
    switch (type) {
      case "asset": return "bg-green-500/10 text-green-700 dark:text-green-400";
      case "liability": return "bg-red-500/10 text-red-700 dark:text-red-400";
      case "equity": return "bg-purple-500/10 text-purple-700 dark:text-purple-400";
      case "revenue": return "bg-blue-500/10 text-blue-700 dark:text-blue-400";
      case "expense": return "bg-amber-500/10 text-amber-700 dark:text-amber-400";
      default: return "bg-muted text-muted-foreground";
    }
  };

  return (
    <div
      className="flex items-center gap-4 px-4 py-3 border-b border-border last:border-0 hover-elevate"
      style={{ paddingLeft: `${1 + level * 1.5}rem` }}
      data-testid={`coa-row-${account.id}`}
    >
      <span className="font-mono text-sm text-muted-foreground w-20">{account.code}</span>
      <span className="flex-1 font-medium">{account.name}</span>
      <Badge variant="outline" className={`capitalize ${getTypeColor(account.type)}`}>
        {account.type}
      </Badge>
      <Badge variant={account.isActive ? "default" : "secondary"}>
        {account.isActive ? "Active" : "Inactive"}
      </Badge>
      <Button variant="ghost" size="icon">
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}

export default function ChartOfAccounts() {
  const { data: accounts = [], isLoading } = useQuery<ChartOfAccount[]>({
    queryKey: ["/api/chart-of-accounts"],
  });

  const groupedAccounts = {
    asset: accounts.filter((a) => a.type === "asset"),
    liability: accounts.filter((a) => a.type === "liability"),
    equity: accounts.filter((a) => a.type === "equity"),
    revenue: accounts.filter((a) => a.type === "revenue"),
    expense: accounts.filter((a) => a.type === "expense"),
  };

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6" data-testid="page-chart-of-accounts">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Chart of Accounts</h1>
          <p className="text-muted-foreground">Manage your ledger account structure</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" data-testid="button-export-coa">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Button data-testid="button-new-account">
            <Plus className="h-4 w-4 mr-2" />
            New Account
          </Button>
        </div>
      </div>

      {accounts.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <ClipboardList className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground mb-4">No accounts found. Set up your chart of accounts to get started.</p>
            <Button data-testid="button-setup-coa">
              <Plus className="h-4 w-4 mr-2" />
              Set Up Chart of Accounts
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedAccounts).map(([type, typeAccounts]) => (
            typeAccounts.length > 0 && (
              <Card key={type}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-medium capitalize">{type} Accounts</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  {typeAccounts.map((account) => (
                    <AccountRow key={account.id} account={account} />
                  ))}
                </CardContent>
              </Card>
            )
          ))}
        </div>
      )}
    </div>
  );
}
