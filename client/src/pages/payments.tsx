import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, CreditCard, Download, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable, Column, StatusBadge } from "@/components/data-table";
import { MetricCard } from "@/components/dashboard-cards";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { PaymentDialog } from "@/components/payment-dialog";
import { PaymentAllocationDialog } from "@/components/payment-allocation-dialog";
import { PaymentDetailsDialog } from "@/components/payment-details-dialog";
import type { Payment } from "@shared/schema";

interface PaymentStats {
  totalReceived: number;
  totalSent: number;
  pendingPayments: number;
  unallocated: number;
}

const columns: Column<Payment>[] = [
  { key: "paymentNumber", header: "Payment #", sortable: true },
  {
    key: "paymentType",
    header: "Type",
    render: (payment) => (
      <Badge variant={payment.paymentType === "incoming" ? "default" : "secondary"}>
        {payment.paymentType === "incoming" ? "Received" : "Sent"}
      </Badge>
    ),
  },
  {
    key: "paymentDate",
    header: "Date",
    sortable: true,
    render: (payment) => new Date(payment.paymentDate).toLocaleDateString(),
  },
  { 
    key: "paymentMethod", 
    header: "Method",
    render: (payment) => (
      <span className="capitalize">{payment.paymentMethod?.replace("_", " ") || "-"}</span>
    ),
  },
  {
    key: "amount",
    header: "Amount",
    className: "text-right font-mono",
    render: (payment) => `$${Number(payment.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
  },
  { key: "reference", header: "Reference" },
  {
    key: "status",
    header: "Status",
    render: (payment) => <StatusBadge status={payment.status} />,
  },
];

export default function Payments() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [allocationDialogOpen, setAllocationDialogOpen] = useState(false);
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);

  const { data: payments = [], isLoading } = useQuery<Payment[]>({
    queryKey: ["/api/payments"],
  });

  const { data: stats } = useQuery<PaymentStats>({
    queryKey: ["/api/payments/stats"],
  });

  const voidMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("PATCH", `/api/payments/${id}`, { status: "voided" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/payments"] });
      toast({ title: "Payment voided" });
    },
    onError: () => toast({ title: "Error", description: "Failed to void payment", variant: "destructive" }),
  });

  const paymentStats: PaymentStats = stats || {
    totalReceived: 0,
    totalSent: 0,
    pendingPayments: 0,
    unallocated: 0,
  };

  const incomingPayments = payments.filter((p) => p.paymentType === "incoming");
  const outgoingPayments = payments.filter((p) => p.paymentType === "outgoing");
  const unallocatedPayments = payments.filter((p) => p.status === "pending" || p.status === "unallocated");

  const openDetails = (payment: Payment) => {
    setSelectedPayment(payment);
    setDetailsDialogOpen(true);
  };

  const openAllocation = (payment: Payment) => {
    setSelectedPayment(payment);
    setAllocationDialogOpen(true);
  };

  const getActions = (payment: Payment) => {
    const actions: Array<{ label: string; onClick: () => void; variant?: "destructive" }> = [
      { label: "View Details", onClick: () => openDetails(payment) },
    ];
    
    if (payment.status !== "voided" && payment.status !== "completed") {
      actions.push({ label: "Allocate", onClick: () => openAllocation(payment) });
    }
    
    if (payment.status !== "voided") {
      actions.push({ label: "Void", onClick: () => voidMutation.mutate(payment.id), variant: "destructive" });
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
    <div className="p-6 space-y-6" data-testid="page-payments">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Payments</h1>
          <p className="text-muted-foreground">Track incoming and outgoing payments</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" data-testid="button-export-payments">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Button onClick={() => setPaymentDialogOpen(true)} data-testid="button-new-payment">
            <Plus className="h-4 w-4 mr-2" />
            Record Payment
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Total Received"
          value={`$${paymentStats.totalReceived.toLocaleString()}`}
          icon={<CreditCard className="h-4 w-4" />}
          changeType="positive"
        />
        <MetricCard
          title="Total Sent"
          value={`$${paymentStats.totalSent.toLocaleString()}`}
          icon={<CreditCard className="h-4 w-4" />}
        />
        <MetricCard
          title="Pending"
          value={paymentStats.pendingPayments.toString()}
          icon={<CreditCard className="h-4 w-4" />}
          subtitle="payments"
        />
        <MetricCard
          title="Unallocated"
          value={`$${paymentStats.unallocated.toLocaleString()}`}
          icon={<CreditCard className="h-4 w-4" />}
          changeType={paymentStats.unallocated > 0 ? "negative" : undefined}
        />
      </div>

      {unallocatedPayments.length > 0 && (
        <Card className="border-orange-200 bg-orange-50 dark:bg-orange-950/20 dark:border-orange-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-orange-600" />
              Unallocated Payments
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-3">
              These payments need to be allocated to invoices or bills:
            </p>
            <div className="flex flex-wrap gap-2">
              {unallocatedPayments.slice(0, 5).map((payment) => (
                <Badge
                  key={payment.id}
                  variant="outline"
                  className="cursor-pointer hover-elevate"
                  onClick={() => openAllocation(payment)}
                  data-testid={`badge-unallocated-${payment.id}`}
                >
                  {payment.paymentNumber} - ${Number(payment.amount).toFixed(2)}
                </Badge>
              ))}
              {unallocatedPayments.length > 5 && (
                <Badge variant="secondary">+{unallocatedPayments.length - 5} more</Badge>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all" data-testid="tab-all-payments">All Payments ({payments.length})</TabsTrigger>
          <TabsTrigger value="incoming" data-testid="tab-incoming">Incoming ({incomingPayments.length})</TabsTrigger>
          <TabsTrigger value="outgoing" data-testid="tab-outgoing">Outgoing ({outgoingPayments.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="all" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable
                data={payments}
                columns={columns}
                searchKey="paymentNumber"
                searchPlaceholder="Search payments..."
                actions={getActions}
                emptyMessage="No payments found. Click 'Record Payment' to add one."
              />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="incoming" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable 
                data={incomingPayments} 
                columns={columns} 
                actions={getActions}
                emptyMessage="No incoming payments" 
              />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="outgoing" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable 
                data={outgoingPayments} 
                columns={columns} 
                actions={getActions}
                emptyMessage="No outgoing payments" 
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <PaymentDialog
        open={paymentDialogOpen}
        onOpenChange={setPaymentDialogOpen}
      />

      <PaymentAllocationDialog
        open={allocationDialogOpen}
        onOpenChange={setAllocationDialogOpen}
        payment={selectedPayment}
      />

      <PaymentDetailsDialog
        open={detailsDialogOpen}
        onOpenChange={setDetailsDialogOpen}
        payment={selectedPayment}
      />
    </div>
  );
}
