import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Users, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DataTable, Column } from "@/components/data-table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { Customer } from "@shared/schema";
import { CustomerDialog } from "@/components/customer-dialog";

const columns: Column<Customer>[] = [
  { key: "code", header: "Code", sortable: true },
  { key: "name", header: "Name", sortable: true },
  { key: "email", header: "Email" },
  { key: "phone", header: "Phone" },
  {
    key: "paymentTerms",
    header: "Terms",
    render: (customer) => `Net ${customer.paymentTerms || 30}`,
  },
  {
    key: "creditLimit",
    header: "Credit Limit",
    className: "text-right font-mono",
    render: (customer) => customer.creditLimit ? `$${Number(customer.creditLimit).toLocaleString()}` : "-",
  },
  {
    key: "isActive",
    header: "Status",
    render: (customer) => (
      <Badge variant={customer.isActive ? "default" : "secondary"}>
        {customer.isActive ? "Active" : "Inactive"}
      </Badge>
    ),
  },
];

export default function Customers() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const { data: customers = [], isLoading } = useQuery<Customer[]>({
    queryKey: ["/api/customers"],
  });

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6" data-testid="page-customers">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Customers</h1>
          <p className="text-muted-foreground">Manage customer accounts and credit terms</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" data-testid="button-export-customers">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Button onClick={() => setDialogOpen(true)} data-testid="button-new-customer">
            <Plus className="h-4 w-4 mr-2" />
            New Customer
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <DataTable
            data={customers}
            columns={columns}
            searchKey="name"
            searchPlaceholder="Search customers..."
            onRowClick={(customer) => {
              setSelectedCustomer(customer);
              setDialogOpen(true);
            }}
            actions={(customer) => [
              { label: "View Details", onClick: () => { setSelectedCustomer(customer); setDialogOpen(true); } },
              { label: "View Invoices", onClick: () => {} },
              { label: "Deactivate", onClick: () => {}, variant: "destructive" },
            ]}
            emptyMessage="No customers found. Add your first customer to get started."
          />
        </CardContent>
      </Card>

      <CustomerDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        customer={selectedCustomer}
        onSuccess={() => {
          setDialogOpen(false);
          setSelectedCustomer(null);
        }}
      />
    </div>
  );
}
