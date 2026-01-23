import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { format } from "date-fns";
import {
  FileText,
  Plus,
  Download,
  Eye,
  RefreshCw,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  BarChart3,
  DollarSign,
  Users,
  Send,
  History,
  FileSpreadsheet,
} from "lucide-react";
import type { FinancialStatement, StatementVersion, FiscalPeriod, StatementData } from "@shared/schema";
import { StatementDrilldownDialog } from "@/components/statement-drilldown-dialog";

const STATEMENT_TYPES = [
  { value: "trial_balance", label: "Trial Balance", icon: BarChart3 },
  { value: "profit_loss", label: "Profit & Loss", icon: TrendingUp },
  { value: "balance_sheet", label: "Balance Sheet", icon: DollarSign },
  { value: "cash_flow", label: "Cash Flow Statement", icon: TrendingDown },
];

const STATUS_COLORS: Record<string, string> = {
  draft: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  pending_review: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  approved: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  published: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
};

export default function FinancialStatementsPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("statements");
  const [selectedStatement, setSelectedStatement] = useState<FinancialStatement | null>(null);
  const [selectedVersion, setSelectedVersion] = useState<StatementVersion | null>(null);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [previewType, setPreviewType] = useState<string>("profit_loss");
  const [drilldownAccount, setDrilldownAccount] = useState<{ id: number; name: string; code?: string } | null>(null);

  const { data: statements = [], isLoading: statementsLoading } = useQuery<FinancialStatement[]>({
    queryKey: ["/api/financial-statements"],
  });

  const { data: periods = [] } = useQuery<FiscalPeriod[]>({
    queryKey: ["/api/fiscal-periods"],
  });

  const { data: versions = [] } = useQuery<StatementVersion[]>({
    queryKey: ["/api/financial-statements", selectedStatement?.id, "versions"],
    enabled: !!selectedStatement,
  });

  const { data: previewData, isLoading: previewLoading } = useQuery<StatementData>({
    queryKey: ["/api/statements/preview", previewType],
    enabled: activeTab === "preview",
  });

  const createMutation = useMutation({
    mutationFn: async (data: { name: string; type: string; periodId?: number; description?: string }) => {
      return apiRequest("POST", "/api/financial-statements", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/financial-statements"] });
      setCreateDialogOpen(false);
      toast({ title: "Statement created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create statement", variant: "destructive" });
    },
  });

  const generateMutation = useMutation({
    mutationFn: async (statementId: number) => {
      return apiRequest("POST", `/api/financial-statements/${statementId}/generate`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/financial-statements"] });
      toast({ title: "Statement generated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to generate statement", variant: "destructive" });
    },
  });

  const updateVersionMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      return apiRequest("PATCH", `/api/statement-versions/${id}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/financial-statements"] });
      toast({ title: "Version updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update version", variant: "destructive" });
    },
  });

  const handleCreateStatement = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    createMutation.mutate({
      name: formData.get("name") as string,
      type: formData.get("type") as string,
      periodId: formData.get("periodId") ? parseInt(formData.get("periodId") as string) : undefined,
      description: formData.get("description") as string || undefined,
    });
  };

  const formatCurrency = (value: string) => {
    const num = parseFloat(value);
    if (isNaN(num)) return "$0.00";
    return `$${Math.abs(num).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const getTypeLabel = (type: string) => {
    const found = STATEMENT_TYPES.find(t => t.value === type);
    return found?.label || type;
  };

  const getTypeIcon = (type: string) => {
    const found = STATEMENT_TYPES.find(t => t.value === type);
    const Icon = found?.icon || FileText;
    return <Icon className="h-4 w-4" />;
  };

  if (statementsLoading) {
    return (
      <div className="p-6 flex items-center justify-center">
        <RefreshCw className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6" data-testid="page-financial-statements">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold">Financial Statements</h1>
          <p className="text-muted-foreground">Generate, version, and publish financial reports</p>
        </div>
        <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-new-statement">
              <Plus className="h-4 w-4 mr-2" />
              New Statement
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Financial Statement</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreateStatement} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Statement Name</Label>
                <Input id="name" name="name" placeholder="Q4 2025 Financial Report" required data-testid="input-statement-name" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="type">Statement Type</Label>
                <Select name="type" required>
                  <SelectTrigger data-testid="select-statement-type">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    {STATEMENT_TYPES.map(type => (
                      <SelectItem key={type.value} value={type.value}>
                        <div className="flex items-center gap-2">
                          <type.icon className="h-4 w-4" />
                          {type.label}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="periodId">Fiscal Period (Optional)</Label>
                <Select name="periodId" defaultValue="all">
                  <SelectTrigger data-testid="select-period">
                    <SelectValue placeholder="All periods" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Periods</SelectItem>
                    {periods.map(period => (
                      <SelectItem key={period.id} value={period.id.toString()}>
                        {period.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea id="description" name="description" placeholder="Optional description..." data-testid="input-description" />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setCreateDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending} data-testid="button-create-statement">
                  {createMutation.isPending ? "Creating..." : "Create Statement"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="statements" data-testid="tab-statements">Statements</TabsTrigger>
          <TabsTrigger value="preview" data-testid="tab-preview">Live Preview</TabsTrigger>
        </TabsList>

        <TabsContent value="statements" className="space-y-4">
          {statements.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <FileText className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">No statements yet</h3>
                <p className="text-muted-foreground text-center mb-4">
                  Create your first financial statement to get started
                </p>
                <Button onClick={() => setCreateDialogOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Statement
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {statements.map(statement => (
                <Card key={statement.id} className="hover-elevate cursor-pointer" onClick={() => setSelectedStatement(statement)}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-muted">
                          {getTypeIcon(statement.type)}
                        </div>
                        <div>
                          <h3 className="font-medium">{statement.name}</h3>
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <span>{getTypeLabel(statement.type)}</span>
                            {statement.description && (
                              <>
                                <span>•</span>
                                <span>{statement.description}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e) => {
                            e.stopPropagation();
                            generateMutation.mutate(statement.id);
                          }}
                          disabled={generateMutation.isPending}
                          data-testid={`button-generate-${statement.id}`}
                        >
                          <RefreshCw className={`h-4 w-4 mr-1 ${generateMutation.isPending ? "animate-spin" : ""}`} />
                          Generate
                        </Button>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {selectedStatement && (
            <Dialog open={!!selectedStatement} onOpenChange={() => setSelectedStatement(null)}>
              <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    {getTypeIcon(selectedStatement.type)}
                    {selectedStatement.name}
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="text-sm text-muted-foreground">
                      {getTypeLabel(selectedStatement.type)} • Created {format(new Date(selectedStatement.createdAt), "MMM d, yyyy")}
                    </div>
                    <Button
                      size="sm"
                      onClick={() => generateMutation.mutate(selectedStatement.id)}
                      disabled={generateMutation.isPending}
                    >
                      <RefreshCw className={`h-4 w-4 mr-1 ${generateMutation.isPending ? "animate-spin" : ""}`} />
                      Generate New Version
                    </Button>
                  </div>

                  <div className="border rounded-lg">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Version</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Created</TableHead>
                          <TableHead>Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {versions.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                              No versions yet. Click "Generate New Version" to create one.
                            </TableCell>
                          </TableRow>
                        ) : (
                          versions.map(version => (
                            <TableRow key={version.id}>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  <History className="h-4 w-4 text-muted-foreground" />
                                  v{version.versionNumber}
                                </div>
                              </TableCell>
                              <TableCell>
                                <Badge className={STATUS_COLORS[version.status] || ""}>
                                  {version.status.replace("_", " ")}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                {format(new Date(version.createdAt), "MMM d, yyyy h:mm a")}
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-1">
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    onClick={() => setSelectedVersion(version)}
                                    data-testid={`button-view-version-${version.id}`}
                                  >
                                    <Eye className="h-4 w-4" />
                                  </Button>
                                  {version.status === "draft" && (
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      onClick={() => updateVersionMutation.mutate({ id: version.id, status: "pending_review" })}
                                      title="Submit for Review"
                                    >
                                      <Send className="h-4 w-4" />
                                    </Button>
                                  )}
                                  {version.status === "pending_review" && (
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      onClick={() => updateVersionMutation.mutate({ id: version.id, status: "approved" })}
                                      title="Approve"
                                    >
                                      <TrendingUp className="h-4 w-4 text-green-600" />
                                    </Button>
                                  )}
                                  {version.status === "approved" && (
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      onClick={() => updateVersionMutation.mutate({ id: version.id, status: "published" })}
                                      title="Publish"
                                    >
                                      <Users className="h-4 w-4 text-purple-600" />
                                    </Button>
                                  )}
                                </div>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          )}

          {selectedVersion && selectedVersion.data && (
            <Dialog open={!!selectedVersion} onOpenChange={() => setSelectedVersion(null)}>
              <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Statement Version v{selectedVersion.versionNumber}</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Badge className={STATUS_COLORS[selectedVersion.status] || ""}>
                      {selectedVersion.status.replace("_", " ")}
                    </Badge>
                    <div className="flex items-center gap-2">
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => window.open(`/api/statement-versions/${selectedVersion.id}/export/pdf`, "_blank")}
                        data-testid="button-export-pdf"
                      >
                        <Download className="h-4 w-4 mr-1" />
                        Export PDF
                      </Button>
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => window.location.href = `/api/statement-versions/${selectedVersion.id}/export/excel`}
                        data-testid="button-export-excel"
                      >
                        <FileSpreadsheet className="h-4 w-4 mr-1" />
                        Export Excel
                      </Button>
                    </div>
                  </div>

                  <div className="border rounded-lg">
                    <Table>
                      <TableBody>
                        {(selectedVersion.data as StatementData).lines.map((line, index) => (
                          <TableRow 
                            key={index} 
                            className={`
                              ${line.lineType === "spacer" ? "h-4" : ""}
                              ${line.lineType === "account" && line.accountId ? "cursor-pointer hover-elevate" : ""}
                            `}
                            onClick={() => {
                              if (line.lineType === "account" && line.accountId) {
                                setDrilldownAccount({
                                  id: line.accountId,
                                  name: line.label,
                                  code: line.accountCode,
                                });
                              }
                            }}
                          >
                            <TableCell
                              className={`
                                ${line.isBold ? "font-semibold" : ""}
                                ${line.lineType === "header" ? "bg-muted font-semibold" : ""}
                                ${line.lineType === "total" ? "border-t-2 font-bold" : ""}
                                ${line.lineType === "subtotal" ? "font-medium" : ""}
                              `}
                              style={{ paddingLeft: `${(line.indentLevel || 0) * 20 + 16}px` }}
                            >
                              {line.lineType !== "spacer" && (
                                <div className="flex items-center gap-2">
                                  {line.accountCode && (
                                    <span className="text-xs text-muted-foreground font-mono">{line.accountCode}</span>
                                  )}
                                  <span className={line.lineType === "account" && line.accountId ? "underline-offset-2 hover:underline" : ""}>
                                    {line.label}
                                  </span>
                                  {line.lineType === "account" && line.accountId && (
                                    <ChevronRight className="h-3 w-3 text-muted-foreground" />
                                  )}
                                </div>
                              )}
                            </TableCell>
                            <TableCell className={`text-right ${line.isBold ? "font-semibold" : ""}`}>
                              {line.lineType !== "spacer" && line.lineType !== "header" && (
                                <span className={parseFloat(line.amount) < 0 ? "text-red-600" : ""}>
                                  {line.isNegated ? `(${formatCurrency(line.amount)})` : formatCurrency(line.amount)}
                                </span>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  {(selectedVersion.data as StatementData).totals && (
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-sm">Summary</CardTitle>
                      </CardHeader>
                      <CardContent className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        {Object.entries((selectedVersion.data as StatementData).totals).map(([key, value]) => (
                          <div key={key}>
                            <div className="text-xs text-muted-foreground capitalize">
                              {key.replace(/([A-Z])/g, " $1").trim()}
                            </div>
                            <div className="text-lg font-semibold font-mono">
                              {formatCurrency(value || "0")}
                            </div>
                          </div>
                        ))}
                      </CardContent>
                    </Card>
                  )}
                </div>
              </DialogContent>
            </Dialog>
          )}
        </TabsContent>

        <TabsContent value="preview" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <CardTitle>Live Statement Preview</CardTitle>
                <Select value={previewType} onValueChange={setPreviewType}>
                  <SelectTrigger className="w-[200px]" data-testid="select-preview-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATEMENT_TYPES.filter(t => t.value !== "trial_balance").map(type => (
                      <SelectItem key={type.value} value={type.value}>
                        <div className="flex items-center gap-2">
                          <type.icon className="h-4 w-4" />
                          {type.label}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              {previewLoading ? (
                <div className="flex items-center justify-center py-12">
                  <RefreshCw className="h-6 w-6 animate-spin" />
                </div>
              ) : previewData ? (
                <div className="space-y-4">
                  <div className="border rounded-lg overflow-hidden">
                    <Table>
                      <TableBody>
                        {previewData.lines.map((line, index) => (
                          <TableRow key={index} className={line.lineType === "spacer" ? "h-4" : ""}>
                            <TableCell
                              className={`
                                ${line.isBold ? "font-semibold" : ""}
                                ${line.lineType === "header" ? "bg-muted font-semibold" : ""}
                                ${line.lineType === "total" ? "border-t-2 font-bold" : ""}
                                ${line.lineType === "subtotal" ? "font-medium" : ""}
                              `}
                              style={{ paddingLeft: `${(line.indentLevel || 0) * 20 + 16}px` }}
                            >
                              {line.lineType !== "spacer" && (
                                <div className="flex items-center gap-2">
                                  {line.accountCode && (
                                    <span className="text-xs text-muted-foreground font-mono">{line.accountCode}</span>
                                  )}
                                  {line.label}
                                </div>
                              )}
                            </TableCell>
                            <TableCell className={`text-right ${line.isBold ? "font-semibold" : ""}`}>
                              {line.lineType !== "spacer" && line.lineType !== "header" && (
                                <span className={parseFloat(line.amount) < 0 ? "text-red-600" : ""}>
                                  {line.isNegated ? `(${formatCurrency(line.amount)})` : formatCurrency(line.amount)}
                                </span>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  <div className="text-xs text-muted-foreground text-right">
                    Generated: {format(new Date(previewData.generatedAt), "MMM d, yyyy h:mm:ss a")}
                  </div>
                </div>
              ) : (
                <div className="text-center text-muted-foreground py-12">
                  No data available for preview
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {drilldownAccount && (
        <StatementDrilldownDialog
          open={true}
          onOpenChange={(open) => !open && setDrilldownAccount(null)}
          accountId={drilldownAccount.id}
          accountName={drilldownAccount.name}
          accountCode={drilldownAccount.code}
        />
      )}
    </div>
  );
}
