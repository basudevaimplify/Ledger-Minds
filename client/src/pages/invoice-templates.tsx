import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Plus, FileText, Pencil, Palette, Hash, FileSignature, Building } from "lucide-react";
import type { InvoiceTemplate } from "@shared/schema";

const TEMPLATE_TYPES = [
  { value: "customer_invoice", label: "Customer Invoice" },
  { value: "vendor_bill", label: "Vendor Bill" },
  { value: "receipt", label: "Receipt" },
];

export default function InvoiceTemplates() {
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<InvoiceTemplate | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    templateType: "customer_invoice",
    isDefault: false,
    logoUrl: "",
    companyName: "",
    companyAddress: "",
    companyPhone: "",
    companyEmail: "",
    companyTaxId: "",
    numberPrefix: "",
    numberSuffix: "",
    nextNumber: 1,
    numberPadding: 4,
    defaultPaymentTerms: 30,
    termsAndConditions: "",
    footerNotes: "",
    primaryColor: "#000000",
    accentColor: "#666666",
    fontFamily: "Inter",
    isActive: true,
  });

  const { data: templates = [], isLoading } = useQuery<InvoiceTemplate[]>({
    queryKey: ["/api/invoice-templates"],
  });

  const createMutation = useMutation({
    mutationFn: (data: typeof formData) => apiRequest("POST", "/api/invoice-templates", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoice-templates"] });
      toast({ title: "Template created successfully" });
      resetForm();
    },
    onError: () => toast({ title: "Failed to create template", variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<typeof formData> }) =>
      apiRequest("PATCH", `/api/invoice-templates/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoice-templates"] });
      toast({ title: "Template updated successfully" });
      resetForm();
    },
    onError: () => toast({ title: "Failed to update template", variant: "destructive" }),
  });

  const resetForm = () => {
    setFormData({
      name: "",
      templateType: "customer_invoice",
      isDefault: false,
      logoUrl: "",
      companyName: "",
      companyAddress: "",
      companyPhone: "",
      companyEmail: "",
      companyTaxId: "",
      numberPrefix: "",
      numberSuffix: "",
      nextNumber: 1,
      numberPadding: 4,
      defaultPaymentTerms: 30,
      termsAndConditions: "",
      footerNotes: "",
      primaryColor: "#000000",
      accentColor: "#666666",
      fontFamily: "Inter",
      isActive: true,
    });
    setEditingTemplate(null);
    setIsDialogOpen(false);
  };

  const handleEdit = (template: InvoiceTemplate) => {
    setEditingTemplate(template);
    setFormData({
      name: template.name,
      templateType: template.templateType,
      isDefault: template.isDefault || false,
      logoUrl: template.logoUrl || "",
      companyName: template.companyName || "",
      companyAddress: template.companyAddress || "",
      companyPhone: template.companyPhone || "",
      companyEmail: template.companyEmail || "",
      companyTaxId: template.companyTaxId || "",
      numberPrefix: template.numberPrefix || "",
      numberSuffix: template.numberSuffix || "",
      nextNumber: template.nextNumber || 1,
      numberPadding: template.numberPadding || 4,
      defaultPaymentTerms: template.defaultPaymentTerms || 30,
      termsAndConditions: template.termsAndConditions || "",
      footerNotes: template.footerNotes || "",
      primaryColor: template.primaryColor || "#000000",
      accentColor: template.accentColor || "#666666",
      fontFamily: template.fontFamily || "Inter",
      isActive: template.isActive,
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    if (editingTemplate) {
      updateMutation.mutate({ id: editingTemplate.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const generateSampleNumber = () => {
    const num = formData.nextNumber.toString().padStart(formData.numberPadding, "0");
    return `${formData.numberPrefix}${num}${formData.numberSuffix}`;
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
          <h1 className="text-2xl font-semibold">Invoice Templates</h1>
          <p className="text-muted-foreground">Configure branding, numbering, and terms for invoices and bills</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-template" onClick={() => resetForm()}>
              <Plus className="w-4 h-4 mr-2" />
              Add Template
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingTemplate ? "Edit Template" : "Add Template"}</DialogTitle>
            </DialogHeader>
            <Tabs defaultValue="basic" className="w-full">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="basic">Basic</TabsTrigger>
                <TabsTrigger value="branding">Branding</TabsTrigger>
                <TabsTrigger value="numbering">Numbering</TabsTrigger>
                <TabsTrigger value="terms">Terms</TabsTrigger>
              </TabsList>
              <TabsContent value="basic" className="space-y-4 mt-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Template Name</Label>
                    <Input
                      id="name"
                      data-testid="input-template-name"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="e.g., Standard Invoice"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="templateType">Template Type</Label>
                    <Select value={formData.templateType} onValueChange={(v) => setFormData({ ...formData, templateType: v })}>
                      <SelectTrigger data-testid="select-template-type">
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                      <SelectContent>
                        {TEMPLATE_TYPES.map((type) => (
                          <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <Switch
                    id="isDefault"
                    data-testid="switch-is-default"
                    checked={formData.isDefault}
                    onCheckedChange={(checked) => setFormData({ ...formData, isDefault: checked })}
                  />
                  <Label htmlFor="isDefault">Set as default template</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <Switch
                    id="isActive"
                    data-testid="switch-is-active"
                    checked={formData.isActive}
                    onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
                  />
                  <Label htmlFor="isActive">Active</Label>
                </div>
              </TabsContent>
              <TabsContent value="branding" className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="logoUrl">Logo URL</Label>
                  <Input
                    id="logoUrl"
                    data-testid="input-logo-url"
                    value={formData.logoUrl}
                    onChange={(e) => setFormData({ ...formData, logoUrl: e.target.value })}
                    placeholder="https://example.com/logo.png"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="companyName">Company Name</Label>
                    <Input
                      id="companyName"
                      data-testid="input-company-name"
                      value={formData.companyName}
                      onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="companyTaxId">Tax ID / GST</Label>
                    <Input
                      id="companyTaxId"
                      data-testid="input-company-tax-id"
                      value={formData.companyTaxId}
                      onChange={(e) => setFormData({ ...formData, companyTaxId: e.target.value })}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="companyAddress">Address</Label>
                  <Textarea
                    id="companyAddress"
                    data-testid="input-company-address"
                    value={formData.companyAddress}
                    onChange={(e) => setFormData({ ...formData, companyAddress: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="companyPhone">Phone</Label>
                    <Input
                      id="companyPhone"
                      data-testid="input-company-phone"
                      value={formData.companyPhone}
                      onChange={(e) => setFormData({ ...formData, companyPhone: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="companyEmail">Email</Label>
                    <Input
                      id="companyEmail"
                      data-testid="input-company-email"
                      value={formData.companyEmail}
                      onChange={(e) => setFormData({ ...formData, companyEmail: e.target.value })}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="primaryColor">Primary Color</Label>
                    <div className="flex gap-2">
                      <Input
                        id="primaryColor"
                        type="color"
                        className="w-12 h-9 p-1"
                        value={formData.primaryColor}
                        onChange={(e) => setFormData({ ...formData, primaryColor: e.target.value })}
                      />
                      <Input
                        value={formData.primaryColor}
                        onChange={(e) => setFormData({ ...formData, primaryColor: e.target.value })}
                        className="flex-1"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="accentColor">Accent Color</Label>
                    <div className="flex gap-2">
                      <Input
                        id="accentColor"
                        type="color"
                        className="w-12 h-9 p-1"
                        value={formData.accentColor}
                        onChange={(e) => setFormData({ ...formData, accentColor: e.target.value })}
                      />
                      <Input
                        value={formData.accentColor}
                        onChange={(e) => setFormData({ ...formData, accentColor: e.target.value })}
                        className="flex-1"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="fontFamily">Font Family</Label>
                    <Input
                      id="fontFamily"
                      data-testid="input-font-family"
                      value={formData.fontFamily}
                      onChange={(e) => setFormData({ ...formData, fontFamily: e.target.value })}
                    />
                  </div>
                </div>
              </TabsContent>
              <TabsContent value="numbering" className="space-y-4 mt-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="numberPrefix">Number Prefix</Label>
                    <Input
                      id="numberPrefix"
                      data-testid="input-number-prefix"
                      value={formData.numberPrefix}
                      onChange={(e) => setFormData({ ...formData, numberPrefix: e.target.value })}
                      placeholder="e.g., INV-"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="numberSuffix">Number Suffix</Label>
                    <Input
                      id="numberSuffix"
                      data-testid="input-number-suffix"
                      value={formData.numberSuffix}
                      onChange={(e) => setFormData({ ...formData, numberSuffix: e.target.value })}
                      placeholder="e.g., -2025"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="nextNumber">Next Number</Label>
                    <Input
                      id="nextNumber"
                      type="number"
                      data-testid="input-next-number"
                      value={formData.nextNumber}
                      onChange={(e) => setFormData({ ...formData, nextNumber: parseInt(e.target.value) || 1 })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="numberPadding">Number Padding</Label>
                    <Input
                      id="numberPadding"
                      type="number"
                      min="1"
                      max="10"
                      data-testid="input-number-padding"
                      value={formData.numberPadding}
                      onChange={(e) => setFormData({ ...formData, numberPadding: parseInt(e.target.value) || 4 })}
                    />
                  </div>
                </div>
                <div className="p-4 bg-muted rounded-lg">
                  <Label className="text-sm text-muted-foreground">Sample Number</Label>
                  <p className="font-mono text-lg mt-1">{generateSampleNumber()}</p>
                </div>
              </TabsContent>
              <TabsContent value="terms" className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="defaultPaymentTerms">Default Payment Terms (days)</Label>
                  <Input
                    id="defaultPaymentTerms"
                    type="number"
                    data-testid="input-payment-terms"
                    value={formData.defaultPaymentTerms}
                    onChange={(e) => setFormData({ ...formData, defaultPaymentTerms: parseInt(e.target.value) || 30 })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="termsAndConditions">Terms & Conditions</Label>
                  <Textarea
                    id="termsAndConditions"
                    data-testid="input-terms"
                    rows={4}
                    value={formData.termsAndConditions}
                    onChange={(e) => setFormData({ ...formData, termsAndConditions: e.target.value })}
                    placeholder="Payment terms, late fees, etc."
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="footerNotes">Footer Notes</Label>
                  <Textarea
                    id="footerNotes"
                    data-testid="input-footer"
                    rows={3}
                    value={formData.footerNotes}
                    onChange={(e) => setFormData({ ...formData, footerNotes: e.target.value })}
                    placeholder="Thank you for your business!"
                  />
                </div>
              </TabsContent>
            </Tabs>
            <DialogFooter className="mt-4">
              <Button variant="outline" onClick={resetForm}>Cancel</Button>
              <Button
                data-testid="button-save-template"
                onClick={handleSubmit}
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                {editingTemplate ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {templates.length === 0 ? (
        <Card>
          <CardContent className="py-8">
            <div className="text-center text-muted-foreground">
              <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No invoice templates configured</p>
              <p className="text-sm">Create templates to customize your invoices and bills</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {templates.map((template) => (
            <Card key={template.id} data-testid={`card-template-${template.id}`} className="relative">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-4 h-4 rounded"
                      style={{ backgroundColor: template.primaryColor || "#000" }}
                    />
                    <CardTitle className="text-lg">{template.name}</CardTitle>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    data-testid={`button-edit-template-${template.id}`}
                    onClick={() => handleEdit(template)}
                  >
                    <Pencil className="w-4 h-4" />
                  </Button>
                </div>
                <CardDescription className="flex items-center gap-2">
                  {TEMPLATE_TYPES.find((t) => t.value === template.templateType)?.label}
                  {template.isDefault && <Badge variant="secondary">Default</Badge>}
                  {!template.isActive && <Badge variant="outline">Inactive</Badge>}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {template.companyName && (
                  <div className="flex items-center gap-2 text-sm">
                    <Building className="w-4 h-4 text-muted-foreground" />
                    <span>{template.companyName}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 text-sm">
                  <Hash className="w-4 h-4 text-muted-foreground" />
                  <span className="font-mono">
                    {template.numberPrefix}{String(template.nextNumber || 1).padStart(template.numberPadding || 4, "0")}{template.numberSuffix}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <FileSignature className="w-4 h-4 text-muted-foreground" />
                  <span>Net {template.defaultPaymentTerms || 30} days</span>
                </div>
                <div className="flex items-center gap-2">
                  <Palette className="w-4 h-4 text-muted-foreground" />
                  <div className="flex gap-1">
                    <div
                      className="w-5 h-5 rounded border"
                      style={{ backgroundColor: template.primaryColor || "#000" }}
                      title="Primary"
                    />
                    <div
                      className="w-5 h-5 rounded border"
                      style={{ backgroundColor: template.accentColor || "#666" }}
                      title="Accent"
                    />
                  </div>
                  <span className="text-sm text-muted-foreground">{template.fontFamily}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
