import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RefreshCw, FileText, ChevronRight, ArrowLeft } from "lucide-react";
import { format } from "date-fns";
import type { JournalHeader, JournalLine, Document } from "@shared/schema";

interface DrilldownEntry {
  journal: JournalHeader;
  lines: JournalLine[];
}

interface StatementDrilldownDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accountId: number;
  accountName: string;
  accountCode?: string;
}

export function StatementDrilldownDialog({
  open,
  onOpenChange,
  accountId,
  accountName,
  accountCode,
}: StatementDrilldownDialogProps) {
  const [selectedJournal, setSelectedJournal] = useState<JournalHeader | null>(null);

  const { data: journals = [], isLoading } = useQuery<DrilldownEntry[]>({
    queryKey: ["/api/accounts", accountId, "journals"],
    enabled: open,
  });

  const { data: journalLines = [] } = useQuery<JournalLine[]>({
    queryKey: ["/api/journals", selectedJournal?.id, "lines"],
    enabled: !!selectedJournal,
  });

  const { data: documents = [] } = useQuery<Document[]>({
    queryKey: ["/api/documents"],
    enabled: open,
  });

  const formatCurrency = (value: string) => {
    const num = parseFloat(value || "0");
    if (num === 0) return "-";
    return `$${num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const getDocumentName = (docId?: number) => {
    if (!docId) return null;
    const doc = documents.find(d => d.id === docId);
    return doc?.fileName || `Document #${docId}`;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {selectedJournal ? (
              <>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => setSelectedJournal(null)}
                >
                  <ArrowLeft className="h-4 w-4" />
                </Button>
                Journal: {selectedJournal.journalNumber}
              </>
            ) : (
              <>
                Drilldown: {accountCode && <span className="font-mono text-muted-foreground">{accountCode}</span>} {accountName}
              </>
            )}
          </DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <RefreshCw className="h-6 w-6 animate-spin" />
          </div>
        ) : selectedJournal ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Journal Date:</span>{" "}
                {format(new Date(selectedJournal.journalDate), "MMM d, yyyy")}
              </div>
              <div>
                <span className="text-muted-foreground">Status:</span>{" "}
                <Badge variant="outline">{selectedJournal.status}</Badge>
              </div>
              <div className="col-span-2">
                <span className="text-muted-foreground">Description:</span>{" "}
                {selectedJournal.description || "-"}
              </div>
              {selectedJournal.sourceType && (
                <div className="col-span-2">
                  <span className="text-muted-foreground">Source:</span>{" "}
                  {selectedJournal.sourceType} #{selectedJournal.sourceId}
                </div>
              )}
            </div>

            <div className="border rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Account</TableHead>
                    <TableHead className="text-right">Debit</TableHead>
                    <TableHead className="text-right">Credit</TableHead>
                    <TableHead>Description</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {journalLines.map((line) => (
                    <TableRow key={line.id} className={line.accountId === accountId ? "bg-muted/50" : ""}>
                      <TableCell className="font-mono text-sm">
                        Account #{line.accountId}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {formatCurrency(line.debit || "0")}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {formatCurrency(line.credit || "0")}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {line.description || "-"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        ) : journals.length === 0 ? (
          <div className="text-center text-muted-foreground py-12">
            No journal entries found for this account
          </div>
        ) : (
          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Journal #</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Debit</TableHead>
                  <TableHead className="text-right">Credit</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {journals.map((entry) => {
                  const accountLines = entry.lines.filter(l => l.accountId === accountId);
                  const totalDebit = accountLines.reduce((sum, l) => sum + parseFloat(l.debit || "0"), 0);
                  const totalCredit = accountLines.reduce((sum, l) => sum + parseFloat(l.credit || "0"), 0);
                  
                  return (
                    <TableRow
                      key={entry.journal.id}
                      className="cursor-pointer hover-elevate"
                      onClick={() => setSelectedJournal(entry.journal)}
                    >
                      <TableCell className="font-mono">{entry.journal.journalNumber}</TableCell>
                      <TableCell>{format(new Date(entry.journal.journalDate), "MMM d, yyyy")}</TableCell>
                      <TableCell className="max-w-[200px] truncate">
                        {entry.journal.description || "-"}
                      </TableCell>
                      <TableCell className="text-right font-mono">{formatCurrency(totalDebit.toFixed(2))}</TableCell>
                      <TableCell className="text-right font-mono">{formatCurrency(totalCredit.toFixed(2))}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{entry.journal.status}</Badge>
                      </TableCell>
                      <TableCell>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
