import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { RefreshCcw, Upload, CheckCircle, AlertTriangle, HelpCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable, Column, StatusBadge } from "@/components/data-table";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { ImportStatementDialog } from "@/components/import-statement-dialog";
import { MatchTransactionDialog } from "@/components/match-transaction-dialog";
import type { BankTransaction } from "@shared/schema";

interface ReconciliationStats {
  matched: number;
  unmatched: number;
  exceptions: number;
  total: number;
  matchRate: number;
}

const columns: Column<BankTransaction>[] = [
  {
    key: "transactionDate",
    header: "Date",
    sortable: true,
    render: (tx) => new Date(tx.transactionDate).toLocaleDateString(),
  },
  { 
    key: "description", 
    header: "Description",
    render: (tx) => (
      <span className="max-w-48 truncate block">{tx.description || "-"}</span>
    ),
  },
  { key: "reference", header: "Reference" },
  {
    key: "amount",
    header: "Amount",
    className: "text-right font-mono",
    render: (tx) => (
      <span className={tx.type === "credit" ? "text-green-600" : ""}>
        {tx.type === "debit" ? "-" : "+"}${Math.abs(Number(tx.amount)).toLocaleString(undefined, { minimumFractionDigits: 2 })}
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
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [matchDialogOpen, setMatchDialogOpen] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<BankTransaction | null>(null);

  const { data: transactions = [], isLoading } = useQuery<BankTransaction[]>({
    queryKey: ["/api/bank-transactions"],
  });

  const { data: stats } = useQuery<ReconciliationStats>({
    queryKey: ["/api/reconciliation/stats"],
  });

  const autoMatchMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/reconciliation/auto-match");
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/bank-transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/reconciliation/stats"] });
      toast({ 
        title: "Auto-match complete", 
        description: `Found ${data?.suggestions?.length || 0} potential matches.` 
      });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to run auto-match.", variant: "destructive" });
    },
  });

  const unmatchMutation = useMutation({
    mutationFn: async (transactionId: number) => {
      return apiRequest("POST", `/api/bank-transactions/${transactionId}/unmatch`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bank-transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/reconciliation/stats"] });
      toast({ title: "Unmatched", description: "Transaction has been unmatched." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to unmatch transaction.", variant: "destructive" });
    },
  });

  const exceptionMutation = useMutation({
    mutationFn: async (transactionId: number) => {
      return apiRequest("POST", `/api/bank-transactions/${transactionId}/exception`, { reason: "Marked from reconciliation page" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bank-transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/reconciliation/stats"] });
      toast({ title: "Marked as exception" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to mark as exception.", variant: "destructive" });
    },
  });

  const openMatchDialog = (tx: BankTransaction) => {
    setSelectedTransaction(tx);
    setMatchDialogOpen(true);
  };

  const getActions = (tx: BankTransaction) => {
    const actions: Array<{ label: string; onClick: () => void; variant?: "destructive" }> = [];
    
    if (tx.matchStatus === "unmatched") {
      actions.push({ label: "Match", onClick: () => openMatchDialog(tx) });
      actions.push({ label: "Mark Exception", onClick: () => exceptionMutation.mutate(tx.id), variant: "destructive" });
    } else if (tx.matchStatus === "matched") {
      actions.push({ label: "View Match", onClick: () => openMatchDialog(tx) });
      actions.push({ label: "Unmatch", onClick: () => unmatchMutation.mutate(tx.id) });
    } else if (tx.matchStatus === "exception") {
      actions.push({ label: "Resolve", onClick: () => openMatchDialog(tx) });
    }
    
    return actions;
  };

  const reconStats: ReconciliationStats = stats || {
    matched: transactions.filter(t => t.matchStatus === "matched").length,
    unmatched: transactions.filter(t => t.matchStatus === "unmatched").length,
    exceptions: transactions.filter(t => t.matchStatus === "exception").length,
    total: transactions.length,
    matchRate: transactions.length > 0 
      ? Math.round((transactions.filter(t => t.matchStatus === "matched").length / transactions.length) * 100) 
      : 0,
  };

  const unmatchedTransactions = transactions.filter(t => t.matchStatus === "unmatched");
  const matchedTransactions = transactions.filter(t => t.matchStatus === "matched");
  const exceptionTransactions = transactions.filter(t => t.matchStatus === "exception");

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
          <Button variant="outline" onClick={() => setImportDialogOpen(true)} data-testid="button-upload-statement">
            <Upload className="h-4 w-4 mr-2" />
            Import Statement
          </Button>
          <Button 
            onClick={() => autoMatchMutation.mutate()} 
            disabled={autoMatchMutation.isPending || unmatchedTransactions.length === 0}
            data-testid="button-auto-match"
          >
            {autoMatchMutation.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <RefreshCcw className="h-4 w-4 mr-2" />
            )}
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
            <div className="text-2xl font-bold" data-testid="text-match-rate">{reconStats.matchRate}%</div>
            <Progress value={reconStats.matchRate} className="h-2 mt-2" />
          </CardContent>
        </Card>
        <Card className="hover-elevate">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Matched</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600" data-testid="text-matched-count">{reconStats.matched}</div>
            <p className="text-xs text-muted-foreground">transactions</p>
          </CardContent>
        </Card>
        <Card className="hover-elevate">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Needs Review</CardTitle>
            <HelpCircle className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600" data-testid="text-unmatched-count">{reconStats.unmatched}</div>
            <p className="text-xs text-muted-foreground">transactions</p>
          </CardContent>
        </Card>
        <Card className={`hover-elevate ${reconStats.exceptions > 0 ? "border-destructive/30" : ""}`}>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Exceptions</CardTitle>
            <AlertTriangle className={`h-4 w-4 ${reconStats.exceptions > 0 ? "text-destructive" : "text-muted-foreground"}`} />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${reconStats.exceptions > 0 ? "text-destructive" : ""}`} data-testid="text-exceptions-count">{reconStats.exceptions}</div>
            <p className="text-xs text-muted-foreground">need attention</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all" data-testid="tab-all-transactions">All ({transactions.length})</TabsTrigger>
          <TabsTrigger value="unmatched" data-testid="tab-unmatched">Needs Review ({unmatchedTransactions.length})</TabsTrigger>
          <TabsTrigger value="matched" data-testid="tab-matched">Matched ({matchedTransactions.length})</TabsTrigger>
          <TabsTrigger value="exceptions" data-testid="tab-exceptions">Exceptions ({exceptionTransactions.length})</TabsTrigger>
        </TabsList>
        
        <TabsContent value="all" className="mt-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-medium">Bank Transactions</CardTitle>
                <div className="flex gap-2">
                  <Badge variant="outline">{reconStats.matched} Matched</Badge>
                  <Badge variant="secondary">{reconStats.unmatched} Unmatched</Badge>
                  {reconStats.exceptions > 0 && <Badge variant="destructive">{reconStats.exceptions} Exceptions</Badge>}
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <DataTable
                data={transactions}
                columns={columns}
                searchKey="description"
                searchPlaceholder="Search transactions..."
                actions={getActions}
                emptyMessage="No bank transactions. Import a statement to get started."
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="unmatched" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable
                data={unmatchedTransactions}
                columns={columns}
                searchKey="description"
                searchPlaceholder="Search unmatched..."
                actions={getActions}
                emptyMessage="All transactions are matched!"
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="matched" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable
                data={matchedTransactions}
                columns={columns}
                searchKey="description"
                searchPlaceholder="Search matched..."
                actions={getActions}
                emptyMessage="No matched transactions yet."
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="exceptions" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable
                data={exceptionTransactions}
                columns={columns}
                searchKey="description"
                searchPlaceholder="Search exceptions..."
                actions={getActions}
                emptyMessage="No exceptions. Great job!"
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <ImportStatementDialog
        open={importDialogOpen}
        onOpenChange={setImportDialogOpen}
      />

      <MatchTransactionDialog
        open={matchDialogOpen}
        onOpenChange={setMatchDialogOpen}
        transaction={selectedTransaction}
      />
    </div>
  );
}
