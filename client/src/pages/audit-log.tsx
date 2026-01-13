import { useQuery } from "@tanstack/react-query";
import { Shield, Download, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DataTable, Column } from "@/components/data-table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { AuditLog } from "@shared/schema";

const columns: Column<AuditLog>[] = [
  {
    key: "createdAt",
    header: "Timestamp",
    sortable: true,
    render: (log) => new Date(log.createdAt).toLocaleString(),
  },
  { key: "userId", header: "User" },
  {
    key: "action",
    header: "Action",
    render: (log) => (
      <Badge variant={
        log.action.includes("create") ? "default" :
        log.action.includes("update") ? "secondary" :
        log.action.includes("delete") ? "destructive" :
        log.action.includes("approve") ? "default" :
        "outline"
      }>
        {log.action}
      </Badge>
    ),
  },
  { key: "entityType", header: "Entity Type" },
  { key: "entityId", header: "Entity ID" },
  { key: "ipAddress", header: "IP Address" },
];

export default function AuditLogPage() {
  const { data: logs = [], isLoading } = useQuery<AuditLog[]>({
    queryKey: ["/api/audit-logs"],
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
    <div className="p-6 space-y-6" data-testid="page-audit-log">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Audit Log</h1>
          <p className="text-muted-foreground">Complete history of all finance actions</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" data-testid="button-filter-logs">
            <Filter className="h-4 w-4 mr-2" />
            Filter
          </Button>
          <Button variant="outline" data-testid="button-export-logs">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <DataTable
            data={logs}
            columns={columns}
            searchKey="action"
            searchPlaceholder="Search actions..."
            actions={(log) => [
              { label: "View Details", onClick: () => {} },
            ]}
            emptyMessage="No audit logs found."
          />
        </CardContent>
      </Card>
    </div>
  );
}
