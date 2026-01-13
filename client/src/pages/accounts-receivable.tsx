import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, FileText, Download, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable, Column, StatusBadge } from "@/components/data-table";
import { MetricCard } from "@/components/dashboard-cards";
import { Skeleton } from "@/components/ui/skeleton";
import type { Invoice } from "@shared/schema";
import { InvoiceDialog } from "@/components/invoice-dialog";

const columns: Column<Invoice>[] = [
  { key: "invoiceNumber", header: "Invoice #", sortable: true },
  {
    key: "customerId",
    header: "Customer",
    render: (invoice) => <span className="font-medium">Customer {invoice.customerId}</span>,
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

export default function AccountsReceivable() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);

  const { data: invoices = [], isLoading } = useQuery<Invoice[]>({
    queryKey: ["/api/invoices"],
  });

  const { data: stats } = useQuery({
    queryKey: ["/api/invoices/stats"],
  });

  const arStats = stats || {
    totalOutstanding: 85400,
    overdueAmount: 6000,
    pendingApproval: 5,
    dueThisWeek: 22000,
  };

  const draftInvoices = invoices.filter((i) => i.status === "draft");
  const sentInvoices = invoices.filter((i) => i.status === "sent" || i.status === "overdue");
  const paidInvoices = invoices.filter((i) => i.status === "paid" || i.status === "partially_paid");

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
          <Button onClick={() => setDialogOpen(true)} data-testid="button-new-invoice">
            <Plus className="h-4 w-4 mr-2" />
            New Invoice
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Total Outstanding"
          value={`$${arStats.totalOutstanding.toLocaleString()}`}
          icon={<FileText className="h-4 w-4" />}
        />
        <MetricCard
          title="Overdue"
          value={`$${arStats.overdueAmount.toLocaleString()}`}
          icon={<FileText className="h-4 w-4" />}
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
          icon={<FileText className="h-4 w-4" />}
          subtitle="invoices"
        />
      </div>

      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all" data-testid="tab-all-invoices">All Invoices ({invoices.length})</TabsTrigger>
          <TabsTrigger value="draft" data-testid="tab-draft-invoices">Draft ({draftInvoices.length})</TabsTrigger>
          <TabsTrigger value="sent" data-testid="tab-sent-invoices">Sent ({sentInvoices.length})</TabsTrigger>
          <TabsTrigger value="paid" data-testid="tab-paid-invoices">Paid ({paidInvoices.length})</TabsTrigger>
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
                actions={(invoice) => [
                  { label: "View Details", onClick: () => { setSelectedInvoice(invoice); setDialogOpen(true); } },
                  { label: "Send Invoice", onClick: () => {} },
                  { label: "Record Payment", onClick: () => {} },
                  { label: "Delete", onClick: () => {}, variant: "destructive" },
                ]}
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
                emptyMessage="No paid invoices"
              />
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
    </div>
  );
}
