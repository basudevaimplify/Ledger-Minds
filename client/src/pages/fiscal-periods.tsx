import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { Plus, Calendar, Lock, Unlock, LockOpen, Pencil } from "lucide-react";
import { format } from "date-fns";
import type { FiscalPeriod } from "@shared/schema";

const PERIOD_TYPES = [
  { value: "month", label: "Month" },
  { value: "quarter", label: "Quarter" },
  { value: "year", label: "Year" },
];

export default function FiscalPeriods() {
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingPeriod, setEditingPeriod] = useState<FiscalPeriod | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    periodType: "month",
    startDate: "",
    endDate: "",
    fiscalYear: new Date().getFullYear(),
    fiscalMonth: 1,
    fiscalQuarter: 1,
    allowPostingAfterSoftClose: true,
  });

  const { data: periods = [], isLoading } = useQuery<FiscalPeriod[]>({
    queryKey: ["/api/fiscal-periods"],
  });

  const createMutation = useMutation({
    mutationFn: (data: typeof formData) => apiRequest("POST", "/api/fiscal-periods", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/fiscal-periods"] });
      toast({ title: "Fiscal period created successfully" });
      resetForm();
    },
    onError: () => toast({ title: "Failed to create fiscal period", variant: "destructive" }),
  });

  const softCloseMutation = useMutation({
    mutationFn: (id: number) => apiRequest("POST", `/api/fiscal-periods/${id}/soft-close`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/fiscal-periods"] });
      toast({ title: "Period soft-closed successfully" });
    },
    onError: () => toast({ title: "Failed to soft-close period", variant: "destructive" }),
  });

  const hardCloseMutation = useMutation({
    mutationFn: (id: number) => apiRequest("POST", `/api/fiscal-periods/${id}/hard-close`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/fiscal-periods"] });
      toast({ title: "Period hard-closed successfully" });
    },
    onError: () => toast({ title: "Failed to hard-close period", variant: "destructive" }),
  });

  const reopenMutation = useMutation({
    mutationFn: (id: number) => apiRequest("POST", `/api/fiscal-periods/${id}/reopen`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/fiscal-periods"] });
      toast({ title: "Period reopened successfully" });
    },
    onError: () => toast({ title: "Failed to reopen period", variant: "destructive" }),
  });

  const resetForm = () => {
    setFormData({
      name: "",
      periodType: "month",
      startDate: "",
      endDate: "",
      fiscalYear: new Date().getFullYear(),
      fiscalMonth: 1,
      fiscalQuarter: 1,
      allowPostingAfterSoftClose: true,
    });
    setEditingPeriod(null);
    setIsDialogOpen(false);
  };

  const handleSubmit = () => {
    createMutation.mutate(formData);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "open":
        return <Badge variant="default" className="bg-green-500">Open</Badge>;
      case "soft_close":
        return <Badge variant="secondary" className="bg-amber-500 text-white">Soft Close</Badge>;
      case "hard_close":
        return <Badge variant="destructive">Hard Close</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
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
          <h1 className="text-2xl font-semibold">Fiscal Periods</h1>
          <p className="text-muted-foreground">Manage accounting periods and period lock status</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-period" onClick={() => resetForm()}>
              <Plus className="w-4 h-4 mr-2" />
              Add Period
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Fiscal Period</DialogTitle>
              <DialogDescription>Create a new accounting period for your organization</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Period Name</Label>
                <Input
                  id="name"
                  data-testid="input-period-name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., January 2025"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="periodType">Period Type</Label>
                  <Select value={formData.periodType} onValueChange={(v) => setFormData({ ...formData, periodType: v })}>
                    <SelectTrigger data-testid="select-period-type">
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      {PERIOD_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="fiscalYear">Fiscal Year</Label>
                  <Input
                    id="fiscalYear"
                    type="number"
                    data-testid="input-fiscal-year"
                    value={formData.fiscalYear}
                    onChange={(e) => setFormData({ ...formData, fiscalYear: parseInt(e.target.value) })}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="startDate">Start Date</Label>
                  <Input
                    id="startDate"
                    type="date"
                    data-testid="input-start-date"
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endDate">End Date</Label>
                  <Input
                    id="endDate"
                    type="date"
                    data-testid="input-end-date"
                    value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                  />
                </div>
              </div>
              {formData.periodType === "month" && (
                <div className="space-y-2">
                  <Label htmlFor="fiscalMonth">Fiscal Month (1-12)</Label>
                  <Input
                    id="fiscalMonth"
                    type="number"
                    min="1"
                    max="12"
                    data-testid="input-fiscal-month"
                    value={formData.fiscalMonth}
                    onChange={(e) => setFormData({ ...formData, fiscalMonth: parseInt(e.target.value) })}
                  />
                </div>
              )}
              {formData.periodType === "quarter" && (
                <div className="space-y-2">
                  <Label htmlFor="fiscalQuarter">Fiscal Quarter (1-4)</Label>
                  <Input
                    id="fiscalQuarter"
                    type="number"
                    min="1"
                    max="4"
                    data-testid="input-fiscal-quarter"
                    value={formData.fiscalQuarter}
                    onChange={(e) => setFormData({ ...formData, fiscalQuarter: parseInt(e.target.value) })}
                  />
                </div>
              )}
              <div className="flex items-center space-x-2">
                <Switch
                  id="allowPostingAfterSoftClose"
                  data-testid="switch-allow-posting"
                  checked={formData.allowPostingAfterSoftClose}
                  onCheckedChange={(checked) => setFormData({ ...formData, allowPostingAfterSoftClose: checked })}
                />
                <Label htmlFor="allowPostingAfterSoftClose">Allow posting after soft close</Label>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={resetForm}>Cancel</Button>
              <Button
                data-testid="button-save-period"
                onClick={handleSubmit}
                disabled={createMutation.isPending}
              >
                Create
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            Fiscal Periods ({periods.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {periods.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Calendar className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No fiscal periods configured</p>
              <p className="text-sm">Create periods to manage your accounting calendar</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Period</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Date Range</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Closed By</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {periods.map((period) => (
                  <TableRow key={period.id} data-testid={`row-period-${period.id}`}>
                    <TableCell className="font-medium">{period.name}</TableCell>
                    <TableCell className="capitalize">{period.periodType}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {format(new Date(period.startDate), "MMM d, yyyy")} - {format(new Date(period.endDate), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell>{getStatusBadge(period.status)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {period.hardCloseBy || period.softCloseBy || "-"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        {period.status === "open" && (
                          <Button
                            size="sm"
                            variant="outline"
                            data-testid={`button-soft-close-${period.id}`}
                            onClick={() => softCloseMutation.mutate(period.id)}
                            disabled={softCloseMutation.isPending}
                          >
                            <LockOpen className="w-4 h-4 mr-1" />
                            Soft Close
                          </Button>
                        )}
                        {period.status === "soft_close" && (
                          <>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  data-testid={`button-hard-close-${period.id}`}
                                >
                                  <Lock className="w-4 h-4 mr-1" />
                                  Hard Close
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Hard Close Period?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    This will permanently close the period. No transactions can be posted after hard close.
                                    This action cannot be undone without administrator approval.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => hardCloseMutation.mutate(period.id)}>
                                    Confirm Hard Close
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                            <Button
                              size="sm"
                              variant="outline"
                              data-testid={`button-reopen-${period.id}`}
                              onClick={() => reopenMutation.mutate(period.id)}
                              disabled={reopenMutation.isPending}
                            >
                              <Unlock className="w-4 h-4 mr-1" />
                              Reopen
                            </Button>
                          </>
                        )}
                        {period.status === "hard_close" && (
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button size="sm" variant="ghost" data-testid={`button-reopen-hard-${period.id}`}>
                                <Unlock className="w-4 h-4 mr-1" />
                                Reopen
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Reopen Hard-Closed Period?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  This period was hard-closed. Reopening it will allow new transactions.
                                  This should only be done if there's a critical correction needed.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction onClick={() => reopenMutation.mutate(period.id)}>
                                  Reopen Period
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        )}
                      </div>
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
