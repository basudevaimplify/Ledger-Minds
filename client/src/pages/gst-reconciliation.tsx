import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
  DialogFooter,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  Upload,
  Play,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileText,
  Loader2,
  Filter,
  Download,
  RefreshCw,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import type { GstReturn, GstReconciliation, GstReconciliationItem, GstReturnInvoice } from "@shared/schema";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

function formatPeriod(period: string): string {
  if (!period || period.length !== 6) return period;
  const month = parseInt(period.substring(0, 2)) - 1;
  const year = period.substring(2);
  return `${MONTHS[month] || ""} ${year}`;
}

export default function GstReconciliation() {
  const { toast } = useToast();
  const { hasPermission } = useAuth();
  const canManageReconciliation = hasPermission("manage_reconciliation");
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedReconciliation, setSelectedReconciliation] = useState<GstReconciliation | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedItems, setSelectedItems] = useState<Set<number>>(new Set());

  const { data: gstReturns = [], isLoading: returnsLoading } = useQuery<GstReturn[]>({
    queryKey: ["/api/gst/returns"],
  });

  const { data: reconciliations = [], isLoading: reconciliationsLoading } = useQuery<GstReconciliation[]>({
    queryKey: ["/api/gst/reconciliations"],
  });

  const { data: reconItems = [], refetch: refetchItems } = useQuery<GstReconciliationItem[]>({
    queryKey: ["/api/gst/reconciliations", selectedReconciliation?.id, "items"],
    enabled: !!selectedReconciliation,
  });

  const { data: gstrInvoices = [] } = useQuery<GstReturnInvoice[]>({
    queryKey: ["/api/gst/returns", selectedReconciliation?.returnId, "invoices"],
    enabled: !!selectedReconciliation?.returnId,
  });

  const runReconciliationMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("POST", `/api/gst/reconciliations/${id}/run`);
    },
    onSuccess: () => {
      toast({ title: "Reconciliation complete", description: "Invoice matching has been completed." });
      queryClient.invalidateQueries({ queryKey: ["/api/gst/reconciliations"] });
      refetchItems();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to run reconciliation", variant: "destructive" });
    },
  });

  const bulkActionMutation = useMutation({
    mutationFn: async ({ action, itcClaimStatus }: { action: string; itcClaimStatus: string }) => {
      return apiRequest("POST", "/api/gst/reconciliation-items/bulk-action", {
        itemIds: Array.from(selectedItems),
        action,
        itcClaimStatus,
      });
    },
    onSuccess: () => {
      toast({ title: "Updated", description: `${selectedItems.size} items updated.` });
      setSelectedItems(new Set());
      refetchItems();
    },
  });

  const updateItemMutation = useMutation({
    mutationFn: async ({ id, ...data }: { id: number; [key: string]: any }) => {
      return apiRequest("PATCH", `/api/gst/reconciliation-items/${id}`, data);
    },
    onSuccess: () => {
      refetchItems();
    },
  });

  const gstrInvoiceMap = new Map(gstrInvoices.map(inv => [inv.id, inv]));

  const filteredItems = reconItems.filter(item => {
    if (statusFilter !== "all" && item.matchStatus !== statusFilter) return false;
    if (searchTerm) {
      const gstrInv = item.gstrInvoiceId ? gstrInvoiceMap.get(item.gstrInvoiceId) : null;
      const searchLower = searchTerm.toLowerCase();
      if (gstrInv) {
        if (
          gstrInv.invoiceNumber.toLowerCase().includes(searchLower) ||
          gstrInv.supplierGstin.toLowerCase().includes(searchLower) ||
          (gstrInv.supplierName || "").toLowerCase().includes(searchLower)
        ) {
          return true;
        }
      }
      return false;
    }
    return true;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "matched":
        return <Badge className="bg-green-100 text-green-800"><CheckCircle2 className="h-3 w-3 mr-1" />Matched</Badge>;
      case "mismatched":
        return <Badge className="bg-yellow-100 text-yellow-800"><AlertTriangle className="h-3 w-3 mr-1" />Mismatch</Badge>;
      case "missing_in_gstr":
        return <Badge className="bg-red-100 text-red-800"><XCircle className="h-3 w-3 mr-1" />Missing in GSTR</Badge>;
      case "missing_in_books":
        return <Badge className="bg-blue-100 text-blue-800"><FileText className="h-3 w-3 mr-1" />Missing in Books</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const toggleSelectAll = () => {
    if (selectedItems.size === filteredItems.length) {
      setSelectedItems(new Set());
    } else {
      setSelectedItems(new Set(filteredItems.map(i => i.id)));
    }
  };

  if (returnsLoading || reconciliationsLoading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-24" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-semibold">GST Reconciliation</h1>
          <p className="text-muted-foreground">Match purchase register with GSTR-2B/2A returns</p>
        </div>
        <div className="flex gap-2">
          {canManageReconciliation && (
            <Button variant="outline" onClick={() => setUploadDialogOpen(true)} data-testid="button-upload-gstr">
              <Upload className="h-4 w-4 mr-2" />
              Upload GSTR-2B
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Total Returns</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{gstReturns.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Active Reconciliations</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {reconciliations.filter(r => r.status !== "completed").length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Total Matched</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {reconciliations.reduce((sum, r) => sum + (r.matchedCount || 0), 0)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Pending Action</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">
              {reconciliations.reduce((sum, r) => sum + (r.mismatchedCount || 0) + (r.missingInBooksCount || 0), 0)}
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="reconciliations">
        <TabsList>
          <TabsTrigger value="reconciliations">Reconciliations</TabsTrigger>
          <TabsTrigger value="returns">GSTR Returns</TabsTrigger>
        </TabsList>

        <TabsContent value="reconciliations" className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-1 space-y-2">
              <Label>Select Reconciliation</Label>
              <ScrollArea className="h-[400px] border rounded-lg p-2">
                {reconciliations.length === 0 ? (
                  <div className="text-center text-muted-foreground py-8">
                    No reconciliations yet. Upload a GSTR-2B to get started.
                  </div>
                ) : (
                  reconciliations.map(rec => (
                    <div
                      key={rec.id}
                      className={`p-3 rounded-lg cursor-pointer mb-2 ${
                        selectedReconciliation?.id === rec.id
                          ? "bg-primary/10 border border-primary"
                          : "bg-muted/50 hover:bg-muted"
                      }`}
                      onClick={() => setSelectedReconciliation(rec)}
                      data-testid={`recon-item-${rec.id}`}
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-medium">{formatPeriod(rec.returnPeriod)}</div>
                          <div className="text-sm text-muted-foreground font-mono">{rec.gstin}</div>
                        </div>
                        <Badge variant={rec.status === "completed" ? "default" : "secondary"}>
                          {rec.status}
                        </Badge>
                      </div>
                      <div className="flex gap-2 mt-2 text-xs">
                        <span className="text-green-600">{rec.matchedCount || 0} matched</span>
                        <span className="text-yellow-600">{rec.mismatchedCount || 0} mismatch</span>
                      </div>
                    </div>
                  ))
                )}
              </ScrollArea>
            </div>

            <div className="col-span-2">
              {selectedReconciliation ? (
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
                    <div>
                      <CardTitle>{formatPeriod(selectedReconciliation.returnPeriod)}</CardTitle>
                      <p className="text-sm text-muted-foreground">{selectedReconciliation.gstin}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => runReconciliationMutation.mutate(selectedReconciliation.id)}
                        disabled={runReconciliationMutation.isPending}
                        data-testid="button-run-recon"
                      >
                        {runReconciliationMutation.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Play className="h-4 w-4" />
                        )}
                        Run Matching
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => refetchItems()}>
                        <RefreshCw className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {selectedReconciliation.table4Data && (
                      <div className="mb-4 p-4 bg-muted/50 rounded-lg">
                        <h4 className="font-medium mb-2">GSTR-3B Table 4 Summary</h4>
                        <div className="grid grid-cols-4 gap-2 text-sm">
                          <div className="font-medium">Tax</div>
                          <div className="font-medium text-right">Eligible ITC</div>
                          <div className="font-medium text-right">Ineligible</div>
                          <div className="font-medium text-right">Reversed</div>
                          {["igst", "cgst", "sgst", "cess"].map(tax => (
                            <>
                              <div key={`${tax}-label`} className="uppercase">{tax}</div>
                              <div key={`${tax}-elig`} className="text-right font-mono text-green-600">
                                {(selectedReconciliation.table4Data as any)?.[tax]?.eligible || "0"}
                              </div>
                              <div key={`${tax}-inelig`} className="text-right font-mono text-red-600">
                                {(selectedReconciliation.table4Data as any)?.[tax]?.ineligible || "0"}
                              </div>
                              <div key={`${tax}-rev`} className="text-right font-mono text-yellow-600">
                                {(selectedReconciliation.table4Data as any)?.[tax]?.reversed || "0"}
                              </div>
                            </>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center gap-2 mb-4">
                      <Input
                        placeholder="Search invoice number, GSTIN..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="max-w-xs"
                        data-testid="input-search-invoices"
                      />
                      <Select value={statusFilter} onValueChange={setStatusFilter}>
                        <SelectTrigger className="w-[180px]">
                          <SelectValue placeholder="Filter by status" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Status</SelectItem>
                          <SelectItem value="matched">Matched</SelectItem>
                          <SelectItem value="mismatched">Mismatched</SelectItem>
                          <SelectItem value="missing_in_gstr">Missing in GSTR</SelectItem>
                          <SelectItem value="missing_in_books">Missing in Books</SelectItem>
                        </SelectContent>
                      </Select>
                      {selectedItems.size > 0 && (
                        <div className="flex gap-2 ml-auto">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => bulkActionMutation.mutate({ action: "accept", itcClaimStatus: "claimed" })}
                          >
                            Accept ({selectedItems.size})
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => bulkActionMutation.mutate({ action: "defer", itcClaimStatus: "not_claimed" })}
                          >
                            Defer
                          </Button>
                        </div>
                      )}
                    </div>

                    <ScrollArea className="h-[300px]">
                      <table className="w-full text-sm">
                        <thead className="bg-muted sticky top-0">
                          <tr>
                            <th className="p-2 text-left">
                              <Checkbox
                                checked={selectedItems.size === filteredItems.length && filteredItems.length > 0}
                                onCheckedChange={toggleSelectAll}
                              />
                            </th>
                            <th className="p-2 text-left">Invoice No.</th>
                            <th className="p-2 text-left">Supplier GSTIN</th>
                            <th className="p-2 text-right">Taxable</th>
                            <th className="p-2 text-right">IGST</th>
                            <th className="p-2 text-right">CGST+SGST</th>
                            <th className="p-2 text-center">Status</th>
                            <th className="p-2 text-center">ITC</th>
                            <th className="p-2 text-center">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredItems.map(item => {
                            const gstrInv = item.gstrInvoiceId ? gstrInvoiceMap.get(item.gstrInvoiceId) : null;
                            return (
                              <tr key={item.id} className="border-t hover:bg-muted/30">
                                <td className="p-2">
                                  <Checkbox
                                    checked={selectedItems.has(item.id)}
                                    onCheckedChange={(checked) => {
                                      const newSet = new Set(selectedItems);
                                      if (checked) {
                                        newSet.add(item.id);
                                      } else {
                                        newSet.delete(item.id);
                                      }
                                      setSelectedItems(newSet);
                                    }}
                                  />
                                </td>
                                <td className="p-2 font-mono">{gstrInv?.invoiceNumber || "-"}</td>
                                <td className="p-2 font-mono text-xs">{gstrInv?.supplierGstin || "-"}</td>
                                <td className="p-2 text-right font-mono">{gstrInv?.taxableValue || "-"}</td>
                                <td className="p-2 text-right font-mono">{gstrInv?.igstAmount || "0"}</td>
                                <td className="p-2 text-right font-mono">
                                  {gstrInv ? (parseFloat(gstrInv.cgstAmount || "0") + parseFloat(gstrInv.sgstAmount || "0")).toFixed(2) : "0"}
                                </td>
                                <td className="p-2 text-center">{getStatusBadge(item.matchStatus)}</td>
                                <td className="p-2 text-center">
                                  <Select
                                    value={item.itcClaimStatus || "not_claimed"}
                                    onValueChange={(v) => updateItemMutation.mutate({ id: item.id, itcClaimStatus: v })}
                                  >
                                    <SelectTrigger className="h-7 w-24 text-xs">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="claimed">Claimed</SelectItem>
                                      <SelectItem value="not_claimed">Not Claimed</SelectItem>
                                      <SelectItem value="reversed">Reversed</SelectItem>
                                      <SelectItem value="ineligible">Ineligible</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </td>
                                <td className="p-2 text-center">
                                  <Select
                                    value={item.action || ""}
                                    onValueChange={(v) => updateItemMutation.mutate({ id: item.id, action: v })}
                                  >
                                    <SelectTrigger className="h-7 w-20 text-xs">
                                      <SelectValue placeholder="-" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="accept">Accept</SelectItem>
                                      <SelectItem value="reject">Reject</SelectItem>
                                      <SelectItem value="defer">Defer</SelectItem>
                                      <SelectItem value="amend">Amend</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      {filteredItems.length === 0 && (
                        <div className="text-center text-muted-foreground py-8">
                          No items to display. Run matching to populate.
                        </div>
                      )}
                    </ScrollArea>
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardContent className="py-12 text-center text-muted-foreground">
                    Select a reconciliation from the list to view details
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="returns" className="space-y-4">
          <div className="border rounded-lg">
            <table className="w-full text-sm">
              <thead className="bg-muted">
                <tr>
                  <th className="p-3 text-left">GSTIN</th>
                  <th className="p-3 text-left">Type</th>
                  <th className="p-3 text-left">Period</th>
                  <th className="p-3 text-right">Invoices</th>
                  <th className="p-3 text-right">Taxable Value</th>
                  <th className="p-3 text-right">Total Tax</th>
                  <th className="p-3 text-left">Uploaded</th>
                  <th className="p-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                {gstReturns.map(ret => (
                  <tr key={ret.id} className="border-t">
                    <td className="p-3 font-mono">{ret.gstin}</td>
                    <td className="p-3">{ret.returnType.toUpperCase()}</td>
                    <td className="p-3">{formatPeriod(ret.returnPeriod)}</td>
                    <td className="p-3 text-right font-mono">{ret.totalInvoices}</td>
                    <td className="p-3 text-right font-mono">{ret.totalTaxableValue}</td>
                    <td className="p-3 text-right font-mono">
                      {(parseFloat(ret.totalIgst || "0") + parseFloat(ret.totalCgst || "0") + parseFloat(ret.totalSgst || "0")).toFixed(2)}
                    </td>
                    <td className="p-3 text-muted-foreground">
                      {new Date(ret.uploadedAt).toLocaleDateString()}
                    </td>
                    <td className="p-3 text-center">
                      <Badge variant={ret.status === "active" ? "default" : "secondary"}>
                        {ret.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
                {gstReturns.length === 0 && (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-muted-foreground">
                      No GSTR returns uploaded yet. Click "Upload GSTR-2B" to get started.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>

      <UploadGstrDialog
        open={uploadDialogOpen}
        onOpenChange={setUploadDialogOpen}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ["/api/gst/returns"] });
          queryClient.invalidateQueries({ queryKey: ["/api/gst/reconciliations"] });
        }}
      />
    </div>
  );
}

function UploadGstrDialog({
  open,
  onOpenChange,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const { toast } = useToast();
  const [gstin, setGstin] = useState("");
  const [returnType, setReturnType] = useState("gstr2b");
  const [returnPeriod, setReturnPeriod] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [createReconciliation, setCreateReconciliation] = useState(true);

  const currentYear = new Date().getFullYear();
  const periods = [];
  for (let y = currentYear; y >= currentYear - 2; y--) {
    for (let m = 12; m >= 1; m--) {
      periods.push({
        value: m.toString().padStart(2, "0") + y.toString(),
        label: `${MONTHS[m - 1]} ${y}`,
      });
    }
  }

  const handleUpload = async () => {
    if (!gstin || !returnPeriod || !file) {
      toast({ title: "Error", description: "Please fill all required fields", variant: "destructive" });
      return;
    }

    if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstin)) {
      toast({ title: "Error", description: "Invalid GSTIN format", variant: "destructive" });
      return;
    }

    setIsUploading(true);

    try {
      const reader = new FileReader();
      const fileData = await new Promise<string>((resolve, reject) => {
        reader.onload = () => {
          const result = reader.result as string;
          resolve(result.split(",")[1]);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const res = await apiRequest("POST", "/api/gst/returns/upload", {
        gstin,
        returnType,
        returnPeriod,
        fileData,
        fileName: file.name,
      });

      const result = await res.json();

      if (createReconciliation) {
        await apiRequest("POST", "/api/gst/reconciliations", {
          gstin,
          returnPeriod,
          returnId: result.return.id,
        });
      }

      toast({
        title: "Upload successful",
        description: `${result.invoiceCount} invoices imported from ${returnType.toUpperCase()}`,
      });

      onSuccess();
      onOpenChange(false);
      setGstin("");
      setReturnPeriod("");
      setFile(null);
    } catch (error: any) {
      toast({
        title: "Upload failed",
        description: error.message || "Failed to upload GSTR file",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Upload GSTR-2B/2A</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label>GSTIN</Label>
            <Input
              value={gstin}
              onChange={(e) => setGstin(e.target.value.toUpperCase())}
              placeholder="e.g., 27AABCS1234M1ZM"
              maxLength={15}
              data-testid="input-upload-gstin"
            />
          </div>

          <div>
            <Label>Return Type</Label>
            <Select value={returnType} onValueChange={setReturnType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="gstr2b">GSTR-2B</SelectItem>
                <SelectItem value="gstr2a">GSTR-2A</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Return Period</Label>
            <Select value={returnPeriod} onValueChange={setReturnPeriod}>
              <SelectTrigger>
                <SelectValue placeholder="Select period" />
              </SelectTrigger>
              <SelectContent>
                {periods.map(p => (
                  <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>JSON File (from GST Portal)</Label>
            <Input
              type="file"
              accept=".json"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              data-testid="input-gstr-file"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Upload the JSON file downloaded from GST portal
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Checkbox
              id="create-recon"
              checked={createReconciliation}
              onCheckedChange={(v) => setCreateReconciliation(v === true)}
            />
            <Label htmlFor="create-recon">Create reconciliation after upload</Label>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleUpload} disabled={isUploading} data-testid="button-submit-upload">
            {isUploading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Upload
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
