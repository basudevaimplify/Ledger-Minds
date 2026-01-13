import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Plus, Percent, Pencil } from "lucide-react";
import type { TaxCode } from "@shared/schema";

export default function TaxCodes() {
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCode, setEditingCode] = useState<TaxCode | null>(null);
  const [formData, setFormData] = useState({
    code: "",
    name: "",
    rate: "",
    description: "",
    isActive: true,
  });

  const { data: taxCodes = [], isLoading } = useQuery<TaxCode[]>({
    queryKey: ["/api/tax-codes"],
  });

  const createMutation = useMutation({
    mutationFn: (data: typeof formData) => apiRequest("POST", "/api/tax-codes", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tax-codes"] });
      toast({ title: "Tax code created successfully" });
      resetForm();
    },
    onError: () => toast({ title: "Failed to create tax code", variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<typeof formData> }) =>
      apiRequest("PATCH", `/api/tax-codes/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tax-codes"] });
      toast({ title: "Tax code updated successfully" });
      resetForm();
    },
    onError: () => toast({ title: "Failed to update tax code", variant: "destructive" }),
  });

  const resetForm = () => {
    setFormData({ code: "", name: "", rate: "", description: "", isActive: true });
    setEditingCode(null);
    setIsDialogOpen(false);
  };

  const handleEdit = (code: TaxCode) => {
    setEditingCode(code);
    setFormData({
      code: code.code,
      name: code.name,
      rate: code.rate,
      description: code.description || "",
      isActive: code.isActive,
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    if (editingCode) {
      updateMutation.mutate({ id: editingCode.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Tax Codes</h1>
          <p className="text-muted-foreground">Configure tax rates for invoices and bills</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-tax-code" onClick={() => resetForm()}>
              <Plus className="w-4 h-4 mr-2" />
              Add Tax Code
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingCode ? "Edit Tax Code" : "Add Tax Code"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="code">Code</Label>
                  <Input
                    id="code"
                    data-testid="input-tax-code-code"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    placeholder="e.g., GST18"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="rate">Rate (%)</Label>
                  <Input
                    id="rate"
                    type="number"
                    step="0.01"
                    data-testid="input-tax-code-rate"
                    value={formData.rate}
                    onChange={(e) => setFormData({ ...formData, rate: e.target.value })}
                    placeholder="e.g., 18.00"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  data-testid="input-tax-code-name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., GST 18%"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  data-testid="input-tax-code-description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Tax code description..."
                />
              </div>
              <div className="flex items-center space-x-2">
                <Switch
                  id="isActive"
                  data-testid="switch-tax-code-active"
                  checked={formData.isActive}
                  onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
                />
                <Label htmlFor="isActive">Active</Label>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={resetForm}>Cancel</Button>
              <Button
                data-testid="button-save-tax-code"
                onClick={handleSubmit}
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                {editingCode ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Percent className="w-5 h-5" />
            Tax Codes ({taxCodes.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {taxCodes.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Percent className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No tax codes configured</p>
              <p className="text-sm">Add tax codes like GST, VAT, or sales tax for invoicing</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead className="text-right">Rate</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {taxCodes.map((code) => (
                  <TableRow key={code.id} data-testid={`row-tax-code-${code.id}`}>
                    <TableCell className="font-mono">{code.code}</TableCell>
                    <TableCell className="font-medium">{code.name}</TableCell>
                    <TableCell className="text-right font-mono">
                      {parseFloat(code.rate).toFixed(2)}%
                    </TableCell>
                    <TableCell className="text-muted-foreground max-w-xs truncate">
                      {code.description || "-"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={code.isActive ? "default" : "secondary"}>
                        {code.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="icon"
                        variant="ghost"
                        data-testid={`button-edit-tax-code-${code.id}`}
                        onClick={() => handleEdit(code)}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
