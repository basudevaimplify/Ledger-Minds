import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, FileText, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable, Column, StatusBadge } from "@/components/data-table";
import { MetricCard } from "@/components/dashboard-cards";
import { Skeleton } from "@/components/ui/skeleton";
import type { VendorBill } from "@shared/schema";
import { VendorBillDialog } from "@/components/vendor-bill-dialog";

const columns: Column<VendorBill>[] = [
  { key: "billNumber", header: "Bill #", sortable: true },
  {
    key: "vendorId",
    header: "Vendor",
    render: (bill) => <span className="font-medium">Vendor {bill.vendorId}</span>,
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

export default function AccountsPayable() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedBill, setSelectedBill] = useState<VendorBill | null>(null);

  const { data: bills = [], isLoading } = useQuery<VendorBill[]>({
    queryKey: ["/api/vendor-bills"],
  });

  const { data: stats } = useQuery({
    queryKey: ["/api/vendor-bills/stats"],
  });

  const apStats = stats || {
    totalOutstanding: 42300,
    overdueAmount: 3000,
    pendingApproval: 3,
    dueThisWeek: 8500,
  };

  const draftBills = bills.filter((b) => b.status === "draft");
  const pendingBills = bills.filter((b) => b.status === "approved");
  const paidBills = bills.filter((b) => b.status === "paid" || b.status === "partially_paid");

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
          <Button onClick={() => setDialogOpen(true)} data-testid="button-new-bill">
            <Plus className="h-4 w-4 mr-2" />
            New Bill
          </Button>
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
          <TabsTrigger value="pending" data-testid="tab-pending-bills">Pending ({pendingBills.length})</TabsTrigger>
          <TabsTrigger value="paid" data-testid="tab-paid-bills">Paid ({paidBills.length})</TabsTrigger>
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
                actions={(bill) => [
                  { label: "View Details", onClick: () => { setSelectedBill(bill); setDialogOpen(true); } },
                  { label: "Approve", onClick: () => {} },
                  { label: "Record Payment", onClick: () => {} },
                  { label: "Delete", onClick: () => {}, variant: "destructive" },
                ]}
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
                emptyMessage="No draft bills"
              />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="pending" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable
                data={pendingBills}
                columns={columns}
                searchKey="billNumber"
                emptyMessage="No pending bills"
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
                emptyMessage="No paid bills"
              />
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
    </div>
  );
}
