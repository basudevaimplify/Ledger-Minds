import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, PiggyBank, TrendingUp, TrendingDown, AlertTriangle, MessageSquare, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { Budget } from "@shared/schema";

function BudgetProgressCard({ 
  budget, 
  onCommentaryUpdate 
}: { 
  budget: Budget; 
  onCommentaryUpdate: (id: number, commentary: string) => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [commentary, setCommentary] = useState(budget.varianceCommentary || "");
  
  const budgetAmount = Number(budget.budgetAmount);
  const actualAmount = Number(budget.actualAmount || 0);
  const percentage = Math.min((actualAmount / budgetAmount) * 100, 100);
  const variance = actualAmount - budgetAmount;
  const isOverBudget = actualAmount > budgetAmount;
  const isNearLimit = percentage >= 80 && percentage < 100;

  const handleSave = () => {
    onCommentaryUpdate(budget.id, commentary);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setCommentary(budget.varianceCommentary || "");
    setIsEditing(false);
  };

  return (
    <Card 
      className={`hover-elevate ${isOverBudget ? "border-destructive/30" : isNearLimit ? "border-amber-500/30" : ""}`}
      data-testid={`card-budget-${budget.id}`}
    >
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-medium">{budget.name}</CardTitle>
          <Badge variant={budget.status === "active" ? "default" : "secondary"}>
            {budget.status}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground">
          {new Date(budget.periodStart).toLocaleDateString()} - {new Date(budget.periodEnd).toLocaleDateString()}
        </p>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <div className="flex justify-between items-end">
            <div>
              <p className="text-xs text-muted-foreground">Actual</p>
              <p className="text-xl font-bold font-mono">${actualAmount.toLocaleString()}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Budget</p>
              <p className="text-lg font-mono">${budgetAmount.toLocaleString()}</p>
            </div>
          </div>
          <Progress 
            value={percentage} 
            className={`h-2 ${isOverBudget ? "[&>div]:bg-destructive" : isNearLimit ? "[&>div]:bg-amber-500" : ""}`} 
          />
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">{Math.round(percentage)}% utilized</span>
            <div className={`flex items-center text-sm ${isOverBudget ? "text-destructive" : "text-green-600 dark:text-green-400"}`}>
              {isOverBudget ? (
                <>
                  <TrendingUp className="h-3 w-3 mr-1" />
                  ${Math.abs(variance).toLocaleString()} over
                </>
              ) : (
                <>
                  <TrendingDown className="h-3 w-3 mr-1" />
                  ${Math.abs(variance).toLocaleString()} under
                </>
              )}
            </div>
          </div>
          {isNearLimit && !isOverBudget && (
            <div className="flex items-center gap-1 text-xs text-amber-600">
              <AlertTriangle className="h-3 w-3" />
              Approaching budget limit
            </div>
          )}
          
          <div className="pt-2 border-t border-border">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                <MessageSquare className="h-3 w-3" />
                Variance Commentary
              </span>
              {!isEditing && (
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="h-6 text-xs"
                  onClick={() => setIsEditing(true)}
                  data-testid={`button-edit-commentary-${budget.id}`}
                >
                  {budget.varianceCommentary ? "Edit" : "Add"}
                </Button>
              )}
            </div>
            {isEditing ? (
              <div className="space-y-2">
                <Textarea
                  value={commentary}
                  onChange={(e) => setCommentary(e.target.value)}
                  placeholder="Explain variance from budget..."
                  className="text-sm min-h-[80px]"
                  data-testid={`input-commentary-${budget.id}`}
                />
                <div className="flex gap-2">
                  <Button 
                    size="sm" 
                    onClick={handleSave}
                    data-testid={`button-save-commentary-${budget.id}`}
                  >
                    <Save className="h-3 w-3 mr-1" />
                    Save
                  </Button>
                  <Button 
                    size="sm" 
                    variant="outline" 
                    onClick={handleCancel}
                    data-testid={`button-cancel-commentary-${budget.id}`}
                  >
                    <X className="h-3 w-3 mr-1" />
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {budget.varianceCommentary || "No commentary added yet."}
              </p>
            )}
            {budget.commentaryUpdatedAt && (
              <p className="text-xs text-muted-foreground mt-1">
                Updated {new Date(budget.commentaryUpdatedAt).toLocaleDateString()}
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Budgets() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const { data: budgets = [], isLoading } = useQuery<Budget[]>({
    queryKey: ["/api/budgets"],
  });

  const updateCommentaryMutation = useMutation({
    mutationFn: async ({ id, varianceCommentary }: { id: number; varianceCommentary: string }) =>
      apiRequest("PATCH", `/api/budgets/${id}/commentary`, { varianceCommentary }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/budgets"] });
      toast({ title: "Commentary saved", description: "Variance commentary has been updated." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to save commentary", variant: "destructive" });
    },
  });

  const handleCommentaryUpdate = (id: number, commentary: string) => {
    updateCommentaryMutation.mutate({ id, varianceCommentary: commentary });
  };

  const totalBudget = budgets.reduce((sum, b) => sum + Number(b.budgetAmount), 0);
  const totalActual = budgets.reduce((sum, b) => sum + Number(b.actualAmount || 0), 0);
  const overBudgetCount = budgets.filter((b) => Number(b.actualAmount || 0) > Number(b.budgetAmount)).length;
  const nearLimitCount = budgets.filter((b) => {
    const pct = (Number(b.actualAmount || 0) / Number(b.budgetAmount)) * 100;
    return pct >= 80 && pct < 100;
  }).length;

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24" />)}
        </div>
        <div className="grid grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} className="h-48" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6" data-testid="page-budgets">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Budget Management</h1>
          <p className="text-muted-foreground">Track and manage department budgets with variance commentary</p>
        </div>
        <Button data-testid="button-new-budget">
          <Plus className="h-4 w-4 mr-2" />
          New Budget
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="hover-elevate">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Budget</CardTitle>
            <PiggyBank className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold font-mono">${totalBudget.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card className="hover-elevate">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Spent</CardTitle>
            <TrendingUp className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold font-mono">${totalActual.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">{totalBudget > 0 ? Math.round((totalActual / totalBudget) * 100) : 0}% of total</p>
          </CardContent>
        </Card>
        <Card className={`hover-elevate ${overBudgetCount > 0 ? "border-destructive/30" : ""}`}>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Over Budget</CardTitle>
            <AlertTriangle className={`h-4 w-4 ${overBudgetCount > 0 ? "text-destructive" : "text-muted-foreground"}`} />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{overBudgetCount}</p>
            <p className="text-xs text-muted-foreground">departments</p>
          </CardContent>
        </Card>
        <Card className={`hover-elevate ${nearLimitCount > 0 ? "border-amber-500/30" : ""}`}>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Near Limit</CardTitle>
            <AlertTriangle className={`h-4 w-4 ${nearLimitCount > 0 ? "text-amber-500" : "text-muted-foreground"}`} />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{nearLimitCount}</p>
            <p className="text-xs text-muted-foreground">above 80%</p>
          </CardContent>
        </Card>
      </div>

      <div>
        <h2 className="text-lg font-medium mb-4">Active Budgets</h2>
        {budgets.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <PiggyBank className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No budgets found. Create your first budget to get started.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {budgets.map((budget) => (
              <BudgetProgressCard 
                key={budget.id} 
                budget={budget} 
                onCommentaryUpdate={handleCommentaryUpdate}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
