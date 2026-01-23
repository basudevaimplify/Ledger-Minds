import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, FileText, Download, Send, Check, X, DollarSign, Clock, RefreshCw, Mail } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable, Column, StatusBadge } from "@/components/data-table";
import { MetricCard } from "@/components/dashboard-cards";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Invoice, Customer } from "@shared/schema";
import { InvoiceDialog } from "@/components/invoice-dialog";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface AgingData {
  customer: Customer;
  current: string;
  days1to30: string;
  days31to60: string;
  days61to90: string;
  over90: string;
  total: string;
}

export default function AccountsReceivable() {
  const { toast } = useToast();
  const { hasPermission } = useAuth();
  const canCreateInvoices = hasPermission("create_invoices");
  const canApproveInvoices = hasPermission("approve_invoices");
  const canCreatePayments = hasPermission("create_payments");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [paymentInvoice, setPaymentInvoice] = useState<Invoice | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split("T")[0]);
  const [paymentMethod, setPaymentMethod] = useState("bank_transfer");
  const [sendDialogOpen, setSendDialogOpen] = useState(false);
  const [sendInvoice, setSendInvoice] = useState<Invoice | null>(null);
  const [recipientEmail, setRecipientEmail] = useState("");

  const { data: invoices = [], isLoading } = useQuery<Invoice[]>({
    queryKey: ["/api/invoices"],
  });

  const { data: customers = [] } = useQuery<Customer[]>({
    queryKey: ["/api/customers"],
  });

  const { data: aging } = useQuery<AgingData[]>({
    queryKey: ["/api/ar-aging"],
  });

  const { data: stats } = useQuery<{
    totalOutstanding: number;
    overdueAmount: number;
    pendingApproval: number;
    dueThisWeek: number;
  }>({
    queryKey: ["/api/invoices/stats"],
  });

  const getCustomerName = (customerId: number) => {
    const customer = customers.find(c => c.id === customerId);
    return customer?.name || `Customer ${customerId}`;
  };

  const submitMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("POST", `/api/invoices/${id}/submit`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      toast({ title: "Invoice submitted for approval" });
    },
    onError: () => toast({ title: "Error", description: "Failed to submit invoice", variant: "destructive" }),
  });

  const approveMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("POST", `/api/invoices/${id}/approve`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      toast({ title: "Invoice approved" });
    },
    onError: () => toast({ title: "Error", description: "Failed to approve invoice", variant: "destructive" }),
  });

  const rejectMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("POST", `/api/invoices/${id}/reject`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      toast({ title: "Invoice rejected", description: "Returned to draft status" });
    },
    onError: () => toast({ title: "Error", description: "Failed to reject invoice", variant: "destructive" }),
  });

  const sendMutation = useMutation({
    mutationFn: async ({ id, recipientEmail }: { id: number; recipientEmail: string }) =>
      apiRequest("POST", `/api/invoices/${id}/send`, { recipientEmail }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      setSendDialogOpen(false);
      toast({ title: "Invoice sent", description: "Invoice marked as sent" });
    },
    onError: () => toast({ title: "Error", description: "Failed to send invoice", variant: "destructive" }),
  });

  const recordPaymentMutation = useMutation({
    mutationFn: async ({ id, amount, paymentDate, paymentMethod }: { id: number; amount: string; paymentDate: string; paymentMethod: string }) =>
      apiRequest("POST", `/api/invoices/${id}/record-payment`, { amount, paymentDate, paymentMethod }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ar-aging"] });
      setPaymentDialogOpen(false);
      toast({ title: "Payment recorded" });
    },
    onError: () => toast({ title: "Error", description: "Failed to record payment", variant: "destructive" }),
  });

  const generateFollowUpMutation = useMutation({
    mutationFn: async ({ id, followUpType }: { id: number; followUpType: string }) =>
      apiRequest("POST", `/api/invoices/${id}/generate-follow-up`, { followUpType }),
    onSuccess: () => {
      toast({ title: "Follow-up draft created", description: "AI-generated follow-up is ready for review" });
    },
    onError: () => toast({ title: "Error", description: "Failed to generate follow-up", variant: "destructive" }),
  });

  const openPaymentDialog = (invoice: Invoice) => {
    const outstanding = Number(invoice.totalAmount) - Number(invoice.paidAmount || 0);
    setPaymentInvoice(invoice);
    setPaymentAmount(outstanding.toFixed(2));
    setPaymentDate(new Date().toISOString().split("T")[0]);
    setPaymentDialogOpen(true);
  };

  const openSendDialog = (invoice: Invoice) => {
    const customer = customers.find(c => c.id === invoice.customerId);
    setSendInvoice(invoice);
    setRecipientEmail(customer?.email || "");
    setSendDialogOpen(true);
  };

  const handleRecordPayment = () => {
    if (!paymentInvoice) return;
    recordPaymentMutation.mutate({
      id: paymentInvoice.id,
      amount: paymentAmount,
      paymentDate,
      paymentMethod,
    });
  };

  const handleSend = () => {
    if (!sendInvoice) return;
    sendMutation.mutate({ id: sendInvoice.id, recipientEmail });
  };

  const downloadPDF = async (invoice: Invoice) => {
    window.open(`/api/invoices/${invoice.id}/pdf`, "_blank");
  };

  const columns: Column<Invoice>[] = [
    { key: "invoiceNumber", header: "Invoice #", sortable: true },
    {
      key: "customerId",
      header: "Customer",
      render: (invoice) => <span className="font-medium">{getCustomerName(invoice.customerId)}</span>,
    },
    {
      key: "invoiceDate",
      header: "Date",
      sortable: true,
      render: (invoice) => new Date(invoice.invoiceDate).toLocaleDateString(),
    },
    {
      key: "dueDate",
      header: "Due Date",
      sortable: true,
      render: (invoice) => new Date(invoice.dueDate).toLocaleDateString(),
    },
    {
      key: "totalAmount",
      header: "Amount",
      className: "text-right font-mono",
      render: (invoice) => `$${Number(invoice.totalAmount).toLocaleString()}`,
    },
    {
      key: "paidAmount",
      header: "Paid",
      className: "text-right font-mono",
      render: (invoice) => `$${Number(invoice.paidAmount || 0).toLocaleString()}`,
    },
    {
      key: "status",
      header: "Status",
      render: (invoice) => <StatusBadge status={invoice.status} />,
    },
  ];

  const arStats = stats || {
    totalOutstanding: invoices.reduce((sum, i) => sum + Number(i.totalAmount) - Number(i.paidAmount || 0), 0),
    overdueAmount: invoices.filter(i => new Date(i.dueDate) < new Date() && i.status !== "paid").reduce((sum, i) => sum + Number(i.totalAmount) - Number(i.paidAmount || 0), 0),
    pendingApproval: invoices.filter(i => i.status === "pending_approval").length,
    dueThisWeek: invoices.filter(i => {
      const dueDate = new Date(i.dueDate);
      const today = new Date();
      const weekFromNow = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
      return dueDate >= today && dueDate <= weekFromNow && i.status !== "paid";
    }).reduce((sum, i) => sum + Number(i.totalAmount) - Number(i.paidAmount || 0), 0),
  };

  const draftInvoices = invoices.filter((i) => i.status === "draft" || i.status === "pending_approval" || i.status === "approved");
  const sentInvoices = invoices.filter((i) => i.status === "sent" || i.status === "overdue");
  const paidInvoices = invoices.filter((i) => i.status === "paid" || i.status === "partially_paid");

  const getActions = (invoice: Invoice) => {
    const actions: Array<{ label: string; onClick: () => void; variant?: "destructive" }> = [
      { label: "View Details", onClick: () => { setSelectedInvoice(invoice); setDialogOpen(true); } },
      { label: "Download PDF", onClick: () => downloadPDF(invoice) },
    ];

    if (invoice.status === "draft" && canCreateInvoices) {
      actions.push({ label: "Submit for Approval", onClick: () => submitMutation.mutate(invoice.id) });
    }
    if (invoice.status === "draft" && canApproveInvoices) {
      actions.push({ label: "Quick Approve", onClick: () => approveMutation.mutate(invoice.id) });
    }
    if (invoice.status === "pending_approval" && canApproveInvoices) {
      actions.push({ label: "Approve", onClick: () => approveMutation.mutate(invoice.id) });
      actions.push({ label: "Reject", onClick: () => rejectMutation.mutate(invoice.id), variant: "destructive" });
    }
    if (invoice.status === "approved" && canCreateInvoices) {
      actions.push({ label: "Send Invoice", onClick: () => openSendDialog(invoice) });
    }
    if ((invoice.status === "sent" || invoice.status === "partially_paid" || invoice.status === "overdue") && canCreatePayments) {
      actions.push({ label: "Record Payment", onClick: () => openPaymentDialog(invoice) });
      actions.push({ label: "Generate Follow-up", onClick: () => generateFollowUpMutation.mutate({ id: invoice.id, followUpType: "reminder" }) });
    }
    return actions;
  };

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
    <div className="p-6 space-y-6" data-testid="page-accounts-receivable">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Accounts Receivable</h1>
          <p className="text-muted-foreground">Manage invoices and track payments</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" data-testid="button-export-ar">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
          {canCreateInvoices && (
            <Button onClick={() => { setSelectedInvoice(null); setDialogOpen(true); }} data-testid="button-new-invoice">
              <Plus className="h-4 w-4 mr-2" />
              New Invoice
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Total Outstanding"
          value={`$${arStats.totalOutstanding.toLocaleString()}`}
          icon={<DollarSign className="h-4 w-4" />}
        />
        <MetricCard
          title="Overdue"
          value={`$${arStats.overdueAmount.toLocaleString()}`}
          icon={<Clock className="h-4 w-4" />}
          changeType="negative"
        />
        <MetricCard
          title="Due This Week"
          value={`$${arStats.dueThisWeek.toLocaleString()}`}
          icon={<FileText className="h-4 w-4" />}
        />
        <MetricCard
          title="Pending Approval"
          value={arStats.pendingApproval.toString()}
          icon={<RefreshCw className="h-4 w-4" />}
          subtitle="invoices"
        />
      </div>

      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all" data-testid="tab-all-invoices">All ({invoices.length})</TabsTrigger>
          <TabsTrigger value="draft" data-testid="tab-draft-invoices">Draft ({draftInvoices.length})</TabsTrigger>
          <TabsTrigger value="sent" data-testid="tab-sent-invoices">Sent ({sentInvoices.length})</TabsTrigger>
          <TabsTrigger value="paid" data-testid="tab-paid-invoices">Paid ({paidInvoices.length})</TabsTrigger>
          <TabsTrigger value="aging" data-testid="tab-ar-aging">AR Aging</TabsTrigger>
        </TabsList>
        <TabsContent value="all" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable
                data={invoices}
                columns={columns}
                searchKey="invoiceNumber"
                searchPlaceholder="Search invoices..."
                onRowClick={(invoice) => {
                  setSelectedInvoice(invoice);
                  setDialogOpen(true);
                }}
                actions={getActions}
                emptyMessage="No invoices found. Create your first invoice to get started."
              />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="draft" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable
                data={draftInvoices}
                columns={columns}
                searchKey="invoiceNumber"
                actions={getActions}
                emptyMessage="No draft invoices"
              />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="sent" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable
                data={sentInvoices}
                columns={columns}
                searchKey="invoiceNumber"
                actions={getActions}
                emptyMessage="No sent invoices"
              />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="paid" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable
                data={paidInvoices}
                columns={columns}
                searchKey="invoiceNumber"
                actions={getActions}
                emptyMessage="No paid invoices"
              />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="aging" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>AR Aging Report</CardTitle>
            </CardHeader>
            <CardContent>
              {aging && aging.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Customer</TableHead>
                      <TableHead className="text-right font-mono">Current</TableHead>
                      <TableHead className="text-right font-mono">1-30 Days</TableHead>
                      <TableHead className="text-right font-mono">31-60 Days</TableHead>
                      <TableHead className="text-right font-mono">61-90 Days</TableHead>
                      <TableHead className="text-right font-mono">90+ Days</TableHead>
                      <TableHead className="text-right font-mono">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {aging.map((row) => (
                      <TableRow key={row.customer.id} data-testid={`row-aging-${row.customer.id}`}>
                        <TableCell className="font-medium">{row.customer.name}</TableCell>
                        <TableCell className="text-right font-mono">${parseFloat(row.current).toLocaleString()}</TableCell>
                        <TableCell className="text-right font-mono">${parseFloat(row.days1to30).toLocaleString()}</TableCell>
                        <TableCell className="text-right font-mono">${parseFloat(row.days31to60).toLocaleString()}</TableCell>
                        <TableCell className="text-right font-mono">${parseFloat(row.days61to90).toLocaleString()}</TableCell>
                        <TableCell className="text-right font-mono text-destructive">${parseFloat(row.over90).toLocaleString()}</TableCell>
                        <TableCell className="text-right font-mono font-semibold">${parseFloat(row.total).toLocaleString()}</TableCell>
                      </TableRow>
                    ))}
                    <TableRow className="bg-muted/50 font-semibold">
                      <TableCell>Total</TableCell>
                      <TableCell className="text-right font-mono">${aging.reduce((s, r) => s + parseFloat(r.current), 0).toLocaleString()}</TableCell>
                      <TableCell className="text-right font-mono">${aging.reduce((s, r) => s + parseFloat(r.days1to30), 0).toLocaleString()}</TableCell>
                      <TableCell className="text-right font-mono">${aging.reduce((s, r) => s + parseFloat(r.days31to60), 0).toLocaleString()}</TableCell>
                      <TableCell className="text-right font-mono">${aging.reduce((s, r) => s + parseFloat(r.days61to90), 0).toLocaleString()}</TableCell>
                      <TableCell className="text-right font-mono text-destructive">${aging.reduce((s, r) => s + parseFloat(r.over90), 0).toLocaleString()}</TableCell>
                      <TableCell className="text-right font-mono">${aging.reduce((s, r) => s + parseFloat(r.total), 0).toLocaleString()}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              ) : (
                <p className="text-muted-foreground text-center py-8">No outstanding invoices</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <InvoiceDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        invoice={selectedInvoice}
        onSuccess={() => {
          setDialogOpen(false);
          setSelectedInvoice(null);
        }}
      />

      <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Payment</DialogTitle>
            <DialogDescription>
              Record a payment for invoice {paymentInvoice?.invoiceNumber}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="payment-amount">Payment Amount</Label>
              <Input
                id="payment-amount"
                type="number"
                step="0.01"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                className="font-mono"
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
            <Button variant="outline" onClick={() => setPaymentDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleRecordPayment} disabled={recordPaymentMutation.isPending} data-testid="button-confirm-payment">
              {recordPaymentMutation.isPending ? "Recording..." : "Record Payment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={sendDialogOpen} onOpenChange={setSendDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send Invoice</DialogTitle>
            <DialogDescription>
              Mark invoice {sendInvoice?.invoiceNumber} as sent
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="recipient-email">Recipient Email</Label>
              <Input
                id="recipient-email"
                type="email"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="customer@example.com"
                data-testid="input-recipient-email"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSendDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSend} disabled={sendMutation.isPending} data-testid="button-confirm-send">
              <Send className="h-4 w-4 mr-2" />
              {sendMutation.isPending ? "Sending..." : "Mark as Sent"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
