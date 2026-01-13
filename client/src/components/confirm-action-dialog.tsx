import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle, Loader2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { apiRequest } from "@/lib/queryClient";

interface ParsedAction {
  type: string;
  data: Record<string, unknown>;
  description: string;
}

interface ConfirmActionDialogProps {
  action: ParsedAction;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

export function ConfirmActionDialog({
  action,
  open,
  onOpenChange,
  onConfirm,
}: ConfirmActionDialogProps) {
  const queryClient = useQueryClient();

  const executeAction = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/finance-chat/execute", {
        actionType: action.type,
        actionData: action.data,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries();
      onConfirm();
    },
  });

  const getActionColor = (type: string) => {
    if (type.includes("create") || type.includes("post")) return "bg-chart-1";
    if (type.includes("approve")) return "bg-green-500";
    if (type.includes("delete") || type.includes("reject")) return "bg-destructive";
    return "bg-chart-2";
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            Confirm Action
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-4">
              <p>You are about to perform the following action:</p>
              <div className="rounded-lg border border-border bg-muted/50 p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Badge className={`${getActionColor(action.type)} text-white`}>
                    {action.type.replace(/_/g, " ").toUpperCase()}
                  </Badge>
                </div>
                <p className="text-foreground font-medium">{action.description}</p>
                {action.data && Object.keys(action.data).length > 0 && (
                  <div className="mt-3 text-sm">
                    <p className="text-muted-foreground mb-1">Details:</p>
                    <pre className="bg-background rounded p-2 text-xs overflow-x-auto">
                      {JSON.stringify(action.data, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                This action will be logged for audit purposes. Are you sure you want to proceed?
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel data-testid="button-cancel-action">Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault();
              executeAction.mutate();
            }}
            disabled={executeAction.isPending}
            className="bg-primary"
            data-testid="button-confirm-action"
          >
            {executeAction.isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <CheckCircle className="h-4 w-4 mr-2" />
                Confirm & Execute
              </>
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
