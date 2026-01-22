import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { FileText, Plus, Calendar } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { ComplianceItem, ComplianceEvidence } from "@shared/schema";

interface ComplianceEvidenceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: ComplianceItem | null;
}

export function ComplianceEvidenceDialog({ open, onOpenChange, item }: ComplianceEvidenceDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [description, setDescription] = useState("");
  
  const { data: evidence = [], isLoading } = useQuery<ComplianceEvidence[]>({
    queryKey: ["/api/compliance/items", item?.id, "evidence"],
    enabled: !!item?.id,
  });
  
  const addEvidenceMutation = useMutation({
    mutationFn: async (description: string) => {
      return apiRequest("POST", `/api/compliance/items/${item!.id}/evidence`, { description });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/compliance/items", item?.id, "evidence"] });
      queryClient.invalidateQueries({ queryKey: ["/api/compliance"] });
      toast({ title: "Evidence added" });
      setDescription("");
    },
    onError: () => {
      toast({ title: "Failed to add evidence", variant: "destructive" });
    },
  });
  
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      toast({ title: "Please enter a description", variant: "destructive" });
      return;
    }
    addEvidenceMutation.mutate(description);
  };
  
  if (!item) return null;
  
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Evidence for: {item.name}</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Calendar className="h-4 w-4" />
            <span>Due: {new Date(item.dueDate).toLocaleDateString()}</span>
            <Badge variant="outline" className="ml-2">{item.status}</Badge>
          </div>
          
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-2">
              <Label>Add Evidence</Label>
              <Textarea
                placeholder="Describe the evidence (e.g., 'Filed Q4 VAT return via HMRC portal')"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                data-testid="input-evidence-description"
              />
            </div>
            <Button 
              type="submit" 
              size="sm" 
              disabled={addEvidenceMutation.isPending}
              data-testid="button-add-evidence"
            >
              <Plus className="h-4 w-4 mr-2" />
              {addEvidenceMutation.isPending ? "Adding..." : "Add Evidence"}
            </Button>
          </form>
          
          <div className="border-t pt-4">
            <h4 className="font-medium mb-3">Evidence History</h4>
            {isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-16" />
                <Skeleton className="h-16" />
              </div>
            ) : evidence.length === 0 ? (
              <div className="text-center py-6 text-muted-foreground">
                <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No evidence added yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {evidence.map((ev) => (
                  <div 
                    key={ev.id} 
                    className="p-3 border rounded-md bg-muted/30"
                    data-testid={`evidence-item-${ev.id}`}
                  >
                    <p className="text-sm">{ev.description}</p>
                    <p className="text-xs text-muted-foreground mt-2">
                      Added {new Date(ev.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
