import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, BookOpen, Download, Eye, Send, Check, RotateCcw, Trash2, AlertCircle } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable, Column, StatusBadge } from "@/components/data-table";
import { MetricCard } from "@/components/dashboard-cards";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { JournalHeader, JournalLine, ChartOfAccount } from "@shared/schema";

interface JournalLineInput {
  accountId: number;
  debit: string;
  credit: string;
  description: string;
}

export default function Journals() {
  const { toast } = useToast();
  const { hasPermission } = useAuth();
  const canCreateJournals = hasPermission("create_journals");
  const canApproveJournals = hasPermission("approve_journals");
  const canPost = hasPermission("posting");
  const [selectedJournal, setSelectedJournal] = useState<JournalHeader | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showViewDialog, setShowViewDialog] = useState(false);
  const [showReverseDialog, setShowReverseDialog] = useState(false);
  const [reverseReason, setReverseReason] = useState("");

  const [newJournalDate, setNewJournalDate] = useState(new Date().toISOString().split("T")[0]);
  const [newDescription, setNewDescription] = useState("");
  const [newReference, setNewReference] = useState("");
  const [journalLines, setJournalLines] = useState<JournalLineInput[]>([
    { accountId: 0, debit: "", credit: "", description: "" },
    { accountId: 0, debit: "", credit: "", description: "" },
  ]);

  const { data: journals = [], isLoading } = useQuery<JournalHeader[]>({
    queryKey: ["/api/journals"],
  });

  const { data: stats } = useQuery({
    queryKey: ["/api/journals/stats"],
  });

  const { data: accounts = [] } = useQuery<ChartOfAccount[]>({
    queryKey: ["/api/chart-of-accounts"],
  });

  const { data: selectedLines = [] } = useQuery<JournalLine[]>({
    queryKey: selectedJournal ? [`/api/journals/${selectedJournal.id}/lines`] : ["__disabled__"],
    enabled: !!selectedJournal && showViewDialog,
  });

  const createMutation = useMutation({
    mutationFn: (data: { journalDate: string; description: string; reference?: string; lines: JournalLineInput[] }) =>
      apiRequest("POST", "/api/journals", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/journals"] });
      toast({ title: "Journal created", description: "Journal entry created as draft" });
      resetCreateForm();
      setShowCreateDialog(false);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const submitMutation = useMutation({
    mutationFn: (id: number) => apiRequest("POST", `/api/journals/${id}/submit`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/journals"] });
      toast({ title: "Submitted", description: "Journal submitted for review" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const approveMutation = useMutation({
    mutationFn: (id: number) => apiRequest("POST", `/api/journals/${id}/approve`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/journals"] });
      toast({ title: "Approved", description: "Journal approved and ready to post" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const postMutation = useMutation({
    mutationFn: (id: number) => apiRequest("POST", `/api/journals/${id}/post`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/journals"] });
      toast({ title: "Posted", description: "Journal posted to ledger" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const reverseMutation = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      apiRequest("POST", `/api/journals/${id}/reverse`, { reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/journals"] });
      toast({ title: "Reversed", description: "Reversal journal created" });
      setShowReverseDialog(false);
      setReverseReason("");
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/journals/${id}`, undefined),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/journals"] });
      toast({ title: "Deleted", description: "Draft journal deleted" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const resetCreateForm = () => {
    setNewJournalDate(new Date().toISOString().split("T")[0]);
    setNewDescription("");
    setNewReference("");
    setJournalLines([
      { accountId: 0, debit: "", credit: "", description: "" },
      { accountId: 0, debit: "", credit: "", description: "" },
    ]);
  };

  const addLine = () => {
    setJournalLines([...journalLines, { accountId: 0, debit: "", credit: "", description: "" }]);
  };

  const updateLine = (index: number, field: keyof JournalLineInput, value: string | number) => {
    const updated = [...journalLines];
    updated[index] = { ...updated[index], [field]: value };
    setJournalLines(updated);
  };

  const removeLine = (index: number) => {
    if (journalLines.length > 2) {
      setJournalLines(journalLines.filter((_, i) => i !== index));
    }
  };

  const totalDebit = journalLines.reduce((sum, line) => sum + (parseFloat(line.debit) || 0), 0);
  const totalCredit = journalLines.reduce((sum, line) => sum + (parseFloat(line.credit) || 0), 0);
  const isBalanced = Math.abs(totalDebit - totalCredit) < 0.01;

  const handleCreate = () => {
    if (!isBalanced) {
      toast({ title: "Unbalanced", description: "Debits and credits must be equal", variant: "destructive" });
      return;
    }
    const validLines = journalLines.filter(l => l.accountId && (parseFloat(l.debit) || parseFloat(l.credit)));
    if (validLines.length < 2) {
      toast({ title: "Invalid", description: "At least 2 valid lines required", variant: "destructive" });
      return;
    }
    createMutation.mutate({
      journalDate: newJournalDate,
      description: newDescription,
      reference: newReference || undefined,
      lines: validLines.map(l => ({
        ...l,
        debit: l.debit || "0",
        credit: l.credit || "0",
      })),
    });
  };

  const getWorkflowActions = (journal: JournalHeader) => {
    const actions: Array<{ label: string; onClick: () => void; variant?: "destructive" }> = [
      { label: "View Details", onClick: () => { setSelectedJournal(journal); setShowViewDialog(true); } },
    ];

    switch (journal.status) {
      case "draft":
        actions.push({ label: "Submit for Review", onClick: () => submitMutation.mutate(journal.id) });
        actions.push({ label: "Delete", onClick: () => deleteMutation.mutate(journal.id), variant: "destructive" });
        break;
      case "pending_review":
        actions.push({ label: "Approve", onClick: () => approveMutation.mutate(journal.id) });
        break;
      case "approved":
        actions.push({ label: "Post to Ledger", onClick: () => postMutation.mutate(journal.id) });
        break;
      case "posted":
        if (!journal.reversedById) {
          actions.push({ label: "Reverse", onClick: () => { setSelectedJournal(journal); setShowReverseDialog(true); }, variant: "destructive" });
        }
        break;
    }

    return actions;
  };

  const journalStats = stats || { totalDraft: 0, pendingReview: 0, postedThisMonth: 0, reversals: 0 };

  const draftJournals = journals.filter((j) => j.status === "draft");
  const pendingJournals = journals.filter((j) => j.status === "pending_review");
  const approvedJournals = journals.filter((j) => j.status === "approved");
  const postedJournals = journals.filter((j) => j.status === "posted");
  const reversedJournals = journals.filter((j) => j.status === "reversed");

  const columns: Column<JournalHeader>[] = [
    { key: "journalNumber", header: "Journal #", sortable: true },
    {
      key: "journalDate",
      header: "Date",
      sortable: true,
      render: (journal) => new Date(journal.journalDate).toLocaleDateString(),
    },
    { key: "description", header: "Description" },
    { 
      key: "sourceType", 
      header: "Source",
      render: (journal) => (
        <Badge variant="outline" className="capitalize">
          {journal.sourceType || "manual"}
        </Badge>
      ),
    },
    {
      key: "totalDebit",
      header: "Debit",
      render: (journal) => `$${parseFloat(journal.totalDebit || "0").toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
    },
    {
      key: "totalCredit",
      header: "Credit",
      render: (journal) => `$${parseFloat(journal.totalCredit || "0").toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
    },
    {
      key: "status",
      header: "Status",
      render: (journal) => <StatusBadge status={journal.status} />,
    },
  ];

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
    <div className="p-6 space-y-6" data-testid="page-journals">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold">Journal Entries</h1>
          <p className="text-muted-foreground">Manage general ledger journal entries with workflow approval</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" data-testid="button-export-journals">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
          {canCreateJournals && (
            <Button onClick={() => setShowCreateDialog(true)} data-testid="button-new-journal">
              <Plus className="h-4 w-4 mr-2" />
              New Journal
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <MetricCard
          title="Draft"
          value={draftJournals.length.toString()}
          icon={<BookOpen className="h-4 w-4" />}
        />
        <MetricCard
          title="Pending Review"
          value={pendingJournals.length.toString()}
          icon={<Send className="h-4 w-4" />}
        />
        <MetricCard
          title="Approved"
          value={approvedJournals.length.toString()}
          icon={<Check className="h-4 w-4" />}
        />
        <MetricCard
          title="Posted"
          value={postedJournals.length.toString()}
          icon={<BookOpen className="h-4 w-4" />}
        />
        <MetricCard
          title="Reversed"
          value={reversedJournals.length.toString()}
          icon={<RotateCcw className="h-4 w-4" />}
        />
      </div>

      <Tabs defaultValue="all">
        <TabsList className="flex-wrap">
          <TabsTrigger value="all">All ({journals.length})</TabsTrigger>
          <TabsTrigger value="draft">Draft ({draftJournals.length})</TabsTrigger>
          <TabsTrigger value="pending">Pending ({pendingJournals.length})</TabsTrigger>
          <TabsTrigger value="approved">Approved ({approvedJournals.length})</TabsTrigger>
          <TabsTrigger value="posted">Posted ({postedJournals.length})</TabsTrigger>
          <TabsTrigger value="reversed">Reversed ({reversedJournals.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="all" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable
                data={journals}
                columns={columns}
                searchKey="journalNumber"
                searchPlaceholder="Search journals..."
                actions={getWorkflowActions}
                emptyMessage="No journal entries found."
              />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="draft" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable data={draftJournals} columns={columns} actions={getWorkflowActions} emptyMessage="No draft journals" />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="pending" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable data={pendingJournals} columns={columns} actions={getWorkflowActions} emptyMessage="No pending journals" />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="approved" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable data={approvedJournals} columns={columns} actions={getWorkflowActions} emptyMessage="No approved journals" />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="posted" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable data={postedJournals} columns={columns} actions={getWorkflowActions} emptyMessage="No posted journals" />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="reversed" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable data={reversedJournals} columns={columns} actions={getWorkflowActions} emptyMessage="No reversed journals" />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Journal Entry</DialogTitle>
            <DialogDescription>Create a balanced journal entry with debits and credits</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="journalDate">Date</Label>
                <Input
                  id="journalDate"
                  type="date"
                  value={newJournalDate}
                  onChange={(e) => setNewJournalDate(e.target.value)}
                  data-testid="input-journal-date"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="reference">Reference</Label>
                <Input
                  id="reference"
                  value={newReference}
                  onChange={(e) => setNewReference(e.target.value)}
                  placeholder="Optional reference"
                  data-testid="input-journal-reference"
                />
              </div>
              <div className="space-y-2 col-span-1">
                <Label>Balance</Label>
                <div className={`p-2 rounded border text-center font-mono ${isBalanced ? "bg-green-50 dark:bg-green-950 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800" : "bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800"}`}>
                  {isBalanced ? "Balanced" : `Diff: $${Math.abs(totalDebit - totalCredit).toFixed(2)}`}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Journal entry description"
                data-testid="input-journal-description"
              />
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <Label>Journal Lines</Label>
                <Button type="button" variant="outline" size="sm" onClick={addLine}>
                  <Plus className="h-4 w-4 mr-1" /> Add Line
                </Button>
              </div>

              <div className="border rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted">
                    <tr>
                      <th className="p-2 text-left">Account</th>
                      <th className="p-2 text-left">Description</th>
                      <th className="p-2 text-right w-32">Debit</th>
                      <th className="p-2 text-right w-32">Credit</th>
                      <th className="p-2 w-10"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {journalLines.map((line, index) => (
                      <tr key={index} className="border-t">
                        <td className="p-2">
                          <Select
                            value={line.accountId.toString()}
                            onValueChange={(v) => updateLine(index, "accountId", parseInt(v))}
                          >
                            <SelectTrigger data-testid={`select-line-account-${index}`}>
                              <SelectValue placeholder="Select account" />
                            </SelectTrigger>
                            <SelectContent>
                              {accounts.filter(a => a.isActive).map((account) => (
                                <SelectItem key={account.id} value={account.id.toString()}>
                                  {account.code} - {account.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="p-2">
                          <Input
                            value={line.description}
                            onChange={(e) => updateLine(index, "description", e.target.value)}
                            placeholder="Line memo"
                            data-testid={`input-line-description-${index}`}
                          />
                        </td>
                        <td className="p-2">
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            value={line.debit}
                            onChange={(e) => updateLine(index, "debit", e.target.value)}
                            className="text-right font-mono"
                            data-testid={`input-line-debit-${index}`}
                          />
                        </td>
                        <td className="p-2">
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            value={line.credit}
                            onChange={(e) => updateLine(index, "credit", e.target.value)}
                            className="text-right font-mono"
                            data-testid={`input-line-credit-${index}`}
                          />
                        </td>
                        <td className="p-2">
                          {journalLines.length > 2 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => removeLine(index)}
                              data-testid={`button-remove-line-${index}`}
                            >
                              <Trash2 className="h-4 w-4 text-muted-foreground" />
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                    <tr className="border-t bg-muted font-semibold">
                      <td className="p-2" colSpan={2}>Totals</td>
                      <td className="p-2 text-right font-mono">${totalDebit.toFixed(2)}</td>
                      <td className="p-2 text-right font-mono">${totalCredit.toFixed(2)}</td>
                      <td></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreate}
              disabled={!isBalanced || createMutation.isPending}
              data-testid="button-save-journal"
            >
              {createMutation.isPending ? "Creating..." : "Create Journal"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showViewDialog} onOpenChange={setShowViewDialog}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Journal Details - {selectedJournal?.journalNumber}</DialogTitle>
          </DialogHeader>

          {selectedJournal && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground">Date</Label>
                  <p className="font-medium">{new Date(selectedJournal.journalDate).toLocaleDateString()}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Status</Label>
                  <p><StatusBadge status={selectedJournal.status} /></p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Description</Label>
                  <p className="font-medium">{selectedJournal.description || "-"}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Source</Label>
                  <p className="font-medium capitalize">{selectedJournal.sourceType || "Manual"}</p>
                </div>
              </div>

              <div className="border rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted">
                    <tr>
                      <th className="p-2 text-left">Account</th>
                      <th className="p-2 text-left">Description</th>
                      <th className="p-2 text-right">Debit</th>
                      <th className="p-2 text-right">Credit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedLines.map((line) => {
                      const account = accounts.find(a => a.id === line.accountId);
                      return (
                        <tr key={line.id} className="border-t">
                          <td className="p-2">{account ? `${account.code} - ${account.name}` : `Account #${line.accountId}`}</td>
                          <td className="p-2 text-muted-foreground">{line.description || "-"}</td>
                          <td className="p-2 text-right font-mono">{parseFloat(line.debit || "0") > 0 ? `$${parseFloat(line.debit!).toFixed(2)}` : "-"}</td>
                          <td className="p-2 text-right font-mono">{parseFloat(line.credit || "0") > 0 ? `$${parseFloat(line.credit!).toFixed(2)}` : "-"}</td>
                        </tr>
                      );
                    })}
                    <tr className="border-t bg-muted font-semibold">
                      <td className="p-2" colSpan={2}>Total</td>
                      <td className="p-2 text-right font-mono">${parseFloat(selectedJournal.totalDebit || "0").toFixed(2)}</td>
                      <td className="p-2 text-right font-mono">${parseFloat(selectedJournal.totalCredit || "0").toFixed(2)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={showReverseDialog} onOpenChange={setShowReverseDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-destructive" />
              Reverse Journal Entry
            </DialogTitle>
            <DialogDescription>
              This will create a new journal entry with reversed debits and credits.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="reverseReason">Reason for Reversal</Label>
              <Textarea
                id="reverseReason"
                value={reverseReason}
                onChange={(e) => setReverseReason(e.target.value)}
                placeholder="Enter reason for reversing this journal"
                data-testid="input-reverse-reason"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowReverseDialog(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => selectedJournal && reverseMutation.mutate({ id: selectedJournal.id, reason: reverseReason })}
              disabled={reverseMutation.isPending}
              data-testid="button-confirm-reverse"
            >
              {reverseMutation.isPending ? "Reversing..." : "Reverse Journal"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
