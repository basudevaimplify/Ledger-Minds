import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, CreditCard, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable, Column, StatusBadge } from "@/components/data-table";
import { MetricCard } from "@/components/dashboard-cards";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import type { Payment } from "@shared/schema";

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
  { key: "paymentMethod", header: "Method" },
  {
    key: "amount",
    header: "Amount",
    className: "text-right font-mono",
    render: (payment) => `$${Number(payment.amount).toLocaleString()}`,
  },
  { key: "reference", header: "Reference" },
  {
    key: "status",
    header: "Status",
    render: (payment) => <StatusBadge status={payment.status} />,
  },
];

export default function Payments() {
  const { data: payments = [], isLoading } = useQuery<Payment[]>({
    queryKey: ["/api/payments"],
  });

  const { data: stats } = useQuery({
    queryKey: ["/api/payments/stats"],
  });

  const paymentStats = stats || {
    totalReceived: 185000,
    totalSent: 142000,
    pendingPayments: 3,
    unallocated: 5200,
  };

  const incomingPayments = payments.filter((p) => p.paymentType === "incoming");
  const outgoingPayments = payments.filter((p) => p.paymentType === "outgoing");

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
          <Button data-testid="button-new-payment">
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
          changeType="negative"
        />
      </div>

      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all">All Payments ({payments.length})</TabsTrigger>
          <TabsTrigger value="incoming">Incoming ({incomingPayments.length})</TabsTrigger>
          <TabsTrigger value="outgoing">Outgoing ({outgoingPayments.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="all" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable
                data={payments}
                columns={columns}
                searchKey="paymentNumber"
                searchPlaceholder="Search payments..."
                actions={(payment) => [
                  { label: "View Details", onClick: () => {} },
                  { label: "Allocate", onClick: () => {} },
                  { label: "Void", onClick: () => {}, variant: "destructive" },
                ]}
                emptyMessage="No payments found."
              />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="incoming" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable data={incomingPayments} columns={columns} emptyMessage="No incoming payments" />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="outgoing" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable data={outgoingPayments} columns={columns} emptyMessage="No outgoing payments" />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
