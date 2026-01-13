import { useQuery } from "@tanstack/react-query";
import { Upload, FileText, Eye, Download, CheckCircle, Clock, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { DataTable, Column, StatusBadge } from "@/components/data-table";
import type { Document } from "@shared/schema";

const columns: Column<Document>[] = [
  { key: "fileName", header: "File Name", sortable: true },
  {
    key: "documentType",
    header: "Type",
    render: (doc) => (
      <Badge variant="outline" className="capitalize">
        {doc.documentType?.replace("_", " ") || "Unknown"}
      </Badge>
    ),
  },
  { key: "fileType", header: "Format" },
  {
    key: "fileSize",
    header: "Size",
    render: (doc) => doc.fileSize ? `${(doc.fileSize / 1024).toFixed(1)} KB` : "-",
  },
  {
    key: "status",
    header: "Status",
    render: (doc) => <StatusBadge status={doc.status} />,
  },
  {
    key: "confidenceScore",
    header: "AI Confidence",
    render: (doc) => doc.confidenceScore ? (
      <div className="flex items-center gap-2">
        <div className="w-16 h-2 bg-muted rounded-full overflow-hidden">
          <div 
            className="h-full bg-primary" 
            style={{ width: `${Number(doc.confidenceScore)}%` }} 
          />
        </div>
        <span className="text-xs text-muted-foreground">{Number(doc.confidenceScore).toFixed(0)}%</span>
      </div>
    ) : "-",
  },
  {
    key: "createdAt",
    header: "Uploaded",
    sortable: true,
    render: (doc) => new Date(doc.createdAt).toLocaleDateString(),
  },
];

export default function Documents() {
  const { data: documents = [], isLoading } = useQuery<Document[]>({
    queryKey: ["/api/documents"],
  });

  const { data: stats } = useQuery<{ total: number; pending: number; classified: number; reviewed: number }>({
    queryKey: ["/api/documents/stats"],
  });

  const docStats = stats || {
    total: documents.length,
    pending: documents.filter((d) => d.status === "pending").length,
    classified: documents.filter((d) => d.status === "classified").length,
    reviewed: documents.filter((d) => d.status === "reviewed").length,
  };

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
    <div className="p-6 space-y-6" data-testid="page-documents">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Document Inbox</h1>
          <p className="text-muted-foreground">Upload and manage source documents</p>
        </div>
        <Button data-testid="button-upload-document">
          <Upload className="h-4 w-4 mr-2" />
          Upload Document
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="hover-elevate">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Documents</CardTitle>
            <FileText className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{docStats.total}</div>
          </CardContent>
        </Card>
        <Card className="hover-elevate">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Pending Review</CardTitle>
            <Clock className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">{docStats.pending}</div>
          </CardContent>
        </Card>
        <Card className="hover-elevate">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">AI Classified</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{docStats.classified}</div>
          </CardContent>
        </Card>
        <Card className="hover-elevate">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Reviewed</CardTitle>
            <CheckCircle className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{docStats.reviewed}</div>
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
              { label: "View", onClick: () => {} },
              { label: "Classify", onClick: () => {} },
              { label: "Link to Record", onClick: () => {} },
              { label: "Delete", onClick: () => {}, variant: "destructive" },
            ]}
            emptyMessage="No documents found. Upload your first document to get started."
          />
        </CardContent>
      </Card>
    </div>
  );
}
