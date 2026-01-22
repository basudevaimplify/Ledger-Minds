import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import type { Payment, PaymentAllocation } from "@shared/schema";

interface PaymentDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  payment: Payment | null;
}

export function PaymentDetailsDialog({ open, onOpenChange, payment }: PaymentDetailsDialogProps) {
  const { data: allocations = [] } = useQuery<PaymentAllocation[]>({
    queryKey: ["/api/payments", payment?.id, "allocations"],
    enabled: open && !!payment?.id,
  });

  if (!payment) return null;

  const totalAllocated = allocations.reduce((sum, a) => sum + parseFloat(a.amount), 0);
  const unallocated = parseFloat(payment.amount) - totalAllocated;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl" data-testid="dialog-payment-details">
        <DialogHeader>
          <DialogTitle data-testid="text-payment-number">Payment Details - {payment.paymentNumber}</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Type</p>
              <Badge variant={payment.paymentType === "incoming" ? "default" : "secondary"} data-testid="badge-payment-type">
                {payment.paymentType === "incoming" ? "Incoming (Received)" : "Outgoing (Sent)"}
              </Badge>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Status</p>
              <Badge variant={payment.status === "completed" ? "default" : payment.status === "pending" ? "secondary" : "destructive"} data-testid="badge-payment-status">
                {payment.status}
              </Badge>
            </div>
          </div>

          <Separator />

          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Payment Date</p>
              <p className="font-medium" data-testid="text-payment-date">{new Date(payment.paymentDate).toLocaleDateString()}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Amount</p>
              <p className="font-mono font-medium text-lg" data-testid="text-payment-amount">${parseFloat(payment.amount).toFixed(2)}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Payment Method</p>
              <p className="font-medium" data-testid="text-payment-method">{payment.paymentMethod?.replace("_", " ") || "-"}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Reference / Advice #</p>
              <p className="font-medium" data-testid="text-payment-reference">{payment.reference || "-"}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Bank Reference</p>
              <p className="font-medium" data-testid="text-bank-reference">{payment.bankReference || "-"}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Description</p>
              <p className="font-medium" data-testid="text-payment-description">{payment.description || "-"}</p>
            </div>
          </div>

          <Separator />

          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-medium">Allocations</h4>
              <div className="text-sm">
                <span className="text-muted-foreground">Allocated: </span>
                <span className="font-mono font-medium" data-testid="text-total-allocated">${totalAllocated.toFixed(2)}</span>
                {unallocated > 0 && (
                  <>
                    <span className="text-muted-foreground ml-2">Unallocated: </span>
                    <span className="font-mono font-medium text-orange-600" data-testid="text-unallocated">${unallocated.toFixed(2)}</span>
                  </>
                )}
              </div>
            </div>

            {allocations.length > 0 ? (
              <Table data-testid="table-allocations">
                <TableHeader>
                  <TableRow>
                    <TableHead>Type</TableHead>
                    <TableHead>Entity ID</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {allocations.map((alloc) => (
                    <TableRow key={alloc.id} data-testid={`row-allocation-${alloc.id}`}>
                      <TableCell>
                        <Badge variant="outline" data-testid={`badge-entity-type-${alloc.id}`}>
                          {alloc.entityType === "invoice" ? "Invoice" : "Vendor Bill"}
                        </Badge>
                      </TableCell>
                      <TableCell data-testid={`text-entity-id-${alloc.id}`}>{alloc.entityId}</TableCell>
                      <TableCell className="text-right font-mono" data-testid={`text-alloc-amount-${alloc.id}`}>${parseFloat(alloc.amount).toFixed(2)}</TableCell>
                      <TableCell data-testid={`text-alloc-date-${alloc.id}`}>{new Date(alloc.createdAt).toLocaleDateString()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="text-muted-foreground text-sm text-center py-4 bg-muted/50 rounded-md" data-testid="text-no-allocations">
                No allocations yet. This payment is unallocated.
              </p>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
