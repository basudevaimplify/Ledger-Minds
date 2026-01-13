import { useQuery } from "@tanstack/react-query";
import { RefreshCcw, Upload, CheckCircle, AlertTriangle, HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { DataTable, Column, StatusBadge } from "@/components/data-table";
import type { BankTransaction } from "@shared/schema";

const columns: Column<BankTransaction>[] = [
  {
    key: "transactionDate",
    header: "Date",
    sortable: true,
    render: (tx) => new Date(tx.transactionDate).toLocaleDateString(),
  },
  { key: "description", header: "Description" },
  { key: "reference", header: "Reference" },
  {
    key: "amount",
    header: "Amount",
    className: "text-right font-mono",
    render: (tx) => (
      <span className={tx.type === "credit" ? "text-green-600" : ""}>
        {tx.type === "debit" ? "-" : "+"}${Math.abs(Number(tx.amount)).toLocaleString()}
      </span>
    ),
  },
  {
    key: "matchStatus",
    header: "Status",
    render: (tx) => <StatusBadge status={tx.matchStatus} />,
  },
];

export default function Reconciliation() {
  const { data: transactions = [], isLoading } = useQuery<BankTransaction[]>({
    queryKey: ["/api/bank-transactions"],
  });

  const matched = transactions.filter((t) => t.matchStatus === "matched").length;
  const unmatched = transactions.filter((t) => t.matchStatus === "unmatched").length;
  const exceptions = transactions.filter((t) => t.matchStatus === "exception").length;
  const total = transactions.length;
  const matchPercentage = total > 0 ? Math.round((matched / total) * 100) : 0;

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24" />)}
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6" data-testid="page-reconciliation">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Bank Reconciliation</h1>
          <p className="text-muted-foreground">Match bank transactions to system records</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" data-testid="button-upload-statement">
            <Upload className="h-4 w-4 mr-2" />
            Import Statement
          </Button>
          <Button data-testid="button-auto-match">
            <RefreshCcw className="h-4 w-4 mr-2" />
            Auto-Match
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="hover-elevate">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Match Rate</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{matchPercentage}%</div>
            <Progress value={matchPercentage} className="h-2 mt-2" />
          </CardContent>
        </Card>
        <Card className="hover-elevate">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Matched</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{matched}</div>
            <p className="text-xs text-muted-foreground">transactions</p>
          </CardContent>
        </Card>
        <Card className="hover-elevate">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Needs Review</CardTitle>
            <HelpCircle className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">{unmatched}</div>
            <p className="text-xs text-muted-foreground">transactions</p>
          </CardContent>
        </Card>
        <Card className={`hover-elevate ${exceptions > 0 ? "border-destructive/30" : ""}`}>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Exceptions</CardTitle>
            <AlertTriangle className={`h-4 w-4 ${exceptions > 0 ? "text-destructive" : "text-muted-foreground"}`} />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${exceptions > 0 ? "text-destructive" : ""}`}>{exceptions}</div>
            <p className="text-xs text-muted-foreground">need attention</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-medium">Bank Transactions</CardTitle>
            <div className="flex gap-2">
              <Badge variant="outline">{matched} Matched</Badge>
              <Badge variant="secondary">{unmatched} Unmatched</Badge>
              {exceptions > 0 && <Badge variant="destructive">{exceptions} Exceptions</Badge>}
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <DataTable
            data={transactions}
            columns={columns}
            searchKey="description"
            searchPlaceholder="Search transactions..."
            actions={(tx) => [
              { label: "Match", onClick: () => {} },
              { label: "Create Record", onClick: () => {} },
              { label: "Mark Exception", onClick: () => {}, variant: "destructive" },
            ]}
            emptyMessage="No bank transactions. Import a statement to get started."
          />
        </CardContent>
      </Card>
    </div>
  );
}
