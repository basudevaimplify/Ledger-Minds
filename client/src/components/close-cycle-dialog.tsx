import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Loader2, Plus, Trash2 } from "lucide-react";

const formSchema = z.object({
  name: z.string().min(1, "Name is required"),
  periodType: z.enum(["monthly", "quarterly", "annual"]),
  periodStart: z.string().min(1, "Start date is required"),
  periodEnd: z.string().min(1, "End date is required"),
});

const defaultTasks = [
  { name: "Bank Reconciliation", description: "Complete all bank account reconciliations for the period", include: true },
  { name: "AR Aging Review", description: "Review and clear aged receivables, send reminders", include: true },
  { name: "AP Cutoff Review", description: "Ensure all vendor invoices are recorded in correct period", include: true },
  { name: "Revenue Recognition", description: "Verify revenue cutoff and deferred revenue entries", include: true },
  { name: "Expense Accruals", description: "Record all expense accruals for the period", include: true },
  { name: "Intercompany Reconciliation", description: "Reconcile intercompany balances", include: false },
  { name: "Trial Balance Review", description: "Review trial balance for anomalies", include: true },
  { name: "Management Review Package", description: "Prepare close package for CFO review", include: true },
];

interface CloseCycleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CloseCycleDialog({ open, onOpenChange }: CloseCycleDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [taskList, setTaskList] = useState(defaultTasks.map(t => ({ ...t })));

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      periodType: "monthly",
      periodStart: "",
      periodEnd: "",
    },
  });

  const mutation = useMutation({
    mutationFn: async (values: z.infer<typeof formSchema>) => {
      const selectedTasks = taskList
        .filter(t => t.include)
        .map(t => ({ name: t.name, description: t.description }));
      
      return apiRequest("POST", "/api/close-cycles", {
        ...values,
        tasks: selectedTasks,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/close-cycles"] });
      queryClient.invalidateQueries({ queryKey: ["/api/close-tasks"] });
      toast({ title: "Close cycle created", description: "The period close cycle has been created successfully." });
      form.reset();
      setTaskList(defaultTasks.map(t => ({ ...t })));
      onOpenChange(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create close cycle.", variant: "destructive" });
    },
  });

  const toggleTask = (index: number) => {
    setTaskList(prev => prev.map((t, i) => i === index ? { ...t, include: !t.include } : t));
  };

  const updatePeriodDates = (type: string, startDate: string) => {
    if (!startDate) return;
    
    const start = new Date(startDate);
    let end: Date;
    let name: string;
    
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    
    switch (type) {
      case "monthly":
        end = new Date(start.getFullYear(), start.getMonth() + 1, 0);
        name = `${monthNames[start.getMonth()]} ${start.getFullYear()} Close`;
        break;
      case "quarterly":
        const quarter = Math.floor(start.getMonth() / 3) + 1;
        end = new Date(start.getFullYear(), quarter * 3, 0);
        name = `Q${quarter} ${start.getFullYear()} Close`;
        break;
      case "annual":
        end = new Date(start.getFullYear(), 11, 31);
        name = `FY ${start.getFullYear()} Close`;
        break;
      default:
        return;
    }
    
    form.setValue("periodEnd", end.toISOString().split("T")[0]);
    form.setValue("name", name);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="dialog-create-cycle">
        <DialogHeader>
          <DialogTitle>Create Close Cycle</DialogTitle>
          <DialogDescription>
            Set up a new period close cycle with a checklist of tasks.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit((values) => mutation.mutate(values))} className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="periodType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Period Type</FormLabel>
                    <Select 
                      onValueChange={(value) => {
                        field.onChange(value);
                        updatePeriodDates(value, form.getValues("periodStart"));
                      }} 
                      defaultValue={field.value}
                    >
                      <FormControl>
                        <SelectTrigger data-testid="select-period-type">
                          <SelectValue placeholder="Select type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="monthly">Monthly</SelectItem>
                        <SelectItem value="quarterly">Quarterly</SelectItem>
                        <SelectItem value="annual">Annual</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Cycle Name</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., January 2024 Close" {...field} data-testid="input-cycle-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="periodStart"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Period Start</FormLabel>
                    <FormControl>
                      <Input 
                        type="date" 
                        {...field} 
                        onChange={(e) => {
                          field.onChange(e);
                          updatePeriodDates(form.getValues("periodType"), e.target.value);
                        }}
                        data-testid="input-period-start" 
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="periodEnd"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Period End</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} data-testid="input-period-end" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div>
              <Label className="text-sm font-medium">Close Checklist Template</Label>
              <p className="text-xs text-muted-foreground mb-3">Select the tasks to include in this close cycle</p>
              <div className="border rounded-lg divide-y">
                {taskList.map((task, index) => (
                  <div 
                    key={index} 
                    className="flex items-center gap-3 p-3 hover-elevate cursor-pointer"
                    onClick={() => toggleTask(index)}
                    data-testid={`task-template-${index}`}
                  >
                    <Checkbox checked={task.include} />
                    <div className="flex-1">
                      <p className="font-medium text-sm">{task.name}</p>
                      <p className="text-xs text-muted-foreground">{task.description}</p>
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                {taskList.filter(t => t.include).length} tasks selected
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-cycle">
                Cancel
              </Button>
              <Button type="submit" disabled={mutation.isPending} data-testid="button-submit-cycle">
                {mutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Create Cycle
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
