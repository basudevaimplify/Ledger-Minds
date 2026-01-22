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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { Invoice, Customer } from "@shared/schema";
import { Loader2 } from "lucide-react";
import { LineItemsEditor } from "./line-items-editor";

const invoiceSchema = z.object({
  invoiceNumber: z.string().min(1, "Invoice number is required"),
  customerId: z.string().min(1, "Customer is required"),
  invoiceDate: z.string().min(1, "Invoice date is required"),
  dueDate: z.string().min(1, "Due date is required"),
  subtotal: z.string().min(1, "Subtotal is required"),
  taxAmount: z.string().optional(),
  terms: z.string().optional(),
  notes: z.string().optional(),
});

type InvoiceFormValues = z.infer<typeof invoiceSchema>;

interface InvoiceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: Invoice | null;
  onSuccess: () => void;
}

export function InvoiceDialog({ open, onOpenChange, invoice, onSuccess }: InvoiceDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: customers = [] } = useQuery<Customer[]>({
    queryKey: ["/api/customers"],
  });

  const form = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceSchema),
    defaultValues: {
      invoiceNumber: "",
      customerId: "",
      invoiceDate: new Date().toISOString().split("T")[0],
      dueDate: "",
      subtotal: "",
      taxAmount: "0",
      terms: "Net 30",
      notes: "",
    },
  });

  useEffect(() => {
    if (invoice) {
      form.reset({
        invoiceNumber: invoice.invoiceNumber,
        customerId: String(invoice.customerId),
        invoiceDate: new Date(invoice.invoiceDate).toISOString().split("T")[0],
        dueDate: new Date(invoice.dueDate).toISOString().split("T")[0],
        subtotal: String(invoice.subtotal),
        taxAmount: String(invoice.taxAmount || 0),
        terms: invoice.terms || "Net 30",
        notes: invoice.notes || "",
      });
    } else {
      form.reset({
        invoiceNumber: `INV-${Date.now().toString().slice(-6)}`,
        customerId: "",
        invoiceDate: new Date().toISOString().split("T")[0],
        dueDate: "",
        subtotal: "",
        taxAmount: "0",
        terms: "Net 30",
        notes: "",
      });
    }
  }, [invoice, form]);

  const mutation = useMutation({
    mutationFn: async (values: InvoiceFormValues) => {
      const subtotal = parseFloat(values.subtotal);
      const taxAmount = parseFloat(values.taxAmount || "0");
      const totalAmount = subtotal + taxAmount;

      const payload = {
        invoiceNumber: values.invoiceNumber,
        customerId: parseInt(values.customerId),
        invoiceDate: new Date(values.invoiceDate),
        dueDate: new Date(values.dueDate),
        subtotal: values.subtotal,
        taxAmount: values.taxAmount || "0",
        totalAmount: String(totalAmount),
        terms: values.terms,
        notes: values.notes,
        status: "draft",
      };

      if (invoice) {
        return apiRequest("PATCH", `/api/invoices/${invoice.id}`, payload);
      }
      return apiRequest("POST", "/api/invoices", payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      toast({
        title: invoice ? "Invoice updated" : "Invoice created",
        description: invoice ? "Invoice has been updated." : "New invoice has been created.",
      });
      onSuccess();
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save invoice.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (values: InvoiceFormValues) => {
    mutation.mutate(values);
  };

  const handleLineItemTotalChange = (subtotal: number) => {
    if (invoice) {
      form.setValue("subtotal", subtotal.toFixed(2));
    }
  };

  const formFields = (
    <>
      <FormField
        control={form.control}
        name="invoiceNumber"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Invoice Number</FormLabel>
            <FormControl>
              <Input {...field} data-testid="input-invoice-number" />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="customerId"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Customer</FormLabel>
            <Select onValueChange={field.onChange} value={field.value}>
              <FormControl>
                <SelectTrigger data-testid="select-customer">
                  <SelectValue placeholder="Select customer" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {customers.map((customer) => (
                  <SelectItem key={customer.id} value={String(customer.id)}>
                    {customer.name}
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
          name="invoiceDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Invoice Date</FormLabel>
              <FormControl>
                <Input type="date" {...field} data-testid="input-invoice-date" />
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
        name="terms"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Payment Terms</FormLabel>
            <FormControl>
              <Input {...field} placeholder="Net 30" data-testid="input-terms" />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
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
    </>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{invoice ? "Edit Invoice" : "New Invoice"}</DialogTitle>
        </DialogHeader>
        
        {invoice ? (
          <Tabs defaultValue="details">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="details" data-testid="tab-invoice-details">Details</TabsTrigger>
              <TabsTrigger value="items" data-testid="tab-invoice-items">Line Items</TabsTrigger>
            </TabsList>
            <TabsContent value="details">
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  {formFields}
                  <div className="flex justify-end gap-2 pt-4">
                    <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={mutation.isPending} data-testid="button-save-invoice">
                      {mutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                      Update Invoice
                    </Button>
                  </div>
                </form>
              </Form>
            </TabsContent>
            <TabsContent value="items">
              <div className="py-4">
                <LineItemsEditor 
                  invoiceId={invoice.id} 
                  onTotalChange={handleLineItemTotalChange}
                  readOnly={invoice.status !== "draft"}
                />
              </div>
            </TabsContent>
          </Tabs>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              {formFields}
              <p className="text-sm text-muted-foreground">
                After creating the invoice, you can add line items by editing the invoice.
              </p>
              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={mutation.isPending} data-testid="button-save-invoice">
                  {mutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Create Invoice
                </Button>
              </div>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}
