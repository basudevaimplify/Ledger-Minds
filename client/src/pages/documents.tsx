import { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  Upload, 
  FileText, 
  Eye, 
  Download, 
  CheckCircle, 
  Clock, 
  AlertTriangle,
  Loader2,
  X,
  Link as LinkIcon,
  RefreshCw,
  Trash2,
  FileWarning,
  Sparkles,
  ScanText,
  FileImage,
  FileSpreadsheet,
  PenTool,
  Play,
  Layers,
  FileType,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { DataTable, Column, StatusBadge } from "@/components/data-table";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import type { Document, ExtractedDocumentData } from "@shared/schema";

const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  vendor_invoice: "Vendor Invoice",
  customer_invoice: "Customer Invoice",
  receipt: "Receipt",
  bank_statement: "Bank Statement",
  credit_note: "Credit Note",
  purchase_order: "Purchase Order",
  expense_receipt: "Expense Receipt",
  payment_confirmation: "Payment Confirmation",
  contract: "Contract",
  unknown: "Unknown",
};

const STATUS_CONFIG: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; icon: any }> = {
  pending: { label: "Pending", variant: "secondary", icon: Clock },
  classifying: { label: "Processing...", variant: "outline", icon: Loader2 },
  classified: { label: "Classified", variant: "default", icon: Sparkles },
  extracted: { label: "Extracted", variant: "default", icon: CheckCircle },
  exception: { label: "Exception", variant: "destructive", icon: AlertTriangle },
  reviewed: { label: "Reviewed", variant: "default", icon: CheckCircle },
  linked: { label: "Linked", variant: "default", icon: LinkIcon },
};

function DocumentStatusBadge({ status }: { status: string }) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.pending;
  const Icon = config.icon;
  return (
    <Badge variant={config.variant} className="gap-1">
      <Icon className={`h-3 w-3 ${status === "classifying" ? "animate-spin" : ""}`} />
      {config.label}
    </Badge>
  );
}

function ConfidenceBar({ score }: { score: number | null }) {
  if (score === null) return <span className="text-muted-foreground">-</span>;
  const numScore = Number(score);
  let color = "bg-red-500";
  if (numScore >= 85) color = "bg-green-500";
  else if (numScore >= 60) color = "bg-amber-500";
  
  return (
    <div className="flex items-center gap-2">
      <div className="w-16 h-2 bg-muted rounded-full overflow-hidden">
        <div className={`h-full ${color}`} style={{ width: `${numScore}%` }} />
      </div>
      <span className="text-xs text-muted-foreground">{numScore.toFixed(0)}%</span>
    </div>
  );
}

export default function Documents() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isDragging, setIsDragging] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState<Document | null>(null);
  const [showLinkDialog, setShowLinkDialog] = useState(false);
  const [linkEntityType, setLinkEntityType] = useState<string>("");
  const [linkEntityId, setLinkEntityId] = useState<string>("");
  const [showBulkImportDialog, setShowBulkImportDialog] = useState(false);
  const [bulkImportParseResult, setBulkImportParseResult] = useState<any>(null);
  const [bulkImportMapping, setBulkImportMapping] = useState<Record<string, string>>({});
  const [bulkImportType, setBulkImportType] = useState<string>("vendor_bill");
  const [batchProgress, setBatchProgress] = useState<{ processing: boolean; current: number; total: number } | null>(null);

  const { data: documents = [], isLoading } = useQuery<Document[]>({
    queryKey: ["/api/documents"],
  });

  const { data: stats } = useQuery<{
    total: number;
    pending: number;
    classifying: number;
    classified: number;
    exception: number;
    reviewed: number;
  }>({
    queryKey: ["/api/documents/stats"],
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/documents/upload", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Upload failed");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      queryClient.invalidateQueries({ queryKey: ["/api/documents/stats"] });
      toast({ title: "Document uploaded successfully" });
    },
    onError: (error: Error) => {
      toast({ title: "Upload failed", description: error.message, variant: "destructive" });
    },
  });

  const processMutation = useMutation({
    mutationFn: async (docId: number) => {
      const res = await apiRequest("POST", `/api/documents/${docId}/process`);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      queryClient.invalidateQueries({ queryKey: ["/api/documents/stats"] });
      const action = data.processingResult?.recommendedAction;
      const confidence = data.processingResult?.overallConfidence;
      toast({
        title: "Document processed",
        description: `Classified as ${DOCUMENT_TYPE_LABELS[data.document.documentType] || data.document.documentType} (${confidence?.toFixed(0)}% confidence). Recommended: ${action?.replace("_", " ")}`,
      });
      setSelectedDocument(data.document);
    },
    onError: (error: Error) => {
      toast({ title: "Processing failed", description: error.message, variant: "destructive" });
    },
  });

  const linkMutation = useMutation({
    mutationFn: async ({ docId, entityType, entityId }: { docId: number; entityType: string; entityId: number }) => {
      const res = await apiRequest("POST", `/api/documents/${docId}/link`, { entityType, entityId });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      toast({ title: "Document linked successfully" });
      setShowLinkDialog(false);
      setSelectedDocument(null);
    },
    onError: (error: Error) => {
      toast({ title: "Linking failed", description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (docId: number) => {
      await apiRequest("DELETE", `/api/documents/${docId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      queryClient.invalidateQueries({ queryKey: ["/api/documents/stats"] });
      toast({ title: "Document deleted" });
    },
  });

  const ocrMutation = useMutation({
    mutationFn: async (docId: number) => {
      const res = await apiRequest("POST", `/api/documents/${docId}/ocr`);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      toast({
        title: "OCR Complete",
        description: data.message || `Extracted text with ${data.ocrResult?.confidence}% confidence`,
      });
      if (selectedDocument) {
        const updatedExtractedData = {
          ...(selectedDocument.extractedData || {}),
          rawText: data.ocrResult?.extractedText,
          ocrConfidence: data.ocrResult?.confidence,
          ocrLanguage: data.ocrResult?.language,
        };
        setSelectedDocument({
          ...selectedDocument,
          extractedData: updatedExtractedData as any,
        });
      }
    },
    onError: (error: Error) => {
      toast({ title: "OCR failed", description: error.message, variant: "destructive" });
    },
  });

  const isImageDocument = (doc: Document) => {
    const imageTypes = ["image/jpeg", "image/png", "image/gif", "image/webp", "image/bmp"];
    return doc.fileType && imageTypes.includes(doc.fileType);
  };

  const isPdfDocument = (doc: Document) => {
    return doc.fileType === "application/pdf";
  };

  const isSpreadsheetDocument = (doc: Document) => {
    const spreadsheetTypes = ["text/csv", "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"];
    return doc.fileType && spreadsheetTypes.includes(doc.fileType);
  };

  // Handwriting OCR mutation
  const handwritingOcrMutation = useMutation({
    mutationFn: async (docId: number) => {
      const res = await apiRequest("POST", `/api/documents/${docId}/ocr-handwriting`);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      toast({
        title: "Handwriting OCR Complete",
        description: `Extracted ${data.ocrResult?.extractedText?.length || 0} characters${data.ocrResult?.isHandwritten ? " (handwritten content detected)" : ""}`,
      });
      if (selectedDocument) {
        setSelectedDocument({
          ...selectedDocument,
          extractedData: {
            ...(selectedDocument.extractedData || {}),
            rawText: data.ocrResult?.extractedText,
            ocrConfidence: data.ocrResult?.confidence,
            isHandwritten: data.ocrResult?.isHandwritten,
            ocrMode: "handwriting",
          } as any,
        });
      }
    },
    onError: (error: Error) => {
      toast({ title: "Handwriting OCR failed", description: error.message, variant: "destructive" });
    },
  });

  // PDF OCR mutation
  const pdfOcrMutation = useMutation({
    mutationFn: async (docId: number) => {
      const res = await apiRequest("POST", `/api/documents/${docId}/ocr-pdf`);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      toast({
        title: "PDF OCR Complete",
        description: `Extracted text from ${data.ocrResult?.pageCount || 1} pages with ${data.ocrResult?.confidence}% confidence`,
      });
      if (selectedDocument) {
        setSelectedDocument({
          ...selectedDocument,
          extractedData: {
            ...(selectedDocument.extractedData || {}),
            rawText: data.ocrResult?.extractedText,
            ocrConfidence: data.ocrResult?.confidence,
            pageCount: data.ocrResult?.pageCount,
            ocrMode: "pdf",
          } as any,
        });
      }
    },
    onError: (error: Error) => {
      toast({ title: "PDF OCR failed", description: error.message, variant: "destructive" });
    },
  });

  // Spreadsheet parse mutation
  const parseSpreadsheetMutation = useMutation({
    mutationFn: async (docId: number) => {
      const res = await apiRequest("POST", `/api/documents/${docId}/parse-spreadsheet`);
      return res.json();
    },
    onSuccess: (data) => {
      setBulkImportParseResult(data.parseResult);
      setBulkImportMapping(data.parseResult?.suggestedMapping || {});
      setShowBulkImportDialog(true);
      toast({
        title: "Spreadsheet Parsed",
        description: `Found ${data.parseResult?.totalRows || 0} rows (${data.parseResult?.validRows || 0} valid for import)`,
      });
    },
    onError: (error: Error) => {
      toast({ title: "Spreadsheet parsing failed", description: error.message, variant: "destructive" });
    },
  });

  // Bulk import mutation
  const bulkImportMutation = useMutation({
    mutationFn: async ({ docId, columnMapping, targetType }: { docId: number; columnMapping: Record<string, string>; targetType: string }) => {
      const res = await apiRequest("POST", `/api/documents/${docId}/bulk-import`, { columnMapping, targetType });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      queryClient.invalidateQueries({ queryKey: ["/api/vendor-bills"] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      setShowBulkImportDialog(false);
      setBulkImportParseResult(null);
      toast({
        title: "Bulk Import Complete",
        description: data.message,
      });
    },
    onError: (error: Error) => {
      toast({ title: "Bulk import failed", description: error.message, variant: "destructive" });
    },
  });

  // Batch process all pending documents
  const batchProcessMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/documents/batch-process");
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      queryClient.invalidateQueries({ queryKey: ["/api/documents/stats"] });
      setBatchProgress(null);
      toast({
        title: "Batch Processing Complete",
        description: data.message,
      });
    },
    onError: (error: Error) => {
      setBatchProgress(null);
      toast({ title: "Batch processing failed", description: error.message, variant: "destructive" });
    },
  });

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    files.forEach(file => uploadMutation.mutate(file));
  }, [uploadMutation]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    files.forEach(file => uploadMutation.mutate(file));
    e.target.value = "";
  };

  const columns: Column<Document>[] = [
    { 
      key: "fileName", 
      header: "File Name", 
      sortable: true,
      render: (doc) => (
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-muted-foreground" />
          <span className="font-medium truncate max-w-[200px]">{doc.fileName}</span>
        </div>
      ),
    },
    {
      key: "documentType",
      header: "Type",
      render: (doc) => (
        <Badge variant="outline" className="capitalize">
          {DOCUMENT_TYPE_LABELS[doc.documentType || "unknown"] || doc.documentType || "Unknown"}
        </Badge>
      ),
    },
    { 
      key: "fileType", 
      header: "Format",
      render: (doc) => doc.fileType?.split("/")[1]?.toUpperCase() || doc.fileType,
    },
    {
      key: "fileSize",
      header: "Size",
      render: (doc) => doc.fileSize ? `${(doc.fileSize / 1024).toFixed(1)} KB` : "-",
    },
    {
      key: "status",
      header: "Status",
      render: (doc) => <DocumentStatusBadge status={doc.status} />,
    },
    {
      key: "confidenceScore",
      header: "AI Confidence",
      render: (doc) => <ConfidenceBar score={doc.confidenceScore ? Number(doc.confidenceScore) : null} />,
    },
    {
      key: "linkedEntityType",
      header: "Linked To",
      render: (doc) => doc.linkedEntityType ? (
        <Badge variant="secondary" className="gap-1">
          <LinkIcon className="h-3 w-3" />
          {doc.linkedEntityType.replace("_", " ")} #{doc.linkedEntityId}
        </Badge>
      ) : "-",
    },
    {
      key: "createdAt",
      header: "Uploaded",
      sortable: true,
      render: (doc) => new Date(doc.createdAt).toLocaleDateString(),
    },
  ];

  const docStats = stats || {
    total: documents.length,
    pending: documents.filter((d) => d.status === "pending").length,
    classifying: documents.filter((d) => d.status === "classifying").length,
    classified: documents.filter((d) => d.status === "classified" || d.status === "extracted").length,
    exception: documents.filter((d) => d.status === "exception").length,
    reviewed: documents.filter((d) => d.status === "reviewed" || d.status === "linked").length,
  };

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-24" />)}
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6" data-testid="page-documents">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold">Document Inbox</h1>
          <p className="text-muted-foreground">Upload, classify, and link source documents</p>
        </div>
        {docStats.pending > 0 && (
          <Button
            onClick={() => batchProcessMutation.mutate()}
            disabled={batchProcessMutation.isPending}
            data-testid="button-batch-process"
          >
            {batchProcessMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Processing {docStats.pending} documents...
              </>
            ) : (
              <>
                <Layers className="h-4 w-4 mr-2" />
                Process All Pending ({docStats.pending})
              </>
            )}
          </Button>
        )}
      </div>

      <div 
        className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
          isDragging ? "border-primary bg-primary/5" : "border-muted-foreground/25"
        }`}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        data-testid="dropzone-upload"
      >
        <Upload className={`h-10 w-10 mx-auto mb-4 ${isDragging ? "text-primary" : "text-muted-foreground"}`} />
        <p className="text-lg font-medium mb-2">
          {isDragging ? "Drop files here" : "Drag and drop documents here"}
        </p>
        <p className="text-sm text-muted-foreground mb-4">
          Supports PDF, images (JPEG, PNG), CSV, and Excel files up to 10MB
        </p>
        <label>
          <input
            type="file"
            className="hidden"
            accept=".pdf,.jpg,.jpeg,.png,.gif,.csv,.xls,.xlsx"
            multiple
            onChange={handleFileSelect}
            data-testid="input-file-upload"
          />
          <Button variant="outline" className="cursor-pointer" asChild disabled={uploadMutation.isPending}>
            <span>
              {uploadMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Uploading...
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4 mr-2" />
                  Select Files
                </>
              )}
            </span>
          </Button>
        </label>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <Card className="hover-elevate">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total</CardTitle>
            <FileText className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{docStats.total}</div>
          </CardContent>
        </Card>
        <Card className="hover-elevate">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Pending</CardTitle>
            <Clock className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">{docStats.pending}</div>
          </CardContent>
        </Card>
        <Card className="hover-elevate">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Classified</CardTitle>
            <Sparkles className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{docStats.classified}</div>
          </CardContent>
        </Card>
        <Card className="hover-elevate">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Exceptions</CardTitle>
            <FileWarning className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{docStats.exception}</div>
          </CardContent>
        </Card>
        <Card className="hover-elevate">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Reviewed</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{docStats.reviewed}</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-0">
          <DataTable
            data={documents}
            columns={columns}
            searchKey="fileName"
            searchPlaceholder="Search documents..."
            actions={(doc) => [
              {
                label: "View Details",
                onClick: () => setSelectedDocument(doc),
              },
              ...(doc.status === "pending" ? [{
                label: "Classify with AI",
                onClick: () => processMutation.mutate(doc.id),
              }] : []),
              ...(isImageDocument(doc) ? [{
                label: "Extract Text (OCR)",
                onClick: () => ocrMutation.mutate(doc.id),
              }] : []),
              ...(doc.status === "classified" || doc.status === "reviewed" ? [{
                label: "Link to Record",
                onClick: () => {
                  setSelectedDocument(doc);
                  setShowLinkDialog(true);
                },
              }] : []),
              {
                label: "Download",
                onClick: () => window.open(`/api/documents/${doc.id}/download`, "_blank"),
              },
              {
                label: "Delete",
                onClick: () => {
                  if (confirm("Are you sure you want to delete this document?")) {
                    deleteMutation.mutate(doc.id);
                  }
                },
                variant: "destructive",
              },
            ]}
            emptyMessage="No documents found. Upload your first document to get started."
          />
        </CardContent>
      </Card>

      <Dialog open={!!selectedDocument && !showLinkDialog} onOpenChange={() => setSelectedDocument(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              {selectedDocument?.fileName}
            </DialogTitle>
            <DialogDescription>
              Document details and extracted information
            </DialogDescription>
          </DialogHeader>
          
          {selectedDocument && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground">Status</Label>
                  <div className="mt-1"><DocumentStatusBadge status={selectedDocument.status} /></div>
                </div>
                <div>
                  <Label className="text-muted-foreground">Document Type</Label>
                  <div className="mt-1 font-medium">
                    {DOCUMENT_TYPE_LABELS[selectedDocument.documentType || "unknown"] || "Unknown"}
                  </div>
                </div>
                <div>
                  <Label className="text-muted-foreground">AI Confidence</Label>
                  <div className="mt-1">
                    <ConfidenceBar score={selectedDocument.confidenceScore ? Number(selectedDocument.confidenceScore) : null} />
                  </div>
                </div>
                <div>
                  <Label className="text-muted-foreground">File Size</Label>
                  <div className="mt-1 font-medium">
                    {selectedDocument.fileSize ? `${(selectedDocument.fileSize / 1024).toFixed(1)} KB` : "-"}
                  </div>
                </div>
              </div>

              {selectedDocument.aiNotes && (
                <div>
                  <Label className="text-muted-foreground">AI Notes</Label>
                  <div className="mt-1 p-3 bg-muted rounded-md text-sm">
                    {selectedDocument.aiNotes}
                  </div>
                </div>
              )}

              {selectedDocument.extractedData && (
                <div className="space-y-3">
                  {(selectedDocument.extractedData as any).rawText && (
                    <div>
                      <Label className="text-muted-foreground flex items-center gap-2">
                        <ScanText className="h-4 w-4" />
                        Extracted Text (OCR)
                        {(selectedDocument.extractedData as any).ocrConfidence && (
                          <Badge variant="outline" className="ml-2">
                            {(selectedDocument.extractedData as any).ocrConfidence}% confidence
                          </Badge>
                        )}
                      </Label>
                      <div className="mt-1 p-3 bg-muted rounded-md text-sm overflow-auto max-h-48 whitespace-pre-wrap">
                        {(selectedDocument.extractedData as any).rawText}
                      </div>
                    </div>
                  )}
                  <div>
                    <Label className="text-muted-foreground">Structured Data</Label>
                    <div className="mt-1 p-3 bg-muted rounded-md text-sm font-mono overflow-auto max-h-64">
                      <pre>{JSON.stringify(
                        Object.fromEntries(
                          Object.entries(selectedDocument.extractedData as any).filter(
                            ([key]) => !["rawText", "ocrConfidence", "ocrLanguage"].includes(key)
                          )
                        ),
                        null,
                        2
                      )}</pre>
                    </div>
                  </div>
                </div>
              )}

              {selectedDocument.linkedEntityType && (
                <div>
                  <Label className="text-muted-foreground">Linked To</Label>
                  <div className="mt-1">
                    <Badge variant="secondary" className="gap-1">
                      <LinkIcon className="h-3 w-3" />
                      {selectedDocument.linkedEntityType.replace("_", " ")} #{selectedDocument.linkedEntityId}
                    </Badge>
                  </div>
                </div>
              )}

              {selectedDocument.isDuplicate && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-md">
                  <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="h-4 w-4" />
                    <span className="font-medium">Possible Duplicate</span>
                  </div>
                  <p className="text-sm text-amber-600 dark:text-amber-400 mt-1">
                    This document may be similar to document #{selectedDocument.duplicateOfId}
                  </p>
                </div>
              )}
            </div>
          )}

          <DialogFooter className="gap-2 flex-wrap">
            {selectedDocument?.status === "pending" && (
              <Button
                onClick={() => {
                  processMutation.mutate(selectedDocument.id);
                }}
                disabled={processMutation.isPending}
                data-testid="button-classify-ai"
              >
                {processMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 mr-2" />
                    Classify with AI
                  </>
                )}
              </Button>
            )}
            {selectedDocument && isImageDocument(selectedDocument) && (
              <>
                <Button
                  variant="outline"
                  onClick={() => ocrMutation.mutate(selectedDocument.id)}
                  disabled={ocrMutation.isPending}
                  data-testid="button-ocr"
                >
                  {ocrMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Extracting...
                    </>
                  ) : (
                    <>
                      <ScanText className="h-4 w-4 mr-2" />
                      OCR
                    </>
                  )}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => handwritingOcrMutation.mutate(selectedDocument.id)}
                  disabled={handwritingOcrMutation.isPending}
                  data-testid="button-ocr-handwriting"
                >
                  {handwritingOcrMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Reading...
                    </>
                  ) : (
                    <>
                      <PenTool className="h-4 w-4 mr-2" />
                      Handwriting
                    </>
                  )}
                </Button>
              </>
            )}
            {selectedDocument && isPdfDocument(selectedDocument) && (
              <Button
                variant="outline"
                onClick={() => pdfOcrMutation.mutate(selectedDocument.id)}
                disabled={pdfOcrMutation.isPending}
                data-testid="button-ocr-pdf"
              >
                {pdfOcrMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Extracting...
                  </>
                ) : (
                  <>
                    <FileType className="h-4 w-4 mr-2" />
                    PDF OCR
                  </>
                )}
              </Button>
            )}
            {selectedDocument && isSpreadsheetDocument(selectedDocument) && (
              <Button
                variant="outline"
                onClick={() => parseSpreadsheetMutation.mutate(selectedDocument.id)}
                disabled={parseSpreadsheetMutation.isPending}
                data-testid="button-parse-spreadsheet"
              >
                {parseSpreadsheetMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Parsing...
                  </>
                ) : (
                  <>
                    <FileSpreadsheet className="h-4 w-4 mr-2" />
                    Bulk Import
                  </>
                )}
              </Button>
            )}
            {(selectedDocument?.status === "classified" || selectedDocument?.status === "reviewed") && !selectedDocument?.linkedEntityType && (
              <Button variant="outline" onClick={() => setShowLinkDialog(true)}>
                <LinkIcon className="h-4 w-4 mr-2" />
                Link to Record
              </Button>
            )}
            <Button variant="outline" onClick={() => window.open(`/api/documents/${selectedDocument?.id}/download`, "_blank")}>
              <Download className="h-4 w-4 mr-2" />
              Download
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showLinkDialog} onOpenChange={setShowLinkDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Link Document to Record</DialogTitle>
            <DialogDescription>
              Connect this document as evidence to an existing record
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <Label>Record Type</Label>
              <Select value={linkEntityType} onValueChange={setLinkEntityType}>
                <SelectTrigger data-testid="select-entity-type">
                  <SelectValue placeholder="Select type..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="vendor_bill">Vendor Bill</SelectItem>
                  <SelectItem value="invoice">Invoice</SelectItem>
                  <SelectItem value="payment">Payment</SelectItem>
                  <SelectItem value="journal">Journal Entry</SelectItem>
                  <SelectItem value="close_task">Close Task</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Record ID</Label>
              <input
                type="number"
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                placeholder="Enter record ID..."
                value={linkEntityId}
                onChange={(e) => setLinkEntityId(e.target.value)}
                data-testid="input-entity-id"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowLinkDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (selectedDocument && linkEntityType && linkEntityId) {
                  linkMutation.mutate({
                    docId: selectedDocument.id,
                    entityType: linkEntityType,
                    entityId: parseInt(linkEntityId),
                  });
                }
              }}
              disabled={!linkEntityType || !linkEntityId || linkMutation.isPending}
            >
              {linkMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Linking...
                </>
              ) : (
                <>
                  <LinkIcon className="h-4 w-4 mr-2" />
                  Link Document
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showBulkImportDialog} onOpenChange={(open) => {
        setShowBulkImportDialog(open);
        if (!open) {
          setBulkImportParseResult(null);
          setBulkImportMapping({});
        }
      }}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Bulk Import from Spreadsheet</DialogTitle>
            <DialogDescription>
              Map columns to fields and import records
            </DialogDescription>
          </DialogHeader>
          
          {bulkImportParseResult && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Total Rows:</span>{" "}
                  <span className="font-medium">{bulkImportParseResult.totalRows}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Valid for Import:</span>{" "}
                  <span className="font-medium">{bulkImportParseResult.validRows}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Detected Columns:</span>{" "}
                  <span className="font-medium">{bulkImportParseResult.detectedColumns?.length || 0}</span>
                </div>
              </div>

              <div>
                <Label>Import As</Label>
                <Select value={bulkImportType} onValueChange={setBulkImportType}>
                  <SelectTrigger data-testid="select-import-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="vendor_bill">Vendor Bills</SelectItem>
                    <SelectItem value="invoice">Customer Invoices</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="mb-2 block">Column Mapping</Label>
                <div className="space-y-2 max-h-48 overflow-y-auto border rounded p-2">
                  {bulkImportParseResult.detectedColumns?.map((col: string) => (
                    <div key={col} className="flex items-center gap-2">
                      <span className="w-32 text-sm truncate font-mono">{col}</span>
                      <span className="text-muted-foreground">→</span>
                      <Select 
                        value={bulkImportMapping[col] || "skip"} 
                        onValueChange={(val) => setBulkImportMapping(prev => ({ ...prev, [col]: val }))}
                      >
                        <SelectTrigger className="flex-1" data-testid={`select-mapping-${col}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="skip">Skip</SelectItem>
                          <SelectItem value="vendorName">Vendor Name</SelectItem>
                          <SelectItem value="customerName">Customer Name</SelectItem>
                          <SelectItem value="invoiceNumber">Invoice Number</SelectItem>
                          <SelectItem value="amount">Amount</SelectItem>
                          <SelectItem value="date">Date</SelectItem>
                          <SelectItem value="dueDate">Due Date</SelectItem>
                          <SelectItem value="description">Description</SelectItem>
                          <SelectItem value="email">Email</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-muted p-3 rounded text-sm">
                <p className="font-medium mb-1">Preview (first 3 rows):</p>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr>
                        {bulkImportParseResult.detectedColumns?.slice(0, 5).map((col: string) => (
                          <th key={col} className="text-left p-1 border-b">{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {bulkImportParseResult.rows?.slice(0, 3).map((row: any) => (
                        <tr key={row.rowNumber}>
                          {bulkImportParseResult.detectedColumns?.slice(0, 5).map((col: string) => (
                            <td key={col} className="p-1 border-b truncate max-w-[100px]">
                              {String(row.data[col] || "")}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowBulkImportDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (selectedDocument && bulkImportParseResult) {
                  const mapping = Object.fromEntries(
                    Object.entries(bulkImportMapping).filter(([_, v]) => v !== "skip")
                  );
                  bulkImportMutation.mutate({
                    docId: selectedDocument.id,
                    columnMapping: mapping,
                    targetType: bulkImportType,
                  });
                }
              }}
              disabled={bulkImportMutation.isPending || Object.values(bulkImportMapping).filter(v => v !== "skip").length === 0}
              data-testid="button-confirm-import"
            >
              {bulkImportMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Importing...
                </>
              ) : (
                <>
                  <FileSpreadsheet className="h-4 w-4 mr-2" />
                  Import {bulkImportParseResult?.validRows || 0} Records
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
