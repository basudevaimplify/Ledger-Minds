import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { VendorBill, Vendor } from "@shared/schema";
import { Loader2 } from "lucide-react";

const billSchema = z.object({
  billNumber: z.string().min(1, "Bill number is required"),
  vendorId: z.string().min(1, "Vendor is required"),
  billDate: z.string().min(1, "Bill date is required"),
  dueDate: z.string().min(1, "Due date is required"),
  subtotal: z.string().min(1, "Subtotal is required"),
  taxAmount: z.string().optional(),
  notes: z.string().optional(),
});

type BillFormValues = z.infer<typeof billSchema>;

interface VendorBillDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bill: VendorBill | null;
  onSuccess: () => void;
}

export function VendorBillDialog({ open, onOpenChange, bill, onSuccess }: VendorBillDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: vendors = [] } = useQuery<Vendor[]>({
    queryKey: ["/api/vendors"],
  });

  const form = useForm<BillFormValues>({
    resolver: zodResolver(billSchema),
    defaultValues: {
      billNumber: "",
      vendorId: "",
      billDate: new Date().toISOString().split("T")[0],
      dueDate: "",
      subtotal: "",
      taxAmount: "0",
      notes: "",
    },
  });

  useEffect(() => {
    if (bill) {
      form.reset({
        billNumber: bill.billNumber,
        vendorId: String(bill.vendorId),
        billDate: new Date(bill.billDate).toISOString().split("T")[0],
        dueDate: new Date(bill.dueDate).toISOString().split("T")[0],
        subtotal: String(bill.subtotal),
        taxAmount: String(bill.taxAmount || 0),
        notes: bill.notes || "",
      });
    } else {
      form.reset({
        billNumber: `BILL-${Date.now().toString().slice(-6)}`,
        vendorId: "",
        billDate: new Date().toISOString().split("T")[0],
        dueDate: "",
        subtotal: "",
        taxAmount: "0",
        notes: "",
      });
    }
  }, [bill, form]);

  const mutation = useMutation({
    mutationFn: async (values: BillFormValues) => {
      const subtotal = parseFloat(values.subtotal);
      const taxAmount = parseFloat(values.taxAmount || "0");
      const totalAmount = subtotal + taxAmount;

      const payload = {
        billNumber: values.billNumber,
        vendorId: parseInt(values.vendorId),
        billDate: new Date(values.billDate),
        dueDate: new Date(values.dueDate),
        subtotal: values.subtotal,
        taxAmount: values.taxAmount || "0",
        totalAmount: String(totalAmount),
        notes: values.notes,
        status: "draft",
      };

      if (bill) {
        return apiRequest("PATCH", `/api/vendor-bills/${bill.id}`, payload);
      }
      return apiRequest("POST", "/api/vendor-bills", payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vendor-bills"] });
      toast({
        title: bill ? "Bill updated" : "Bill created",
        description: bill ? "Vendor bill has been updated." : "New vendor bill has been created.",
      });
      onSuccess();
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save vendor bill.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (values: BillFormValues) => {
    mutation.mutate(values);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{bill ? "Edit Vendor Bill" : "New Vendor Bill"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="billNumber"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Bill Number</FormLabel>
                  <FormControl>
                    <Input {...field} data-testid="input-bill-number" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="vendorId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Vendor</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="select-vendor">
                        <SelectValue placeholder="Select vendor" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {vendors.map((vendor) => (
                        <SelectItem key={vendor.id} value={String(vendor.id)}>
                          {vendor.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="billDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Bill Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} data-testid="input-bill-date" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="dueDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Due Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} data-testid="input-due-date" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="subtotal"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Subtotal</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" {...field} data-testid="input-subtotal" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="taxAmount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tax Amount</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" {...field} data-testid="input-tax" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes</FormLabel>
                  <FormControl>
                    <Textarea {...field} data-testid="input-notes" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={mutation.isPending} data-testid="button-save-bill">
                {mutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                {bill ? "Update" : "Create"} Bill
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
