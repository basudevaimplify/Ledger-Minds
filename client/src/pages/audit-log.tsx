import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Shield, Download, Filter, Calendar, X, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DataTable, Column } from "@/components/data-table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";
import type { AuditLog } from "@shared/schema";

function formatJsonValue(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

interface FilterOptions {
  actions: string[];
  entityTypes: string[];
  users: string[];
}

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
  const { toast } = useToast();
  const [filterOpen, setFilterOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  
  const [filters, setFilters] = useState({
    startDate: "",
    endDate: "",
    action: "all",
    entityType: "all",
  });

  const buildQueryString = () => {
    const params = new URLSearchParams();
    if (filters.startDate) params.set("startDate", filters.startDate);
    if (filters.endDate) params.set("endDate", filters.endDate);
    if (filters.action !== "all") params.set("action", filters.action);
    if (filters.entityType !== "all") params.set("entityType", filters.entityType);
    return params.toString();
  };

  const queryString = buildQueryString();
  const queryUrl = queryString ? `/api/audit-logs?${queryString}` : "/api/audit-logs";

  const { data: logs = [], isLoading } = useQuery<AuditLog[]>({
    queryKey: [queryUrl],
  });

  const { data: filterOptions } = useQuery<FilterOptions>({
    queryKey: ["/api/audit-logs/filters"],
  });

  const handleExport = async () => {
    try {
      const exportQueryString = buildQueryString();
      const url = exportQueryString
        ? `/api/audit-logs/export?${exportQueryString}`
        : "/api/audit-logs/export";
      
      const response = await fetch(url, { credentials: "include" });
      if (!response.ok) throw new Error("Export failed");
      
      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download = `audit-logs-${new Date().toISOString().split("T")[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(downloadUrl);
      
      toast({ title: "Export complete", description: `Exported ${logs.length} log entries` });
    } catch {
      toast({ title: "Export failed", description: "Could not export audit logs", variant: "destructive" });
    }
  };

  const clearFilters = () => {
    setFilters({
      startDate: "",
      endDate: "",
      action: "all",
      entityType: "all",
    });
  };

  const hasActiveFilters = filters.startDate || filters.endDate || filters.action !== "all" || filters.entityType !== "all";

  const viewDetails = (log: AuditLog) => {
    setSelectedLog(log);
    setDetailsOpen(true);
  };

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
          <p className="text-muted-foreground">Complete history of all finance actions ({logs.length} entries)</p>
        </div>
        <div className="flex gap-2">
          <Popover open={filterOpen} onOpenChange={setFilterOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" data-testid="button-filter-logs">
                <Filter className="h-4 w-4 mr-2" />
                Filter
                {hasActiveFilters && (
                  <Badge variant="secondary" className="ml-2 px-1.5 py-0.5 text-xs">
                    Active
                  </Badge>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80" align="end">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-medium">Filter Logs</h4>
                  {hasActiveFilters && (
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={clearFilters}
                      data-testid="button-clear-filters"
                    >
                      <X className="h-3 w-3 mr-1" />
                      Clear
                    </Button>
                  )}
                </div>
                
                <div className="space-y-2">
                  <Label>Date Range</Label>
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <Input
                        type="date"
                        value={filters.startDate}
                        onChange={(e) => setFilters(prev => ({ ...prev, startDate: e.target.value }))}
                        placeholder="Start"
                        data-testid="input-start-date"
                      />
                    </div>
                    <div className="flex-1">
                      <Input
                        type="date"
                        value={filters.endDate}
                        onChange={(e) => setFilters(prev => ({ ...prev, endDate: e.target.value }))}
                        placeholder="End"
                        data-testid="input-end-date"
                      />
                    </div>
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label>Action Type</Label>
                  <Select 
                    value={filters.action} 
                    onValueChange={(value) => setFilters(prev => ({ ...prev, action: value }))}
                  >
                    <SelectTrigger data-testid="select-action-filter">
                      <SelectValue placeholder="All actions" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All actions</SelectItem>
                      <SelectItem value="create">Create</SelectItem>
                      <SelectItem value="update">Update</SelectItem>
                      <SelectItem value="delete">Delete</SelectItem>
                      <SelectItem value="approve">Approve</SelectItem>
                      <SelectItem value="reject">Reject</SelectItem>
                      <SelectItem value="post">Post</SelectItem>
                      <SelectItem value="reverse">Reverse</SelectItem>
                      {filterOptions?.actions?.filter(a => 
                        !["create", "update", "delete", "approve", "reject", "post", "reverse"].some(k => a.includes(k))
                      ).map(action => (
                        <SelectItem key={action} value={action}>{action}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="space-y-2">
                  <Label>Entity Type</Label>
                  <Select 
                    value={filters.entityType} 
                    onValueChange={(value) => setFilters(prev => ({ ...prev, entityType: value }))}
                  >
                    <SelectTrigger data-testid="select-entity-filter">
                      <SelectValue placeholder="All entities" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All entities</SelectItem>
                      {filterOptions?.entityTypes?.map(type => (
                        <SelectItem key={type} value={type}>{type}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </PopoverContent>
          </Popover>
          
          <Button variant="outline" onClick={handleExport} data-testid="button-export-logs">
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
        </div>
      </div>

      {hasActiveFilters && (
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm text-muted-foreground">Active filters:</span>
          {filters.startDate && (
            <Badge variant="secondary" className="gap-1">
              <Calendar className="h-3 w-3" />
              From: {filters.startDate}
              <X 
                className="h-3 w-3 cursor-pointer" 
                onClick={() => setFilters(prev => ({ ...prev, startDate: "" }))}
              />
            </Badge>
          )}
          {filters.endDate && (
            <Badge variant="secondary" className="gap-1">
              <Calendar className="h-3 w-3" />
              To: {filters.endDate}
              <X 
                className="h-3 w-3 cursor-pointer" 
                onClick={() => setFilters(prev => ({ ...prev, endDate: "" }))}
              />
            </Badge>
          )}
          {filters.action !== "all" && (
            <Badge variant="secondary" className="gap-1">
              Action: {filters.action}
              <X 
                className="h-3 w-3 cursor-pointer" 
                onClick={() => setFilters(prev => ({ ...prev, action: "all" }))}
              />
            </Badge>
          )}
          {filters.entityType !== "all" && (
            <Badge variant="secondary" className="gap-1">
              Entity: {filters.entityType}
              <X 
                className="h-3 w-3 cursor-pointer" 
                onClick={() => setFilters(prev => ({ ...prev, entityType: "all" }))}
              />
            </Badge>
          )}
        </div>
      )}

      <Card>
        <CardContent className="p-0">
          <DataTable
            data={logs}
            columns={columns}
            searchKey="action"
            searchPlaceholder="Search actions..."
            actions={(log) => [
              { label: "View Details", onClick: () => viewDetails(log) },
            ]}
            emptyMessage="No audit logs found matching your filters."
          />
        </CardContent>
      </Card>

      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="max-w-2xl" data-testid="dialog-log-details">
          <DialogHeader>
            <DialogTitle>Audit Log Details</DialogTitle>
            <DialogDescription>
              Complete information about this audit entry
            </DialogDescription>
          </DialogHeader>
          {selectedLog && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground">Timestamp</Label>
                  <p className="font-medium">{new Date(selectedLog.createdAt).toLocaleString()}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">User ID</Label>
                  <p className="font-medium">{selectedLog.userId || "System"}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Action</Label>
                  <Badge variant="outline">{selectedLog.action}</Badge>
                </div>
                <div>
                  <Label className="text-muted-foreground">Entity</Label>
                  <p className="font-medium">{selectedLog.entityType} #{selectedLog.entityId}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">IP Address</Label>
                  <p className="font-mono text-sm">{selectedLog.ipAddress || "N/A"}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">User Agent</Label>
                  <p className="text-sm truncate">{selectedLog.userAgent || "N/A"}</p>
                </div>
              </div>
              
              {selectedLog.oldValues && (
                <div>
                  <Label className="text-muted-foreground">Previous Values</Label>
                  <Card className="mt-1">
                    <CardContent className="p-3">
                      <pre className="text-xs font-mono overflow-auto max-h-32">
                        {formatJsonValue(selectedLog.oldValues)}
                      </pre>
                    </CardContent>
                  </Card>
                </div>
              )}
              
              {selectedLog.newValues && (
                <div>
                  <Label className="text-muted-foreground">New Values</Label>
                  <Card className="mt-1">
                    <CardContent className="p-3">
                      <pre className="text-xs font-mono overflow-auto max-h-32">
                        {formatJsonValue(selectedLog.newValues)}
                      </pre>
                    </CardContent>
                  </Card>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
