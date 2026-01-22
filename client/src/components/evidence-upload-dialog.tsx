import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Loader2, FileText, Upload, Trash2, CheckCircle } from "lucide-react";
import type { CloseTask, CloseEvidence } from "@shared/schema";

interface EvidenceUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: CloseTask | null;
  onSuccess?: () => void;
}

export function EvidenceUploadDialog({ open, onOpenChange, task, onSuccess }: EvidenceUploadDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [description, setDescription] = useState("");

  const { data: evidence = [], isLoading } = useQuery<CloseEvidence[]>({
    queryKey: ["/api/close-tasks", task?.id, "evidence"],
    enabled: open && !!task?.id,
  });

  const addEvidenceMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/close-tasks/${task?.id}/evidence`, {
        description,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/close-tasks", task?.id, "evidence"] });
      queryClient.invalidateQueries({ queryKey: ["/api/close-tasks"] });
      toast({ title: "Evidence added", description: "Evidence has been attached to the task." });
      setDescription("");
      onSuccess?.();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to add evidence.", variant: "destructive" });
    },
  });

  const completeTaskMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("PATCH", `/api/close-tasks/${task?.id}`, {
        status: "completed",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/close-tasks"] });
      toast({ title: "Task completed", description: "The task has been marked as complete." });
      onOpenChange(false);
      onSuccess?.();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to complete task.", variant: "destructive" });
    },
  });

  if (!task) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg" data-testid="dialog-evidence-upload">
        <DialogHeader>
          <DialogTitle>Task Evidence</DialogTitle>
          <DialogDescription>
            Add documentation and evidence for this close task.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="bg-muted p-4 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">{task.name}</p>
                {task.description && (
                  <p className="text-sm text-muted-foreground mt-1">{task.description}</p>
                )}
              </div>
              <Badge variant={
                task.status === "completed" ? "default" :
                task.status === "in_progress" ? "secondary" :
                task.status === "blocked" ? "destructive" :
                "outline"
              }>
                {task.status.replace("_", " ")}
              </Badge>
            </div>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : evidence.length > 0 ? (
            <div>
              <Label className="text-sm font-medium">Attached Evidence ({evidence.length})</Label>
              <div className="mt-2 space-y-2">
                {evidence.map((item) => (
                  <div key={item.id} className="flex items-center gap-3 p-3 border rounded-lg" data-testid={`evidence-item-${item.id}`}>
                    <FileText className="h-5 w-5 text-muted-foreground" />
                    <div className="flex-1">
                      <p className="text-sm font-medium">{item.description || "Evidence"}</p>
                      <p className="text-xs text-muted-foreground">
                        Added {new Date(item.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-center py-6 text-muted-foreground">
              <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No evidence attached yet</p>
            </div>
          )}

          <div className="border-t pt-4">
            <Label htmlFor="evidence-description">Add Evidence</Label>
            <Textarea
              id="evidence-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the evidence (e.g., 'Bank reconciliation completed for all accounts', 'January AR aging exported and reviewed')"
              className="mt-2"
              data-testid="textarea-evidence-description"
            />
            <Button
              onClick={() => addEvidenceMutation.mutate()}
              disabled={!description.trim() || addEvidenceMutation.isPending}
              className="mt-2"
              variant="outline"
              data-testid="button-add-evidence"
            >
              {addEvidenceMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Upload className="h-4 w-4 mr-2" />
              )}
              Add Evidence
            </Button>
          </div>

          {task.status !== "completed" && (
            <div className="flex justify-end gap-2 pt-4 border-t">
              <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-close-evidence">
                Close
              </Button>
              <Button
                onClick={() => completeTaskMutation.mutate()}
                disabled={completeTaskMutation.isPending}
                data-testid="button-complete-task"
              >
                {completeTaskMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <CheckCircle className="h-4 w-4 mr-2" />
                )}
                Mark Complete
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
