import { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useDropzone } from "react-dropzone";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  Upload,
  FileText,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Loader2,
  Download,
  Eye,
  RefreshCw,
} from "lucide-react";
import type { Vendor, BillUploadBatch, BillUploadItem, ChartOfAccount } from "@shared/schema";

interface BillUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

interface FileToUpload {
  file: File;
  name: string;
  status: "pending" | "uploading" | "success" | "error";
  error?: string;
  extractedData?: any;
}

export function BillUploadDialog({ open, onOpenChange, onSuccess }: BillUploadDialogProps) {
  const { toast } = useToast();
  const [files, setFiles] = useState<FileToUpload[]>([]);
  const [currentBatchId, setCurrentBatchId] = useState<number | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeTab, setActiveTab] = useState("upload");

  const { data: vendors = [] } = useQuery<Vendor[]>({
    queryKey: ["/api/vendors"],
  });

  const { data: accounts = [] } = useQuery<ChartOfAccount[]>({
    queryKey: ["/api/chart-of-accounts"],
  });

  const { data: reviewQueue = [], refetch: refetchReviewQueue } = useQuery<BillUploadItem[]>({
    queryKey: ["/api/vendor-bills/review-queue"],
  });

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const newFiles = acceptedFiles.map(file => ({
      file,
      name: file.name,
      status: "pending" as const,
    }));
    setFiles(prev => [...prev, ...newFiles]);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "image/*": [".jpg", ".jpeg", ".png", ".gif", ".webp"],
      "application/pdf": [".pdf"],
    },
    multiple: true,
  });

  const processFiles = async () => {
    if (files.length === 0) return;

    setIsProcessing(true);

    try {
      const batchRes = await apiRequest("POST", "/api/vendor-bills/upload-batches", {
        uploadType: "drag_drop",
        totalFiles: files.length,
      });
      const batch = await batchRes.json();
      setCurrentBatchId(batch.id);

      for (let i = 0; i < files.length; i++) {
        const fileItem = files[i];
        setFiles(prev => prev.map((f, idx) => 
          idx === i ? { ...f, status: "uploading" } : f
        ));

        try {
          const reader = new FileReader();
          const fileData = await new Promise<string>((resolve, reject) => {
            reader.onload = () => {
              const result = reader.result as string;
              resolve(result.split(",")[1]);
            };
            reader.onerror = reject;
            reader.readAsDataURL(fileItem.file);
          });

          const res = await apiRequest("POST", `/api/vendor-bills/upload-batches/${batch.id}/process-file`, {
            fileName: fileItem.name,
            fileData,
            fileSize: fileItem.file.size,
            fileType: fileItem.file.type,
          });
          
          const result = await res.json();
          
          setFiles(prev => prev.map((f, idx) => 
            idx === i ? { 
              ...f, 
              status: result.error ? "error" : "success",
              error: result.error,
              extractedData: result.extractedData,
            } : f
          ));
        } catch (error: any) {
          setFiles(prev => prev.map((f, idx) => 
            idx === i ? { ...f, status: "error", error: error.message } : f
          ));
        }
      }

      toast({
        title: "Processing complete",
        description: "Files have been processed. Review the extracted data in the Review tab.",
      });
      
      refetchReviewQueue();
      setActiveTab("review");
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create upload batch",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const downloadTemplate = async () => {
    try {
      const response = await fetch("/api/vendor-bills/import-template", {
        credentials: "include",
      });
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "vendor_bills_import_template.xlsx";
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to download template",
        variant: "destructive",
      });
    }
  };

  const clearFiles = () => {
    setFiles([]);
    setCurrentBatchId(null);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "pending": return <FileText className="h-4 w-4 text-muted-foreground" />;
      case "uploading": return <Loader2 className="h-4 w-4 animate-spin text-blue-500" />;
      case "success": return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case "error": return <XCircle className="h-4 w-4 text-red-500" />;
      default: return null;
    }
  };

  const processedCount = files.filter(f => f.status === "success" || f.status === "error").length;
  const progress = files.length > 0 ? (processedCount / files.length) * 100 : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>Bulk Upload Vendor Bills</DialogTitle>
          <DialogDescription>
            Upload bill documents for AI extraction and review before syncing to the system.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 overflow-hidden flex flex-col">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="upload" data-testid="tab-upload">
              <Upload className="h-4 w-4 mr-2" />
              Upload
            </TabsTrigger>
            <TabsTrigger value="review" data-testid="tab-review">
              <Eye className="h-4 w-4 mr-2" />
              Review Queue ({reviewQueue.length})
            </TabsTrigger>
            <TabsTrigger value="excel" data-testid="tab-excel">
              <FileText className="h-4 w-4 mr-2" />
              Excel Import
            </TabsTrigger>
          </TabsList>

          <TabsContent value="upload" className="flex-1 overflow-hidden flex flex-col gap-4 mt-4">
            <div
              {...getRootProps()}
              className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
                isDragActive ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-primary/50"
              }`}
              data-testid="dropzone-bills"
            >
              <input {...getInputProps()} />
              <Upload className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              {isDragActive ? (
                <p className="text-lg">Drop the files here...</p>
              ) : (
                <>
                  <p className="text-lg mb-2">Drag & drop vendor bill files here</p>
                  <p className="text-sm text-muted-foreground">
                    Supports images (JPG, PNG, WebP) and PDFs
                  </p>
                </>
              )}
            </div>

            {files.length > 0 && (
              <div className="flex-1 overflow-hidden flex flex-col">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm text-muted-foreground">
                    {files.length} file(s) queued
                  </span>
                  <Button variant="ghost" size="sm" onClick={clearFiles} disabled={isProcessing}>
                    Clear All
                  </Button>
                </div>

                {isProcessing && (
                  <Progress value={progress} className="mb-2" />
                )}

                <ScrollArea className="flex-1 border rounded-lg p-2">
                  <div className="space-y-2">
                    {files.map((file, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between p-2 bg-muted/50 rounded"
                      >
                        <div className="flex items-center gap-2">
                          {getStatusIcon(file.status)}
                          <span className="text-sm truncate max-w-[300px]">{file.name}</span>
                        </div>
                        {file.status === "error" && (
                          <span className="text-xs text-red-500">{file.error}</span>
                        )}
                        {file.status === "success" && (
                          <Badge variant="secondary">Extracted</Badge>
                        )}
                      </div>
                    ))}
                  </div>
                </ScrollArea>

                <Button
                  onClick={processFiles}
                  disabled={isProcessing || files.filter(f => f.status === "pending").length === 0}
                  className="mt-4"
                  data-testid="button-process-files"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4 mr-2" />
                      Process {files.filter(f => f.status === "pending").length} File(s)
                    </>
                  )}
                </Button>
              </div>
            )}
          </TabsContent>

          <TabsContent value="review" className="flex-1 overflow-hidden mt-4">
            <div className="flex justify-between items-center mb-4">
              <span className="text-sm text-muted-foreground">
                {reviewQueue.length} item(s) pending review
              </span>
              <Button variant="ghost" size="sm" onClick={() => refetchReviewQueue()}>
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh
              </Button>
            </div>

            <ScrollArea className="flex-1">
              {reviewQueue.length === 0 ? (
                <div className="text-center text-muted-foreground py-8">
                  No items pending review. Upload some bills to get started.
                </div>
              ) : (
                <div className="space-y-4">
                  {reviewQueue.map((item) => (
                    <ReviewItemCard
                      key={item.id}
                      item={item}
                      vendors={vendors}
                      accounts={accounts}
                      onApprove={() => {
                        refetchReviewQueue();
                        queryClient.invalidateQueries({ queryKey: ["/api/vendor-bills"] });
                      }}
                      onReject={() => refetchReviewQueue()}
                    />
                  ))}
                </div>
              )}
            </ScrollArea>
          </TabsContent>

          <TabsContent value="excel" className="mt-4 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Download Template</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">
                  Download the Excel template with the required columns for bulk import.
                  Fill in your vendor bills and upload the completed file.
                </p>
                <Button onClick={downloadTemplate} data-testid="button-download-template">
                  <Download className="h-4 w-4 mr-2" />
                  Download Template
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Import Excel File</CardTitle>
              </CardHeader>
              <CardContent>
                <ExcelImportSection onSuccess={() => {
                  queryClient.invalidateQueries({ queryKey: ["/api/vendor-bills"] });
                  onSuccess();
                }} />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

interface ReviewItemCardProps {
  item: BillUploadItem;
  vendors: Vendor[];
  accounts: ChartOfAccount[];
  onApprove: () => void;
  onReject: () => void;
}

function ReviewItemCard({ item, vendors, accounts, onApprove, onReject }: ReviewItemCardProps) {
  const { toast } = useToast();
  const extractedData = item.extractedData as any;
  const mismatchFlags = item.mismatchFlags as any;

  const [formData, setFormData] = useState({
    vendorId: item.vendorId || 0,
    billNumber: extractedData?.invoiceNumber || "",
    billDate: extractedData?.date || new Date().toISOString().split("T")[0],
    dueDate: extractedData?.dueDate || "",
    subtotal: extractedData?.subtotal || 0,
    taxAmount: extractedData?.taxAmount || 0,
    notes: extractedData?.notes || "",
    expenseAccountId: 0,
    isSelfTds: false,
    isRcm: false,
    vendorGstin: extractedData?.vendor?.gstin || "",
    gstTreatment: extractedData?.gstTreatment || "regular",
    placeOfSupply: extractedData?.placeOfSupply || "",
    cgstAmount: extractedData?.taxBreakdown?.cgst || 0,
    sgstAmount: extractedData?.taxBreakdown?.sgst || 0,
    igstAmount: extractedData?.taxBreakdown?.igst || 0,
    tdsSection: "",
    tdsRate: 0,
  });
  
  const lineItems = extractedData?.lineItems || [];

  const approveMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/vendor-bills/upload-items/${item.id}/approve`, formData);
    },
    onSuccess: () => {
      toast({ title: "Bill created", description: "Vendor bill has been added to the system." });
      onApprove();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to approve item", variant: "destructive" });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/vendor-bills/upload-items/${item.id}/reject`, { reason: "Rejected during review" });
    },
    onSuccess: () => {
      toast({ title: "Item rejected", description: "The upload item has been rejected." });
      onReject();
    },
  });

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex justify-between items-start gap-2">
          <div>
            <CardTitle className="text-base">{item.fileName}</CardTitle>
            <p className="text-xs text-muted-foreground">
              Uploaded {new Date(item.createdAt).toLocaleString()}
            </p>
          </div>
          <div className="flex gap-1">
            {mismatchFlags?.gstin && (
              <Badge variant="destructive" className="text-xs">
                <AlertTriangle className="h-3 w-3 mr-1" />
                GSTIN Mismatch
              </Badge>
            )}
            {mismatchFlags?.name && (
              <Badge variant="secondary" className="text-xs">
                <AlertTriangle className="h-3 w-3 mr-1" />
                Name Differs
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label>Vendor</Label>
            <Select
              value={String(formData.vendorId)}
              onValueChange={(v) => setFormData({ ...formData, vendorId: parseInt(v) })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select vendor" />
              </SelectTrigger>
              <SelectContent>
                {vendors.map((v) => (
                  <SelectItem key={v.id} value={String(v.id)}>{v.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Bill Number</Label>
            <Input
              value={formData.billNumber}
              onChange={(e) => setFormData({ ...formData, billNumber: e.target.value })}
            />
          </div>
          <div>
            <Label>Bill Date</Label>
            <Input
              type="date"
              value={formData.billDate}
              onChange={(e) => setFormData({ ...formData, billDate: e.target.value })}
            />
          </div>
          <div>
            <Label>Due Date</Label>
            <Input
              type="date"
              value={formData.dueDate}
              onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
            />
          </div>
          <div>
            <Label>Subtotal</Label>
            <Input
              type="number"
              value={formData.subtotal}
              onChange={(e) => setFormData({ ...formData, subtotal: parseFloat(e.target.value) || 0 })}
            />
          </div>
          <div>
            <Label>Tax Amount</Label>
            <Input
              type="number"
              value={formData.taxAmount}
              onChange={(e) => setFormData({ ...formData, taxAmount: parseFloat(e.target.value) || 0 })}
            />
          </div>
          <div>
            <Label>GSTIN</Label>
            <Input
              value={formData.vendorGstin}
              onChange={(e) => setFormData({ ...formData, vendorGstin: e.target.value })}
              placeholder="e.g., 27AABCS1234M1ZM"
            />
          </div>
          <div>
            <Label>Expense Account</Label>
            <Select
              value={String(formData.expenseAccountId || "")}
              onValueChange={(v) => setFormData({ ...formData, expenseAccountId: parseInt(v) || 0 })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select account" />
              </SelectTrigger>
              <SelectContent>
                {accounts.filter(a => a.type === "expense").map((a) => (
                  <SelectItem key={a.id} value={String(a.id)}>{a.code} - {a.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>GST Treatment</Label>
            <Select
              value={formData.gstTreatment}
              onValueChange={(v) => setFormData({ ...formData, gstTreatment: v })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select GST treatment" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="regular">Regular</SelectItem>
                <SelectItem value="composition">Composition</SelectItem>
                <SelectItem value="unregistered">Unregistered</SelectItem>
                <SelectItem value="export">Export</SelectItem>
                <SelectItem value="sez">SEZ</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Place of Supply</Label>
            <Input
              value={formData.placeOfSupply}
              onChange={(e) => setFormData({ ...formData, placeOfSupply: e.target.value })}
              placeholder="e.g., Maharashtra"
            />
          </div>
        </div>
        
        <div className="grid grid-cols-3 gap-4 mt-4">
          <div>
            <Label>CGST Amount</Label>
            <Input
              type="number"
              value={formData.cgstAmount}
              onChange={(e) => setFormData({ ...formData, cgstAmount: parseFloat(e.target.value) || 0 })}
            />
          </div>
          <div>
            <Label>SGST Amount</Label>
            <Input
              type="number"
              value={formData.sgstAmount}
              onChange={(e) => setFormData({ ...formData, sgstAmount: parseFloat(e.target.value) || 0 })}
            />
          </div>
          <div>
            <Label>IGST Amount</Label>
            <Input
              type="number"
              value={formData.igstAmount}
              onChange={(e) => setFormData({ ...formData, igstAmount: parseFloat(e.target.value) || 0 })}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-4 mt-4">
          <div className="flex items-center gap-2">
            <Checkbox
              id={`tds-${item.id}`}
              checked={formData.isSelfTds}
              onCheckedChange={(v) => setFormData({ ...formData, isSelfTds: v === true })}
            />
            <Label htmlFor={`tds-${item.id}`}>Self-TDS Applicable</Label>
          </div>
          {formData.isSelfTds && (
            <>
              <div>
                <Label>TDS Section</Label>
                <Select
                  value={formData.tdsSection}
                  onValueChange={(v) => setFormData({ ...formData, tdsSection: v })}
                >
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Select section" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="194C">194C - Contractors</SelectItem>
                    <SelectItem value="194J">194J - Professional</SelectItem>
                    <SelectItem value="194H">194H - Commission</SelectItem>
                    <SelectItem value="194I">194I - Rent</SelectItem>
                    <SelectItem value="194A">194A - Interest</SelectItem>
                    <SelectItem value="194Q">194Q - Purchase</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>TDS Rate (%)</Label>
                <Input
                  type="number"
                  value={formData.tdsRate}
                  onChange={(e) => setFormData({ ...formData, tdsRate: parseFloat(e.target.value) || 0 })}
                  className="w-[100px]"
                  step="0.1"
                />
              </div>
            </>
          )}
          <div className="flex items-center gap-2">
            <Checkbox
              id={`rcm-${item.id}`}
              checked={formData.isRcm}
              onCheckedChange={(v) => setFormData({ ...formData, isRcm: v === true })}
            />
            <Label htmlFor={`rcm-${item.id}`}>RCM Applicable</Label>
          </div>
        </div>

        {lineItems.length > 0 && (
          <div className="mt-4">
            <Label className="mb-2 block">Extracted Line Items</Label>
            <div className="border rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted">
                  <tr>
                    <th className="text-left p-2">Description</th>
                    <th className="text-right p-2">Qty</th>
                    <th className="text-right p-2">Rate</th>
                    <th className="text-right p-2">Amount</th>
                    <th className="text-left p-2">HSN/SAC</th>
                  </tr>
                </thead>
                <tbody>
                  {lineItems.map((li: any, idx: number) => (
                    <tr key={idx} className="border-t">
                      <td className="p-2">{li.description}</td>
                      <td className="p-2 text-right font-mono">{li.quantity || 1}</td>
                      <td className="p-2 text-right font-mono">{li.rate?.toFixed(2) || '-'}</td>
                      <td className="p-2 text-right font-mono">{li.amount?.toFixed(2)}</td>
                      <td className="p-2">{li.hsnSac || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 mt-4">
          <Button
            variant="outline"
            onClick={() => rejectMutation.mutate()}
            disabled={rejectMutation.isPending}
            data-testid={`button-reject-${item.id}`}
          >
            Reject
          </Button>
          <Button
            onClick={() => approveMutation.mutate()}
            disabled={approveMutation.isPending || !formData.vendorId || !formData.billNumber}
            data-testid={`button-approve-${item.id}`}
          >
            {approveMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Approve & Create Bill
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function ExcelImportSection({ onSuccess }: { onSuccess: () => void }) {
  const { toast } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<{ success: number; failed: number; errors: any[] } | null>(null);

  const handleImport = async () => {
    if (!file) return;

    setIsImporting(true);
    setImportResult(null);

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

      const res = await apiRequest("POST", "/api/vendor-bills/import-excel", {
        fileData,
        fileName: file.name,
      });
      
      const result = await res.json();
      setImportResult(result.results);
      
      if (result.results.failed === 0) {
        toast({
          title: "Import successful",
          description: `${result.results.success} bills imported successfully.`,
        });
        onSuccess();
      } else {
        toast({
          title: "Import completed with errors",
          description: `${result.results.success} succeeded, ${result.results.failed} failed.`,
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Import failed",
        description: "Failed to import Excel file",
        variant: "destructive",
      });
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <Label>Select Excel File</Label>
        <Input
          type="file"
          accept=".xlsx,.xls"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
          className="mt-1"
          data-testid="input-excel-file"
        />
      </div>

      <Button
        onClick={handleImport}
        disabled={!file || isImporting}
        data-testid="button-import-excel"
      >
        {isImporting ? (
          <>
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            Importing...
          </>
        ) : (
          <>
            <Upload className="h-4 w-4 mr-2" />
            Import Bills
          </>
        )}
      </Button>

      {importResult && (
        <div className="p-4 border rounded-lg">
          <div className="flex gap-4 mb-2">
            <span className="text-green-600">
              <CheckCircle2 className="h-4 w-4 inline mr-1" />
              {importResult.success} succeeded
            </span>
            {importResult.failed > 0 && (
              <span className="text-red-600">
                <XCircle className="h-4 w-4 inline mr-1" />
                {importResult.failed} failed
              </span>
            )}
          </div>
          {importResult.errors.length > 0 && (
            <div className="mt-2">
              <p className="text-sm font-medium">Errors:</p>
              <ul className="text-sm text-red-600 list-disc list-inside">
                {importResult.errors.slice(0, 5).map((e, i) => (
                  <li key={i}>Row {e.row}: {e.message}</li>
                ))}
                {importResult.errors.length > 5 && (
                  <li>...and {importResult.errors.length - 5} more</li>
                )}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
