import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Loader2 } from "lucide-react";
import type { Payment, Invoice, VendorBill } from "@shared/schema";

interface AllocationItem {
  entityType: "invoice" | "vendor_bill";
  entityId: number;
  amount: string;
  selected: boolean;
}

interface PaymentAllocationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  payment: Payment | null;
  onSuccess?: () => void;
}

export function PaymentAllocationDialog({ open, onOpenChange, payment, onSuccess }: PaymentAllocationDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [allocations, setAllocations] = useState<AllocationItem[]>([]);

  const { data: invoices = [] } = useQuery<Invoice[]>({
    queryKey: ["/api/invoices"],
    enabled: open && payment?.paymentType === "incoming",
  });

  const { data: bills = [] } = useQuery<VendorBill[]>({
    queryKey: ["/api/vendor-bills"],
    enabled: open && payment?.paymentType === "outgoing",
  });

  const { data: existingAllocations = [] } = useQuery({
    queryKey: ["/api/payments", payment?.id, "allocations"],
    enabled: open && !!payment?.id,
  });

  useEffect(() => {
    if (!open || !payment) {
      setAllocations([]);
      return;
    }

    if (payment.paymentType === "incoming") {
      const unpaidInvoices = invoices.filter(
        (inv) => inv.status === "sent" || inv.status === "partially_paid" || inv.status === "overdue"
      );
      setAllocations(
        unpaidInvoices.map((inv) => ({
          entityType: "invoice" as const,
          entityId: inv.id,
          amount: "0",
          selected: false,
        }))
      );
    } else {
      const unpaidBills = bills.filter(
        (bill) => bill.status === "posted" || bill.status === "partially_paid"
      );
      setAllocations(
        unpaidBills.map((bill) => ({
          entityType: "vendor_bill" as const,
          entityId: bill.id,
          amount: "0",
          selected: false,
        }))
      );
    }
  }, [open, payment, invoices, bills]);

  const mutation = useMutation({
    mutationFn: async () => {
      const selectedAllocations = allocations
        .filter((a) => a.selected && parseFloat(a.amount) > 0)
        .map((a) => ({
          entityType: a.entityType,
          entityId: a.entityId,
          amount: a.amount,
        }));

      if (selectedAllocations.length === 0) {
        throw new Error("No allocations selected");
      }

      // Calculate total and enforce over-allocation prevention
      const requestedTotal = selectedAllocations.reduce((sum, a) => sum + parseFloat(a.amount), 0);
      const paymentAmount = parseFloat(payment?.amount || "0");
      const existingTotal = Array.isArray(existingAllocations) 
        ? existingAllocations.reduce((sum: number, a: { amount: string }) => sum + parseFloat(a.amount), 0)
        : 0;
      const availableAmount = paymentAmount - existingTotal;

      if (requestedTotal > availableAmount) {
        throw new Error(`Total allocation ($${requestedTotal.toFixed(2)}) exceeds available amount ($${availableAmount.toFixed(2)})`);
      }

      return apiRequest("POST", "/api/payments/allocate", {
        paymentId: payment?.id,
        allocations: selectedAllocations,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/payments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/vendor-bills"] });
      toast({ title: "Payment allocated", description: "Allocations have been applied successfully." });
      onOpenChange(false);
      onSuccess?.();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to allocate payment.", variant: "destructive" });
    },
  });

  const toggleSelection = (index: number) => {
    const newAllocations = [...allocations];
    newAllocations[index].selected = !newAllocations[index].selected;
    if (newAllocations[index].selected && newAllocations[index].amount === "0") {
      const item = payment?.paymentType === "incoming" 
        ? invoices.find((i) => i.id === newAllocations[index].entityId)
        : bills.find((b) => b.id === newAllocations[index].entityId);
      if (item) {
        const outstanding = parseFloat(item.totalAmount) - parseFloat(item.paidAmount || "0");
        newAllocations[index].amount = outstanding.toFixed(2);
      }
    }
    setAllocations(newAllocations);
  };

  const updateAmount = (index: number, amount: string) => {
    const newAllocations = [...allocations];
    newAllocations[index].amount = amount;
    setAllocations(newAllocations);
  };

  const totalAllocated = allocations
    .filter((a) => a.selected)
    .reduce((sum, a) => sum + parseFloat(a.amount || "0"), 0);
  
  const paymentAmount = parseFloat(payment?.amount || "0");
  const existingTotal = Array.isArray(existingAllocations) 
    ? existingAllocations.reduce((sum: number, a: { amount: string }) => sum + parseFloat(a.amount), 0)
    : 0;
  const availableAmount = paymentAmount - existingTotal;

  if (!payment) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" data-testid="dialog-payment-allocation">
        <DialogHeader>
          <DialogTitle data-testid="text-allocation-title">Allocate Payment {payment.paymentNumber}</DialogTitle>
          <DialogDescription>
            Payment Amount: ${paymentAmount.toFixed(2)} | Available: ${availableAmount.toFixed(2)} | Allocating: ${totalAllocated.toFixed(2)}
          </DialogDescription>
        </DialogHeader>

        {totalAllocated > availableAmount && (
          <div className="bg-destructive/10 text-destructive p-3 rounded-md text-sm">
            Total allocation (${totalAllocated.toFixed(2)}) exceeds available amount (${availableAmount.toFixed(2)})
          </div>
        )}

        <div className="py-4">
          {payment.paymentType === "incoming" ? (
            <div>
              <h4 className="text-sm font-medium mb-2">Outstanding Invoices</h4>
              {allocations.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12"></TableHead>
                      <TableHead>Invoice #</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="text-right">Paid</TableHead>
                      <TableHead className="text-right">Outstanding</TableHead>
                      <TableHead className="text-right w-32">Allocate</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {allocations.map((alloc, index) => {
                      const invoice = invoices.find((i) => i.id === alloc.entityId);
                      if (!invoice) return null;
                      const outstanding = parseFloat(invoice.totalAmount) - parseFloat(invoice.paidAmount || "0");
                      return (
                        <TableRow key={alloc.entityId}>
                          <TableCell>
                            <Checkbox
                              checked={alloc.selected}
                              onCheckedChange={() => toggleSelection(index)}
                              data-testid={`checkbox-alloc-${index}`}
                            />
                          </TableCell>
                          <TableCell>{invoice.invoiceNumber}</TableCell>
                          <TableCell className="text-right font-mono">${parseFloat(invoice.totalAmount).toFixed(2)}</TableCell>
                          <TableCell className="text-right font-mono">${parseFloat(invoice.paidAmount || "0").toFixed(2)}</TableCell>
                          <TableCell className="text-right font-mono">${outstanding.toFixed(2)}</TableCell>
                          <TableCell className="text-right">
                            <Input
                              type="number"
                              step="0.01"
                              value={alloc.amount}
                              onChange={(e) => updateAmount(index, e.target.value)}
                              disabled={!alloc.selected}
                              className="h-8 text-right font-mono w-28"
                              data-testid={`input-alloc-${index}`}
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              ) : (
                <p className="text-muted-foreground text-sm text-center py-4">No outstanding invoices to allocate</p>
              )}
            </div>
          ) : (
            <div>
              <h4 className="text-sm font-medium mb-2">Outstanding Vendor Bills</h4>
              {allocations.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12"></TableHead>
                      <TableHead>Bill #</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="text-right">Paid</TableHead>
                      <TableHead className="text-right">Outstanding</TableHead>
                      <TableHead className="text-right w-32">Allocate</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {allocations.map((alloc, index) => {
                      const bill = bills.find((b) => b.id === alloc.entityId);
                      if (!bill) return null;
                      const outstanding = parseFloat(bill.totalAmount) - parseFloat(bill.paidAmount || "0");
                      return (
                        <TableRow key={alloc.entityId}>
                          <TableCell>
                            <Checkbox
                              checked={alloc.selected}
                              onCheckedChange={() => toggleSelection(index)}
                              data-testid={`checkbox-alloc-${index}`}
                            />
                          </TableCell>
                          <TableCell>{bill.billNumber}</TableCell>
                          <TableCell className="text-right font-mono">${parseFloat(bill.totalAmount).toFixed(2)}</TableCell>
                          <TableCell className="text-right font-mono">${parseFloat(bill.paidAmount || "0").toFixed(2)}</TableCell>
                          <TableCell className="text-right font-mono">${outstanding.toFixed(2)}</TableCell>
                          <TableCell className="text-right">
                            <Input
                              type="number"
                              step="0.01"
                              value={alloc.amount}
                              onChange={(e) => updateAmount(index, e.target.value)}
                              disabled={!alloc.selected}
                              className="h-8 text-right font-mono w-28"
                              data-testid={`input-alloc-${index}`}
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              ) : (
                <p className="text-muted-foreground text-sm text-center py-4">No outstanding bills to allocate</p>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-allocation">
            Cancel
          </Button>
          <Button
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending || totalAllocated === 0 || totalAllocated > availableAmount}
            data-testid="button-apply-allocation"
          >
            {mutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Apply Allocation
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
