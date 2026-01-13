import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Plus, Shield, Pencil, ArrowUpRight, Clock, DollarSign } from "lucide-react";
import type { ApprovalRule } from "@shared/schema";
import { ROLE_DISPLAY_NAMES } from "@shared/schema";

const ENTITY_TYPES = [
  { value: "vendor_bill", label: "Vendor Bills" },
  { value: "invoice", label: "Customer Invoices" },
  { value: "journal", label: "Journal Entries" },
  { value: "payment", label: "Payments" },
  { value: "expense", label: "Expenses" },
];

const ROLES = Object.entries(ROLE_DISPLAY_NAMES).map(([key, label]) => ({ value: key, label }));

export default function ApprovalRules() {
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<ApprovalRule | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    entityType: "",
    minAmount: "",
    maxAmount: "",
    requiredRoles: [] as string[],
    requiredApprovals: 1,
    autoApproveBelow: "",
    escalateAfterHours: "",
    escalateToRole: "",
    isActive: true,
    priority: 0,
  });

  const { data: rules = [], isLoading } = useQuery<ApprovalRule[]>({
    queryKey: ["/api/approval-rules"],
  });

  const createMutation = useMutation({
    mutationFn: (data: Record<string, unknown>) => apiRequest("POST", "/api/approval-rules", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/approval-rules"] });
      toast({ title: "Approval rule created successfully" });
      resetForm();
    },
    onError: () => toast({ title: "Failed to create approval rule", variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Record<string, unknown> }) =>
      apiRequest("PATCH", `/api/approval-rules/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/approval-rules"] });
      toast({ title: "Approval rule updated successfully" });
      resetForm();
    },
    onError: () => toast({ title: "Failed to update approval rule", variant: "destructive" }),
  });

  const resetForm = () => {
    setFormData({
      name: "",
      entityType: "",
      minAmount: "",
      maxAmount: "",
      requiredRoles: [],
      requiredApprovals: 1,
      autoApproveBelow: "",
      escalateAfterHours: "",
      escalateToRole: "",
      isActive: true,
      priority: 0,
    });
    setEditingRule(null);
    setIsDialogOpen(false);
  };

  const handleEdit = (rule: ApprovalRule) => {
    setEditingRule(rule);
    setFormData({
      name: rule.name,
      entityType: rule.entityType,
      minAmount: rule.minAmount || "",
      maxAmount: rule.maxAmount || "",
      requiredRoles: rule.requiredRoles || [],
      requiredApprovals: rule.requiredApprovals || 1,
      autoApproveBelow: rule.autoApproveBelow || "",
      escalateAfterHours: rule.escalateAfterHours?.toString() || "",
      escalateToRole: rule.escalateToRole || "",
      isActive: rule.isActive,
      priority: rule.priority || 0,
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    const submitData = {
      ...formData,
      minAmount: formData.minAmount || null,
      maxAmount: formData.maxAmount || null,
      autoApproveBelow: formData.autoApproveBelow || null,
      escalateAfterHours: formData.escalateAfterHours ? parseInt(formData.escalateAfterHours) : null,
      escalateToRole: formData.escalateToRole || null,
    };
    if (editingRule) {
      updateMutation.mutate({ id: editingRule.id, data: submitData });
    } else {
      createMutation.mutate(submitData);
    }
  };

  const toggleRole = (role: string) => {
    setFormData((prev) => ({
      ...prev,
      requiredRoles: prev.requiredRoles.includes(role)
        ? prev.requiredRoles.filter((r) => r !== role)
        : [...prev.requiredRoles, role],
    }));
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
          <h1 className="text-2xl font-semibold">Approval Rules</h1>
          <p className="text-muted-foreground">Configure approval thresholds and routing for financial transactions</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-approval-rule" onClick={() => resetForm()}>
              <Plus className="w-4 h-4 mr-2" />
              Add Rule
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editingRule ? "Edit Approval Rule" : "Add Approval Rule"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 max-h-[60vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Rule Name</Label>
                  <Input
                    id="name"
                    data-testid="input-rule-name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g., Large Invoice Approval"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="entityType">Transaction Type</Label>
                  <Select value={formData.entityType} onValueChange={(v) => setFormData({ ...formData, entityType: v })}>
                    <SelectTrigger data-testid="select-entity-type">
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      {ENTITY_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="minAmount">Min Amount</Label>
                  <Input
                    id="minAmount"
                    type="number"
                    data-testid="input-min-amount"
                    value={formData.minAmount}
                    onChange={(e) => setFormData({ ...formData, minAmount: e.target.value })}
                    placeholder="0.00"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="maxAmount">Max Amount</Label>
                  <Input
                    id="maxAmount"
                    type="number"
                    data-testid="input-max-amount"
                    value={formData.maxAmount}
                    onChange={(e) => setFormData({ ...formData, maxAmount: e.target.value })}
                    placeholder="No limit"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="priority">Priority</Label>
                  <Input
                    id="priority"
                    type="number"
                    data-testid="input-priority"
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: parseInt(e.target.value) || 0 })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Required Approver Roles</Label>
                <div className="flex flex-wrap gap-2">
                  {ROLES.map((role) => (
                    <Badge
                      key={role.value}
                      variant={formData.requiredRoles.includes(role.value) ? "default" : "outline"}
                      className="cursor-pointer"
                      onClick={() => toggleRole(role.value)}
                      data-testid={`badge-role-${role.value}`}
                    >
                      {role.label}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="requiredApprovals">Required Approvals</Label>
                  <Input
                    id="requiredApprovals"
                    type="number"
                    min="1"
                    data-testid="input-required-approvals"
                    value={formData.requiredApprovals}
                    onChange={(e) => setFormData({ ...formData, requiredApprovals: parseInt(e.target.value) || 1 })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="autoApproveBelow">Auto-Approve Below</Label>
                  <Input
                    id="autoApproveBelow"
                    type="number"
                    data-testid="input-auto-approve"
                    value={formData.autoApproveBelow}
                    onChange={(e) => setFormData({ ...formData, autoApproveBelow: e.target.value })}
                    placeholder="No auto-approve"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="escalateAfterHours">Escalate After (hours)</Label>
                  <Input
                    id="escalateAfterHours"
                    type="number"
                    data-testid="input-escalate-hours"
                    value={formData.escalateAfterHours}
                    onChange={(e) => setFormData({ ...formData, escalateAfterHours: e.target.value })}
                    placeholder="No escalation"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="escalateToRole">Escalate To Role</Label>
                  <Select value={formData.escalateToRole} onValueChange={(v) => setFormData({ ...formData, escalateToRole: v })}>
                    <SelectTrigger data-testid="select-escalate-role">
                      <SelectValue placeholder="Select role" />
                    </SelectTrigger>
                    <SelectContent>
                      {ROLES.map((role) => (
                        <SelectItem key={role.value} value={role.value}>{role.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  id="isActive"
                  data-testid="switch-rule-active"
                  checked={formData.isActive}
                  onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
                />
                <Label htmlFor="isActive">Active</Label>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={resetForm}>Cancel</Button>
              <Button
                data-testid="button-save-rule"
                onClick={handleSubmit}
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                {editingRule ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {rules.length === 0 ? (
        <Card>
          <CardContent className="py-8">
            <div className="text-center text-muted-foreground">
              <Shield className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No approval rules configured</p>
              <p className="text-sm">Set up rules to automate approval workflows</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {rules.map((rule) => (
            <Card key={rule.id} data-testid={`card-rule-${rule.id}`}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Shield className="w-5 h-5 text-primary" />
                    <CardTitle className="text-lg">{rule.name}</CardTitle>
                    <Badge variant={rule.isActive ? "default" : "secondary"}>
                      {rule.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    data-testid={`button-edit-rule-${rule.id}`}
                    onClick={() => handleEdit(rule)}
                  >
                    <Pencil className="w-4 h-4" />
                  </Button>
                </div>
                <CardDescription>
                  {ENTITY_TYPES.find((t) => t.value === rule.entityType)?.label || rule.entityType}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div className="flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-muted-foreground" />
                    <span>
                      {rule.minAmount || "0"} - {rule.maxAmount || "unlimited"}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Approvals: </span>
                    <span className="font-medium">{rule.requiredApprovals}</span>
                  </div>
                  {rule.autoApproveBelow && (
                    <div className="flex items-center gap-1 text-green-600">
                      <ArrowUpRight className="w-4 h-4" />
                      Auto-approve &lt; ${rule.autoApproveBelow}
                    </div>
                  )}
                  {rule.escalateAfterHours && (
                    <div className="flex items-center gap-1 text-amber-600">
                      <Clock className="w-4 h-4" />
                      Escalate after {rule.escalateAfterHours}h
                    </div>
                  )}
                </div>
                {rule.requiredRoles && rule.requiredRoles.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1">
                    {rule.requiredRoles.map((role) => (
                      <Badge key={role} variant="outline" className="text-xs">
                        {ROLE_DISPLAY_NAMES[role as keyof typeof ROLE_DISPLAY_NAMES] || role}
                      </Badge>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
