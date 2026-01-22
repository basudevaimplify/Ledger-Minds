import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Loader2, Check, ArrowRight, FileText, Receipt, CreditCard, Link2 } from "lucide-react";
import type { BankTransaction, Payment } from "@shared/schema";

interface MatchSuggestion {
  type: "payment" | "invoice" | "vendor_bill";
  id: number;
  reference: string;
  amount: string;
  date: Date;
  confidence: number;
  matchType: string;
}

interface MatchTransactionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction: BankTransaction | null;
  onSuccess?: () => void;
}

export function MatchTransactionDialog({ open, onOpenChange, transaction, onSuccess }: MatchTransactionDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery<{ transaction: BankTransaction; suggestions: MatchSuggestion[] }>({
    queryKey: ["/api/bank-transactions", transaction?.id, "suggestions"],
    enabled: open && !!transaction?.id,
  });

  const { data: matchedPayment } = useQuery<Payment>({
    queryKey: ["/api/payments", transaction?.matchedPaymentId],
    enabled: open && !!transaction?.matchedPaymentId,
  });

  const matchMutation = useMutation({
    mutationFn: async (paymentId: number) => {
      return apiRequest("POST", `/api/bank-transactions/${transaction?.id}/match`, { paymentId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bank-transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/reconciliation/stats"] });
      toast({ title: "Transaction matched", description: "The transaction has been matched successfully." });
      onOpenChange(false);
      onSuccess?.();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to match transaction.", variant: "destructive" });
    },
  });

  const createPaymentMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/bank-transactions/${transaction?.id}/create-payment`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bank-transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/payments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/reconciliation/stats"] });
      toast({ title: "Payment created", description: "A new payment has been created and matched to this transaction." });
      onOpenChange(false);
      onSuccess?.();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create payment.", variant: "destructive" });
    },
  });

  const exceptionMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/bank-transactions/${transaction?.id}/exception`, { reason: "Manually marked as exception" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bank-transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/reconciliation/stats"] });
      toast({ title: "Marked as exception", description: "The transaction has been marked for review." });
      onOpenChange(false);
      onSuccess?.();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to mark as exception.", variant: "destructive" });
    },
  });

  if (!transaction) return null;

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "payment": return <CreditCard className="h-4 w-4" />;
      case "invoice": return <Receipt className="h-4 w-4" />;
      case "vendor_bill": return <FileText className="h-4 w-4" />;
      default: return null;
    }
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 80) return "bg-green-500";
    if (confidence >= 60) return "bg-yellow-500";
    return "bg-orange-500";
  };

  const getConfidenceLabel = (confidence: number) => {
    if (confidence >= 80) return "High";
    if (confidence >= 60) return "Medium";
    return "Low";
  };

  const isMatched = transaction.matchStatus === "matched";
  const paymentSuggestions = data?.suggestions?.filter(s => s.type === "payment") || [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto" data-testid="dialog-match-transaction">
        <DialogHeader>
          <DialogTitle>{isMatched ? "Transaction Match Details" : "Match Transaction"}</DialogTitle>
          <DialogDescription>
            {isMatched 
              ? "View the matched payment for this bank transaction."
              : "Select a matching payment or create a new record."
            }
          </DialogDescription>
        </DialogHeader>

        <div className="bg-muted p-4 rounded-lg mb-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Bank Transaction</p>
              <p className="font-medium" data-testid="text-tx-description">{transaction.description || "No description"}</p>
              <p className="text-sm text-muted-foreground">
                {new Date(transaction.transactionDate).toLocaleDateString()}
                {transaction.reference && <span className="ml-2">• Ref: {transaction.reference}</span>}
              </p>
            </div>
            <div className="text-right">
              <Badge variant={transaction.type === "credit" ? "default" : "secondary"} data-testid="badge-tx-type">
                {transaction.type === "credit" ? "Credit" : "Debit"}
              </Badge>
              <p className={`text-xl font-mono font-bold mt-1 ${transaction.type === "credit" ? "text-green-600" : ""}`} data-testid="text-tx-amount">
                {transaction.type === "credit" ? "+" : "-"}${Math.abs(parseFloat(transaction.amount)).toFixed(2)}
              </p>
            </div>
          </div>
        </div>

        {isMatched && matchedPayment ? (
          <div className="space-y-4">
            <h4 className="text-sm font-medium text-muted-foreground">Matched To</h4>
            <div className="border rounded-lg p-4 bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-900">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-green-100 dark:bg-green-900 rounded-md">
                    <Link2 className="h-4 w-4 text-green-600" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{matchedPayment.paymentNumber}</span>
                      <Badge variant="outline" className="text-xs">Payment</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {new Date(matchedPayment.paymentDate).toLocaleDateString()} • ${parseFloat(matchedPayment.amount).toFixed(2)}
                    </p>
                  </div>
                </div>
                <Badge variant="default" className="bg-green-600">
                  <Check className="h-3 w-3 mr-1" />
                  Matched
                </Badge>
              </div>
            </div>
          </div>
        ) : isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : paymentSuggestions.length > 0 ? (
          <div className="space-y-4">
            <h4 className="text-sm font-medium text-muted-foreground">Payment Matches</h4>
            <div className="space-y-2">
              {paymentSuggestions.map((suggestion) => (
                <div
                  key={`${suggestion.type}-${suggestion.id}`}
                  className="border rounded-lg p-4 hover-elevate cursor-pointer transition-colors"
                  onClick={() => matchMutation.mutate(suggestion.id)}
                  data-testid={`suggestion-${suggestion.type}-${suggestion.id}`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-muted rounded-md">
                        {getTypeIcon(suggestion.type)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{suggestion.reference}</span>
                          <Badge variant="outline" className="text-xs">Payment</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {new Date(suggestion.date).toLocaleDateString()} • ${parseFloat(suggestion.amount).toFixed(2)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">Confidence: {getConfidenceLabel(suggestion.confidence)}</p>
                        <div className="flex items-center gap-2">
                          <Progress value={suggestion.confidence} className={`h-2 w-16`} />
                          <span className="text-sm font-medium">{suggestion.confidence}%</span>
                        </div>
                      </div>
                      <Button 
                        size="sm" 
                        disabled={matchMutation.isPending}
                        onClick={(e) => {
                          e.stopPropagation();
                          matchMutation.mutate(suggestion.id);
                        }}
                        data-testid={`button-match-${suggestion.id}`}
                      >
                        {matchMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="text-center py-6 text-muted-foreground">
            <p>No matching payments found for this transaction.</p>
            <p className="text-sm mt-1">Create a new payment record or mark as exception.</p>
          </div>
        )}

        {!isMatched && (
          <div className="border-t pt-4 mt-4">
            <p className="text-sm font-medium mb-3">Actions</p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => createPaymentMutation.mutate()}
                disabled={createPaymentMutation.isPending}
                data-testid="button-create-payment"
              >
                {createPaymentMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                <ArrowRight className="h-4 w-4 mr-2" />
                Create Payment Record
              </Button>
              <Button
                variant="outline"
                onClick={() => exceptionMutation.mutate()}
                disabled={exceptionMutation.isPending}
                className="text-destructive hover:text-destructive"
                data-testid="button-mark-exception"
              >
                {exceptionMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Mark as Exception
              </Button>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-4 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-close-match-dialog">
            {isMatched ? "Close" : "Cancel"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
