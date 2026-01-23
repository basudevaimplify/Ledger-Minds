import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, FileText, Download, Clock, Loader2, CreditCard, Upload } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable, Column, StatusBadge } from "@/components/data-table";
import { MetricCard } from "@/components/dashboard-cards";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { VendorBill, Vendor, Payment } from "@shared/schema";
import { VendorBillDialog } from "@/components/vendor-bill-dialog";
import { BillUploadDialog } from "@/components/bill-upload-dialog";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface AgingData {
  vendors: Array<{
    vendor: Vendor;
    current: string;
    days1to30: string;
    days31to60: string;
    days61to90: string;
    over90: string;
    total: string;
  }>;
  totals: {
    current: string;
    days1to30: string;
    days31to60: string;
    days61to90: string;
    over90: string;
    total: string;
  };
}

export default function AccountsPayable() {
  const { toast } = useToast();
  const { hasPermission } = useAuth();
  const canCreateBills = hasPermission("create_bills");
  const canApproveBills = hasPermission("approve_bills");
  const canCreatePayments = hasPermission("create_payments");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedBill, setSelectedBill] = useState<VendorBill | null>(null);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [paymentBill, setPaymentBill] = useState<VendorBill | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split("T")[0]);
  const [paymentMethod, setPaymentMethod] = useState("bank_transfer");
  const [multiPayDialogOpen, setMultiPayDialogOpen] = useState(false);
  const [selectedBillIds, setSelectedBillIds] = useState<Set<number>>(new Set());
  const [multiPayAmount, setMultiPayAmount] = useState("");
  const [multiPayDate, setMultiPayDate] = useState(new Date().toISOString().split("T")[0]);
  const [multiPayMethod, setMultiPayMethod] = useState("bank_transfer");
  const [billAllocations, setBillAllocations] = useState<Record<number, string>>({});
  const [useExistingPayment, setUseExistingPayment] = useState(false);
  const [selectedPaymentId, setSelectedPaymentId] = useState<number | null>(null);
  const [bulkUploadOpen, setBulkUploadOpen] = useState(false);

  const { data: bills = [], isLoading } = useQuery<VendorBill[]>({
    queryKey: ["/api/vendor-bills"],
  });

  const { data: vendors = [] } = useQuery<Vendor[]>({
    queryKey: ["/api/vendors"],
  });

  const { data: stats } = useQuery<{
    totalOutstanding: number;
    overdueAmount: number;
    pendingApproval: number;
    dueThisWeek: number;
  }>({
    queryKey: ["/api/vendor-bills/stats"],
  });

  const { data: aging } = useQuery<AgingData>({
    queryKey: ["/api/ap-aging"],
  });

  const { data: payments = [] } = useQuery<Payment[]>({
    queryKey: ["/api/payments"],
  });

  const getVendorName = (vendorId: number) => {
    const vendor = vendors.find(v => v.id === vendorId);
    return vendor?.name || `Vendor ${vendorId}`;
  };

  const columns: Column<VendorBill>[] = [
    { key: "billNumber", header: "Bill #", sortable: true },
    {
      key: "vendorId",
      header: "Vendor",
      render: (bill) => <span className="font-medium">{getVendorName(bill.vendorId)}</span>,
    },
    {
      key: "billDate",
      header: "Date",
      sortable: true,
      render: (bill) => new Date(bill.billDate).toLocaleDateString(),
    },
    {
      key: "dueDate",
      header: "Due Date",
      sortable: true,
      render: (bill) => new Date(bill.dueDate).toLocaleDateString(),
    },
    {
      key: "totalAmount",
      header: "Amount",
      className: "text-right font-mono",
      render: (bill) => `$${Number(bill.totalAmount).toLocaleString()}`,
    },
    {
      key: "paidAmount",
      header: "Paid",
      className: "text-right font-mono",
      render: (bill) => `$${Number(bill.paidAmount || 0).toLocaleString()}`,
    },
    {
      key: "status",
      header: "Status",
      render: (bill) => <StatusBadge status={bill.status} />,
    },
  ];

  const approveMutation = useMutation({
    mutationFn: (billId: number) => apiRequest("POST", `/api/vendor-bills/${billId}/approve`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vendor-bills"] });
      toast({ title: "Bill approved", description: "The bill has been approved and is ready for posting." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const postMutation = useMutation({
    mutationFn: (billId: number) => apiRequest("POST", `/api/vendor-bills/${billId}/post`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vendor-bills"] });
      toast({ title: "Bill posted", description: "The bill has been posted to the ledger." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const paymentMutation = useMutation({
    mutationFn: (data: { billId: number; amount: string; paymentDate: string; paymentMethod: string }) =>
      apiRequest("POST", `/api/vendor-bills/${data.billId}/record-payment`, {
        amount: data.amount,
        paymentDate: data.paymentDate,
        paymentMethod: data.paymentMethod,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vendor-bills"] });
      queryClient.invalidateQueries({ queryKey: ["/api/payments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ap-aging"] });
      setPaymentDialogOpen(false);
      setPaymentBill(null);
      setPaymentAmount("");
      toast({ title: "Payment recorded", description: "Payment has been recorded against the bill." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const multiPayMutation = useMutation({
    mutationFn: (data: { amount: string; paymentDate: string; paymentMethod: string; allocations: Array<{ vendorBillId: number; amount: string }> }) =>
      apiRequest("POST", "/api/payments/allocate", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vendor-bills"] });
      queryClient.invalidateQueries({ queryKey: ["/api/payments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ap-aging"] });
      setMultiPayDialogOpen(false);
      setSelectedBillIds(new Set());
      setBillAllocations({});
      setMultiPayAmount("");
      toast({ title: "Payment allocated", description: "Payment has been allocated across selected bills." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const handleRecordPayment = () => {
    if (!paymentBill || !paymentAmount) return;
    paymentMutation.mutate({
      billId: paymentBill.id,
      amount: paymentAmount,
      paymentDate,
      paymentMethod,
    });
  };

  const handleMultiPay = () => {
    const allocations = Array.from(selectedBillIds)
      .map(billId => ({
        vendorBillId: billId,
        amount: billAllocations[billId] || "0",
      }))
      .filter(a => parseFloat(a.amount) > 0);

    if (allocations.length === 0) {
      toast({ title: "Error", description: "Please allocate amounts to at least one bill", variant: "destructive" });
      return;
    }

    const totalAllocated = allocations.reduce((sum, a) => sum + parseFloat(a.amount), 0);
    
    const payload: any = { allocations };
    
    if (useExistingPayment && selectedPaymentId) {
      payload.paymentId = selectedPaymentId;
    } else {
      payload.amount = totalAllocated.toFixed(2);
      payload.paymentDate = multiPayDate;
      payload.paymentMethod = multiPayMethod;
    }
    
    multiPayMutation.mutate(payload);
  };

  const openMultiPayDialog = () => {
    const payableBills = bills.filter(b => b.status === "posted" || b.status === "partially_paid");
    if (payableBills.length === 0) {
      toast({ title: "No bills to pay", description: "No posted bills available for payment", variant: "destructive" });
      return;
    }
    setSelectedBillIds(new Set());
    setBillAllocations({});
    setMultiPayDate(new Date().toISOString().split("T")[0]);
    setUseExistingPayment(false);
    setSelectedPaymentId(null);
    setMultiPayDialogOpen(true);
  };

  const getAvailablePayments = () => {
    return payments.filter(p => p.paymentType === "outgoing" && p.status === "completed");
  };

  const toggleBillSelection = (billId: number, outstanding: number) => {
    const newSet = new Set(selectedBillIds);
    if (newSet.has(billId)) {
      newSet.delete(billId);
      const newAllocs = { ...billAllocations };
      delete newAllocs[billId];
      setBillAllocations(newAllocs);
    } else {
      newSet.add(billId);
      setBillAllocations(prev => ({ ...prev, [billId]: outstanding.toFixed(2) }));
    }
    setSelectedBillIds(newSet);
  };

  const getTotalAllocated = () => {
    return Object.values(billAllocations).reduce((sum, amt) => sum + parseFloat(amt || "0"), 0);
  };

  const openPaymentDialog = (bill: VendorBill) => {
    const outstanding = Number(bill.totalAmount) - Number(bill.paidAmount || 0);
    setPaymentBill(bill);
    setPaymentAmount(outstanding.toFixed(2));
    setPaymentDate(new Date().toISOString().split("T")[0]);
    setPaymentDialogOpen(true);
  };

  const getActions = (bill: VendorBill) => {
    const actions: Array<{ label: string; onClick: () => void; variant?: "destructive" }> = [
      { label: "View Details", onClick: () => { setSelectedBill(bill); setDialogOpen(true); } },
    ];
    
    if (bill.status === "draft" && canApproveBills) {
      actions.push({ label: "Approve", onClick: () => approveMutation.mutate(bill.id) });
    }
    if (bill.status === "approved" && hasPermission("posting")) {
      actions.push({ label: "Post", onClick: () => postMutation.mutate(bill.id) });
    }
    if ((bill.status === "posted" || bill.status === "partially_paid") && canCreatePayments) {
      actions.push({ label: "Record Payment", onClick: () => openPaymentDialog(bill) });
    }
    
    return actions;
  };

  const apStats = stats || {
    totalOutstanding: 0,
    overdueAmount: 0,
    pendingApproval: 0,
    dueThisWeek: 0,
  };

  const draftBills = bills.filter((b) => b.status === "draft");
  const approvedBills = bills.filter((b) => b.status === "approved");
  const postedBills = bills.filter((b) => b.status === "posted" || b.status === "partially_paid");
  const paidBills = bills.filter((b) => b.status === "paid");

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
    <div className="p-6 space-y-6" data-testid="page-accounts-payable">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Accounts Payable</h1>
          <p className="text-muted-foreground">Manage vendor bills and payments</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" data-testid="button-export-ap">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
          {canCreatePayments && (
            <Button variant="outline" onClick={openMultiPayDialog} data-testid="button-pay-multiple">
              <CreditCard className="h-4 w-4 mr-2" />
              Pay Multiple Bills
            </Button>
          )}
          {canCreateBills && (
            <Button variant="outline" onClick={() => setBulkUploadOpen(true)} data-testid="button-bulk-upload">
              <Upload className="h-4 w-4 mr-2" />
              Bulk Upload
            </Button>
          )}
          {canCreateBills && (
            <Button onClick={() => { setSelectedBill(null); setDialogOpen(true); }} data-testid="button-new-bill">
              <Plus className="h-4 w-4 mr-2" />
              New Bill
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Total Outstanding"
          value={`$${apStats.totalOutstanding.toLocaleString()}`}
          icon={<FileText className="h-4 w-4" />}
        />
        <MetricCard
          title="Overdue"
          value={`$${apStats.overdueAmount.toLocaleString()}`}
          icon={<FileText className="h-4 w-4" />}
          changeType="negative"
        />
        <MetricCard
          title="Due This Week"
          value={`$${apStats.dueThisWeek.toLocaleString()}`}
          icon={<FileText className="h-4 w-4" />}
        />
        <MetricCard
          title="Pending Approval"
          value={apStats.pendingApproval.toString()}
          icon={<FileText className="h-4 w-4" />}
          subtitle="bills"
        />
      </div>

      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all" data-testid="tab-all-bills">All Bills ({bills.length})</TabsTrigger>
          <TabsTrigger value="draft" data-testid="tab-draft-bills">Draft ({draftBills.length})</TabsTrigger>
          <TabsTrigger value="approved" data-testid="tab-approved-bills">Approved ({approvedBills.length})</TabsTrigger>
          <TabsTrigger value="posted" data-testid="tab-posted-bills">Posted ({postedBills.length})</TabsTrigger>
          <TabsTrigger value="paid" data-testid="tab-paid-bills">Paid ({paidBills.length})</TabsTrigger>
          <TabsTrigger value="aging" data-testid="tab-aging">AP Aging</TabsTrigger>
        </TabsList>
        <TabsContent value="all" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable
                data={bills}
                columns={columns}
                searchKey="billNumber"
                searchPlaceholder="Search bills..."
                onRowClick={(bill) => {
                  setSelectedBill(bill);
                  setDialogOpen(true);
                }}
                actions={getActions}
                emptyMessage="No vendor bills found. Create your first bill to get started."
              />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="draft" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable
                data={draftBills}
                columns={columns}
                searchKey="billNumber"
                actions={getActions}
                emptyMessage="No draft bills"
              />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="approved" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable
                data={approvedBills}
                columns={columns}
                searchKey="billNumber"
                actions={getActions}
                emptyMessage="No approved bills"
              />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="posted" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable
                data={postedBills}
                columns={columns}
                searchKey="billNumber"
                actions={getActions}
                emptyMessage="No posted bills"
              />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="paid" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable
                data={paidBills}
                columns={columns}
                searchKey="billNumber"
                actions={getActions}
                emptyMessage="No paid bills"
              />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="aging" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                AP Aging Summary
              </CardTitle>
            </CardHeader>
            <CardContent>
              {aging && aging.vendors.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-3 px-2 font-medium">Vendor</th>
                        <th className="text-right py-3 px-2 font-medium">Current</th>
                        <th className="text-right py-3 px-2 font-medium">1-30 Days</th>
                        <th className="text-right py-3 px-2 font-medium">31-60 Days</th>
                        <th className="text-right py-3 px-2 font-medium">61-90 Days</th>
                        <th className="text-right py-3 px-2 font-medium">90+ Days</th>
                        <th className="text-right py-3 px-2 font-medium">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {aging.vendors.map((row) => (
                        <tr key={row.vendor.id} className="border-b hover-elevate">
                          <td className="py-3 px-2 font-medium">{row.vendor.name}</td>
                          <td className="py-3 px-2 text-right font-mono">${Number(row.current).toLocaleString()}</td>
                          <td className="py-3 px-2 text-right font-mono">${Number(row.days1to30).toLocaleString()}</td>
                          <td className="py-3 px-2 text-right font-mono">${Number(row.days31to60).toLocaleString()}</td>
                          <td className="py-3 px-2 text-right font-mono">${Number(row.days61to90).toLocaleString()}</td>
                          <td className="py-3 px-2 text-right font-mono text-destructive">${Number(row.over90).toLocaleString()}</td>
                          <td className="py-3 px-2 text-right font-mono font-semibold">${Number(row.total).toLocaleString()}</td>
                        </tr>
                      ))}
                      <tr className="bg-muted/50 font-semibold">
                        <td className="py-3 px-2">Total</td>
                        <td className="py-3 px-2 text-right font-mono">${Number(aging.totals.current).toLocaleString()}</td>
                        <td className="py-3 px-2 text-right font-mono">${Number(aging.totals.days1to30).toLocaleString()}</td>
                        <td className="py-3 px-2 text-right font-mono">${Number(aging.totals.days31to60).toLocaleString()}</td>
                        <td className="py-3 px-2 text-right font-mono">${Number(aging.totals.days61to90).toLocaleString()}</td>
                        <td className="py-3 px-2 text-right font-mono text-destructive">${Number(aging.totals.over90).toLocaleString()}</td>
                        <td className="py-3 px-2 text-right font-mono">${Number(aging.totals.total).toLocaleString()}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-muted-foreground text-center py-8">No outstanding payables to display</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <VendorBillDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        bill={selectedBill}
        onSuccess={() => {
          setDialogOpen(false);
          setSelectedBill(null);
        }}
      />

      <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Payment</DialogTitle>
            <DialogDescription>
              Record a payment for bill {paymentBill?.billNumber}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Outstanding Amount</Label>
              <p className="text-lg font-mono font-semibold">
                ${paymentBill ? (Number(paymentBill.totalAmount) - Number(paymentBill.paidAmount || 0)).toLocaleString() : 0}
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="payment-amount">Payment Amount</Label>
              <Input
                id="payment-amount"
                type="number"
                step="0.01"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                data-testid="input-payment-amount"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="payment-date">Payment Date</Label>
              <Input
                id="payment-date"
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                data-testid="input-payment-date"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="payment-method">Payment Method</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger data-testid="select-payment-method">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                  <SelectItem value="check">Check</SelectItem>
                  <SelectItem value="credit_card">Credit Card</SelectItem>
                  <SelectItem value="cash">Cash</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPaymentDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleRecordPayment} disabled={paymentMutation.isPending} data-testid="button-confirm-payment">
              {paymentMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Record Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={multiPayDialogOpen} onOpenChange={setMultiPayDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Pay Multiple Bills</DialogTitle>
            <DialogDescription>
              Select bills and allocate payment amounts
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Payment Source</Label>
              <div className="flex gap-4">
                <Button
                  type="button"
                  variant={!useExistingPayment ? "default" : "outline"}
                  size="sm"
                  onClick={() => { setUseExistingPayment(false); setSelectedPaymentId(null); }}
                  data-testid="button-new-payment"
                >
                  Create New Payment
                </Button>
                <Button
                  type="button"
                  variant={useExistingPayment ? "default" : "outline"}
                  size="sm"
                  onClick={() => setUseExistingPayment(true)}
                  disabled={getAvailablePayments().length === 0}
                  data-testid="button-existing-payment"
                >
                  Use Existing Payment
                </Button>
              </div>
            </div>

            {useExistingPayment ? (
              <div className="space-y-2">
                <Label>Select Payment</Label>
                <Select 
                  value={selectedPaymentId?.toString() || ""} 
                  onValueChange={(val) => setSelectedPaymentId(parseInt(val))}
                >
                  <SelectTrigger data-testid="select-existing-payment">
                    <SelectValue placeholder="Select a payment to allocate" />
                  </SelectTrigger>
                  <SelectContent>
                    {getAvailablePayments().map((payment) => (
                      <SelectItem key={payment.id} value={payment.id.toString()}>
                        {payment.paymentNumber} - ${Number(payment.amount).toLocaleString()} ({new Date(payment.paymentDate).toLocaleDateString()})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="multi-pay-date">Payment Date</Label>
                  <Input
                    id="multi-pay-date"
                    type="date"
                    value={multiPayDate}
                    onChange={(e) => setMultiPayDate(e.target.value)}
                    data-testid="input-multi-pay-date"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="multi-pay-method">Payment Method</Label>
                  <Select value={multiPayMethod} onValueChange={setMultiPayMethod}>
                    <SelectTrigger data-testid="select-multi-pay-method">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                      <SelectItem value="check">Check</SelectItem>
                      <SelectItem value="credit_card">Credit Card</SelectItem>
                      <SelectItem value="cash">Cash</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label>Select Bills to Pay</Label>
              <ScrollArea className="h-64 border rounded-md p-2">
                {bills
                  .filter(b => b.status === "posted" || b.status === "partially_paid")
                  .map(bill => {
                    const outstanding = Number(bill.totalAmount) - Number(bill.paidAmount || 0);
                    return (
                      <div key={bill.id} className="flex items-center gap-3 py-2 border-b last:border-0">
                        <Checkbox
                          checked={selectedBillIds.has(bill.id)}
                          onCheckedChange={() => toggleBillSelection(bill.id, outstanding)}
                          data-testid={`checkbox-bill-${bill.id}`}
                        />
                        <div className="flex-1">
                          <div className="flex justify-between">
                            <span className="font-medium">{bill.billNumber}</span>
                            <span className="text-muted-foreground">{getVendorName(bill.vendorId)}</span>
                          </div>
                          <div className="flex justify-between text-sm text-muted-foreground">
                            <span>Due: {new Date(bill.dueDate).toLocaleDateString()}</span>
                            <span className="font-mono">Outstanding: ${outstanding.toLocaleString()}</span>
                          </div>
                        </div>
                        {selectedBillIds.has(bill.id) && (
                          <div className="w-32">
                            <Input
                              type="number"
                              step="0.01"
                              value={billAllocations[bill.id] || ""}
                              onChange={(e) => setBillAllocations(prev => ({ ...prev, [bill.id]: e.target.value }))}
                              placeholder="Amount"
                              className="text-right font-mono"
                              data-testid={`input-alloc-${bill.id}`}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
              </ScrollArea>
            </div>
            <div className="flex justify-between items-center pt-2 border-t">
              <span className="text-muted-foreground">{selectedBillIds.size} bills selected</span>
              <span className="font-semibold">Total: <span className="font-mono">${getTotalAllocated().toLocaleString()}</span></span>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMultiPayDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleMultiPay} 
              disabled={multiPayMutation.isPending || selectedBillIds.size === 0}
              data-testid="button-confirm-multi-pay"
            >
              {multiPayMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Allocate Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <BillUploadDialog
        open={bulkUploadOpen}
        onOpenChange={setBulkUploadOpen}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ["/api/vendor-bills"] });
          setBulkUploadOpen(false);
        }}
      />
    </div>
  );
}
