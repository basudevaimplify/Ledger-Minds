import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Building2, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DataTable, Column } from "@/components/data-table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { Vendor } from "@shared/schema";
import { VendorDialog } from "@/components/vendor-dialog";

const columns: Column<Vendor>[] = [
  { key: "code", header: "Code", sortable: true },
  { key: "name", header: "Name", sortable: true },
  { key: "email", header: "Email" },
  { key: "phone", header: "Phone" },
  {
    key: "paymentTerms",
    header: "Terms",
    render: (vendor) => `Net ${vendor.paymentTerms || 30}`,
  },
  {
    key: "isActive",
    header: "Status",
    render: (vendor) => (
      <Badge variant={vendor.isActive ? "default" : "secondary"}>
        {vendor.isActive ? "Active" : "Inactive"}
      </Badge>
    ),
  },
];

export default function Vendors() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedVendor, setSelectedVendor] = useState<Vendor | null>(null);

  const { data: vendors = [], isLoading } = useQuery<Vendor[]>({
    queryKey: ["/api/vendors"],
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
    <div className="p-6 space-y-6" data-testid="page-vendors">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Vendors</h1>
          <p className="text-muted-foreground">Manage vendor accounts and payment terms</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" data-testid="button-export-vendors">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Button onClick={() => setDialogOpen(true)} data-testid="button-new-vendor">
            <Plus className="h-4 w-4 mr-2" />
            New Vendor
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <DataTable
            data={vendors}
            columns={columns}
            searchKey="name"
            searchPlaceholder="Search vendors..."
            onRowClick={(vendor) => {
              setSelectedVendor(vendor);
              setDialogOpen(true);
            }}
            actions={(vendor) => [
              { label: "View Details", onClick: () => { setSelectedVendor(vendor); setDialogOpen(true); } },
              { label: "View Bills", onClick: () => {} },
              { label: "Deactivate", onClick: () => {}, variant: "destructive" },
            ]}
            emptyMessage="No vendors found. Add your first vendor to get started."
          />
        </CardContent>
      </Card>

      <VendorDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        vendor={selectedVendor}
        onSuccess={() => {
          setDialogOpen(false);
          setSelectedVendor(null);
        }}
      />
    </div>
  );
}
