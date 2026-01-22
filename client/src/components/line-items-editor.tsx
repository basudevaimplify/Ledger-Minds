import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { LineItem } from "@shared/schema";

interface LineItemsEditorProps {
  invoiceId: number;
  onTotalChange?: (subtotal: number) => void;
  readOnly?: boolean;
}

interface LocalLineItem {
  id?: number;
  description: string;
  quantity: string;
  unitPrice: string;
  amount: string;
  isNew?: boolean;
}

export function LineItemsEditor({ invoiceId, onTotalChange, readOnly = false }: LineItemsEditorProps) {
  const { toast } = useToast();
  const [localItems, setLocalItems] = useState<LocalLineItem[]>([]);

  const { data: items = [], isLoading } = useQuery<LineItem[]>({
    queryKey: ["/api/invoices", invoiceId, "line-items"],
    enabled: !!invoiceId,
  });

  useEffect(() => {
    if (items.length > 0) {
      setLocalItems(items.map(item => ({
        id: item.id,
        description: item.description,
        quantity: item.quantity || "1",
        unitPrice: item.unitPrice,
        amount: item.amount,
      })));
    }
  }, [items]);

  useEffect(() => {
    const subtotal = localItems.reduce((sum, item) => sum + parseFloat(item.amount || "0"), 0);
    onTotalChange?.(subtotal);
  }, [localItems, onTotalChange]);

  const createMutation = useMutation({
    mutationFn: async (item: { description: string; quantity: string; unitPrice: string; amount: string }) =>
      apiRequest("POST", `/api/invoices/${invoiceId}/line-items`, item),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices", invoiceId, "line-items"] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
    },
    onError: () => toast({ title: "Error", description: "Failed to add line item", variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...item }: { id: number; description: string; quantity: string; unitPrice: string; amount: string }) =>
      apiRequest("PATCH", `/api/invoices/${invoiceId}/line-items/${id}`, item),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices", invoiceId, "line-items"] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
    },
    onError: () => toast({ title: "Error", description: "Failed to update line item", variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) =>
      apiRequest("DELETE", `/api/invoices/${invoiceId}/line-items/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices", invoiceId, "line-items"] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
    },
    onError: () => toast({ title: "Error", description: "Failed to delete line item", variant: "destructive" }),
  });

  const addRow = () => {
    setLocalItems([...localItems, {
      description: "",
      quantity: "1",
      unitPrice: "0",
      amount: "0",
      isNew: true,
    }]);
  };

  const updateRow = (index: number, field: string, value: string) => {
    const newItems = [...localItems];
    newItems[index] = { ...newItems[index], [field]: value };
    
    if (field === "quantity" || field === "unitPrice") {
      const qty = parseFloat(newItems[index].quantity) || 0;
      const price = parseFloat(newItems[index].unitPrice) || 0;
      newItems[index].amount = (qty * price).toFixed(2);
    }
    
    setLocalItems(newItems);
  };

  const saveRow = (index: number) => {
    const item = localItems[index];
    if (!item.description) {
      return;
    }
    
    if (item.id) {
      updateMutation.mutate({
        id: item.id,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        amount: item.amount,
      });
    } else {
      createMutation.mutate({
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        amount: item.amount,
      });
    }
  };

  const saveAllRows = () => {
    localItems.forEach((item, index) => {
      if (item.description) {
        saveRow(index);
      }
    });
  };

  const deleteRow = (index: number) => {
    const item = localItems[index];
    if (item.id) {
      deleteMutation.mutate(item.id);
    }
    setLocalItems(localItems.filter((_, i) => i !== index));
  };

  const subtotal = localItems.reduce((sum, item) => sum + parseFloat(item.amount || "0"), 0);

  if (isLoading) {
    return <div className="text-muted-foreground text-sm">Loading line items...</div>;
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">Line Items</span>
        {!readOnly && (
          <Button type="button" variant="outline" size="sm" onClick={addRow} data-testid="button-add-line-item">
            <Plus className="h-4 w-4 mr-1" />
            Add Item
          </Button>
        )}
      </div>
      
      {localItems.length > 0 ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[40%]">Description</TableHead>
              <TableHead className="w-[15%] text-right">Qty</TableHead>
              <TableHead className="w-[15%] text-right">Unit Price</TableHead>
              <TableHead className="w-[15%] text-right">Amount</TableHead>
              {!readOnly && <TableHead className="w-[15%]"></TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {localItems.map((item, index) => (
              <TableRow key={item.id || `new-${index}`}>
                <TableCell>
                  {readOnly ? (
                    item.description
                  ) : (
                    <Input
                      value={item.description}
                      onChange={(e) => updateRow(index, "description", e.target.value)}
                      onBlur={() => item.description && saveRow(index)}
                      placeholder="Description"
                      className="h-8"
                      data-testid={`input-line-desc-${index}`}
                    />
                  )}
                </TableCell>
                <TableCell className="text-right">
                  {readOnly ? (
                    <span className="font-mono">{item.quantity}</span>
                  ) : (
                    <Input
                      type="number"
                      value={item.quantity}
                      onChange={(e) => updateRow(index, "quantity", e.target.value)}
                      onBlur={() => saveRow(index)}
                      className="h-8 text-right font-mono"
                      data-testid={`input-line-qty-${index}`}
                    />
                  )}
                </TableCell>
                <TableCell className="text-right">
                  {readOnly ? (
                    <span className="font-mono">${parseFloat(item.unitPrice).toFixed(2)}</span>
                  ) : (
                    <Input
                      type="number"
                      step="0.01"
                      value={item.unitPrice}
                      onChange={(e) => updateRow(index, "unitPrice", e.target.value)}
                      onBlur={() => saveRow(index)}
                      className="h-8 text-right font-mono"
                      data-testid={`input-line-price-${index}`}
                    />
                  )}
                </TableCell>
                <TableCell className="text-right font-mono">${parseFloat(item.amount).toFixed(2)}</TableCell>
                {!readOnly && (
                  <TableCell>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => deleteRow(index)}
                      data-testid={`button-delete-line-${index}`}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
            <TableRow className="bg-muted/50">
              <TableCell colSpan={3} className="text-right font-semibold">Subtotal</TableCell>
              <TableCell className="text-right font-mono font-semibold">${subtotal.toFixed(2)}</TableCell>
              {!readOnly && <TableCell />}
            </TableRow>
          </TableBody>
        </Table>
      ) : (
        <p className="text-muted-foreground text-sm text-center py-4">
          No line items yet. {!readOnly && "Click 'Add Item' to add one."}
        </p>
      )}
    </div>
  );
}
