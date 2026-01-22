import { useState, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Loader2, Upload, FileText, AlertCircle, ClipboardPaste } from "lucide-react";

interface ParsedTransaction {
  date: string;
  description: string;
  reference: string;
  amount: string;
  type: "credit" | "debit";
}

interface ImportStatementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function ImportStatementDialog({ open, onOpenChange, onSuccess }: ImportStatementDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [csvText, setCsvText] = useState("");
  const [transactions, setTransactions] = useState<ParsedTransaction[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);

  const resetForm = () => {
    setBankName("");
    setAccountNumber("");
    setCsvText("");
    setTransactions([]);
    setParseError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleParseCsvText = () => {
    setParseError(null);
    try {
      const parsed = parseCSV(csvText);
      if (parsed.length === 0) {
        setParseError("No valid transactions found in the pasted data");
      } else {
        setTransactions(parsed);
      }
    } catch (error) {
      setParseError(error instanceof Error ? error.message : "Failed to parse CSV data");
      setTransactions([]);
    }
  };

  const parseCSV = (content: string): ParsedTransaction[] => {
    const lines = content.trim().split("\n");
    if (lines.length < 2) throw new Error("CSV must have a header row and at least one data row");
    
    const header = lines[0].toLowerCase();
    const hasDate = header.includes("date");
    const hasAmount = header.includes("amount") || header.includes("debit") || header.includes("credit");
    
    if (!hasDate || !hasAmount) {
      throw new Error("CSV must have date and amount columns");
    }

    const parsed: ParsedTransaction[] = [];
    
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      
      // Simple CSV parsing (handles basic cases)
      const cells = line.split(",").map(c => c.trim().replace(/^"|"$/g, ""));
      const headerCells = lines[0].split(",").map(c => c.trim().toLowerCase().replace(/^"|"$/g, ""));
      
      const dateIdx = headerCells.findIndex(h => h.includes("date"));
      const descIdx = headerCells.findIndex(h => h.includes("description") || h.includes("memo") || h.includes("narrative"));
      const refIdx = headerCells.findIndex(h => h.includes("reference") || h.includes("ref"));
      const amountIdx = headerCells.findIndex(h => h === "amount" || h.includes("amount"));
      const debitIdx = headerCells.findIndex(h => h.includes("debit") || h.includes("withdrawal"));
      const creditIdx = headerCells.findIndex(h => h.includes("credit") || h.includes("deposit"));

      let amount = "0";
      let type: "credit" | "debit" = "debit";

      if (amountIdx >= 0 && cells[amountIdx]) {
        const val = parseFloat(cells[amountIdx].replace(/[,$]/g, ""));
        amount = Math.abs(val).toFixed(2);
        type = val >= 0 ? "credit" : "debit";
      } else if (debitIdx >= 0 || creditIdx >= 0) {
        const debitVal = debitIdx >= 0 ? parseFloat(cells[debitIdx]?.replace(/[,$]/g, "") || "0") : 0;
        const creditVal = creditIdx >= 0 ? parseFloat(cells[creditIdx]?.replace(/[,$]/g, "") || "0") : 0;
        
        if (creditVal > 0) {
          amount = creditVal.toFixed(2);
          type = "credit";
        } else if (debitVal > 0) {
          amount = debitVal.toFixed(2);
          type = "debit";
        }
      }

      if (dateIdx >= 0 && cells[dateIdx]) {
        parsed.push({
          date: cells[dateIdx],
          description: descIdx >= 0 ? cells[descIdx] || "" : "",
          reference: refIdx >= 0 ? cells[refIdx] || "" : "",
          amount,
          type,
        });
      }
    }

    return parsed;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setParseError(null);
    const reader = new FileReader();
    
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const parsed = parseCSV(content);
        if (parsed.length === 0) {
          setParseError("No valid transactions found in the file");
        } else {
          setTransactions(parsed);
        }
      } catch (error) {
        setParseError(error instanceof Error ? error.message : "Failed to parse CSV file");
        setTransactions([]);
      }
    };
    
    reader.onerror = () => {
      setParseError("Failed to read file");
    };
    
    reader.readAsText(file);
  };

  const mutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/bank-statements/import", {
        bankName: bankName || "Unknown Bank",
        accountNumber: accountNumber || null,
        statementDate: new Date().toISOString(),
        transactions: transactions.map(tx => ({
          date: tx.date,
          description: tx.description,
          reference: tx.reference,
          amount: tx.amount,
          type: tx.type,
        })),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bank-transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bank-statements"] });
      queryClient.invalidateQueries({ queryKey: ["/api/reconciliation/stats"] });
      toast({ title: "Statement imported", description: `${transactions.length} transactions imported successfully.` });
      resetForm();
      onOpenChange(false);
      onSuccess?.();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to import bank statement.", variant: "destructive" });
    },
  });

  return (
    <Dialog open={open} onOpenChange={(open) => { if (!open) resetForm(); onOpenChange(open); }}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto" data-testid="dialog-import-statement">
        <DialogHeader>
          <DialogTitle>Import Bank Statement</DialogTitle>
          <DialogDescription>
            Upload a CSV file with your bank transactions. The file should include columns for date, description, and amount.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="bankName">Bank Name</Label>
              <Input
                id="bankName"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="e.g., Chase, Bank of America"
                data-testid="input-bank-name"
              />
            </div>
            <div>
              <Label htmlFor="accountNumber">Account Number (last 4 digits)</Label>
              <Input
                id="accountNumber"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="e.g., 1234"
                data-testid="input-account-number"
              />
            </div>
          </div>

          <Tabs defaultValue="paste" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="paste" data-testid="tab-paste-csv">
                <ClipboardPaste className="h-4 w-4 mr-2" />
                Paste CSV
              </TabsTrigger>
              <TabsTrigger value="upload" data-testid="tab-upload-file">
                <Upload className="h-4 w-4 mr-2" />
                Upload File
              </TabsTrigger>
            </TabsList>
            
            <TabsContent value="paste" className="mt-4">
              <div className="space-y-3">
                <Label htmlFor="csvText">Paste CSV Data</Label>
                <Textarea
                  id="csvText"
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder="Date,Amount,Description,Reference&#10;2024-01-15,1500.00,Customer payment,REF001&#10;2024-01-16,-750.50,Vendor payment,REF002"
                  className="min-h-32 font-mono text-sm"
                  data-testid="textarea-csv-input"
                />
                <Button
                  variant="outline"
                  onClick={handleParseCsvText}
                  disabled={!csvText.trim()}
                  data-testid="button-parse-csv"
                >
                  Parse CSV
                </Button>
              </div>
            </TabsContent>
            
            <TabsContent value="upload" className="mt-4">
              <div className="border-2 border-dashed rounded-lg p-6 text-center">
                <FileText className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground mb-2">
                  Upload a CSV file with columns: Date, Description, Amount (or Debit/Credit)
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv"
                  onChange={handleFileChange}
                  className="hidden"
                  data-testid="input-file-upload"
                />
                <Button
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  data-testid="button-select-file"
                >
                  <Upload className="h-4 w-4 mr-2" />
                  Select CSV File
                </Button>
              </div>
            </TabsContent>
          </Tabs>

          {parseError && (
            <div className="bg-destructive/10 text-destructive p-3 rounded-md flex items-center gap-2">
              <AlertCircle className="h-4 w-4" />
              <span className="text-sm">{parseError}</span>
            </div>
          )}

          {transactions.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-medium">Preview ({transactions.length} transactions)</h4>
                <Badge variant="outline">{transactions.filter(t => t.type === "credit").length} credits, {transactions.filter(t => t.type === "debit").length} debits</Badge>
              </div>
              <div className="max-h-64 overflow-y-auto border rounded-md">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Reference</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Type</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transactions.slice(0, 20).map((tx, index) => (
                      <TableRow key={index} data-testid={`row-preview-${index}`}>
                        <TableCell className="text-sm">{tx.date}</TableCell>
                        <TableCell className="text-sm max-w-48 truncate">{tx.description}</TableCell>
                        <TableCell className="text-sm">{tx.reference || "-"}</TableCell>
                        <TableCell className="text-right font-mono text-sm">${tx.amount}</TableCell>
                        <TableCell>
                          <Badge variant={tx.type === "credit" ? "default" : "secondary"}>
                            {tx.type === "credit" ? "Credit" : "Debit"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                    {transactions.length > 20 && (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-muted-foreground text-sm">
                          ...and {transactions.length - 20} more transactions
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t">
          <Button variant="outline" onClick={() => { resetForm(); onOpenChange(false); }} data-testid="button-cancel-import">
            Cancel
          </Button>
          <Button
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending || transactions.length === 0}
            data-testid="button-import-statement"
          >
            {mutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Import {transactions.length > 0 ? `${transactions.length} Transactions` : ""}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
