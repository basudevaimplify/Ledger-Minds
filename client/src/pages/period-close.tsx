import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Calendar, CheckCircle, Clock, AlertTriangle, Lock, Plus, Upload, AlertCircle as AlertIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { CloseCycleDialog } from "@/components/close-cycle-dialog";
import { EvidenceUploadDialog } from "@/components/evidence-upload-dialog";
import type { CloseCycle, CloseTask } from "@shared/schema";

interface CloseTaskWithDetails extends CloseTask {
  evidenceCount?: number;
}

interface ReadinessData {
  cycleId: number;
  cycleName: string;
  status: string;
  progress: number;
  total: number;
  completed: number;
  inProgress: number;
  pending: number;
  blocked: number;
  overdueTasks: Array<{ id: number; name: string; dueDate: Date }>;
  blockers: Array<{ id: number; name: string; reason: string }>;
  isReady: boolean;
}

function TaskItem({ task, onUpload }: { task: CloseTaskWithDetails; onUpload: (task: CloseTask) => void }) {
  const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== "completed";

  return (
    <div 
      className={`flex items-center gap-4 p-4 border-b border-border last:border-0 ${task.status === "completed" ? "opacity-60" : ""} ${isOverdue ? "bg-destructive/5" : ""}`}
      data-testid={`task-item-${task.id}`}
    >
      <Checkbox checked={task.status === "completed"} disabled className="h-5 w-5" />
      <div className="flex-1">
        <div className="flex items-center gap-2 mb-1">
          <span className={`font-medium ${task.status === "completed" ? "line-through" : ""}`}>
            {task.name}
          </span>
          <Badge variant={
            task.status === "completed" ? "default" :
            task.status === "in_progress" ? "secondary" :
            task.status === "blocked" ? "destructive" :
            "outline"
          }>
            {task.status.replace("_", " ")}
          </Badge>
          {isOverdue && (
            <Badge variant="destructive" className="text-xs">
              <AlertTriangle className="h-3 w-3 mr-1" />
              Overdue
            </Badge>
          )}
        </div>
        {task.description && (
          <p className="text-sm text-muted-foreground">{task.description}</p>
        )}
        <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
          {task.dueDate && (
            <span className={isOverdue ? "text-destructive font-medium" : ""}>
              Due: {new Date(task.dueDate).toLocaleDateString()}
            </span>
          )}
          {task.evidenceCount !== undefined && task.evidenceCount > 0 && (
            <Badge variant="outline" className="text-xs">
              {task.evidenceCount} evidence
            </Badge>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2">
        {task.assigneeId && (
          <Avatar className="h-7 w-7">
            <AvatarFallback className="text-xs bg-primary text-primary-foreground">
              {task.assigneeId.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
        )}
        <Button 
          variant="ghost" 
          size="icon" 
          onClick={() => onUpload(task)}
          data-testid={`button-upload-${task.id}`}
        >
          <Upload className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

export default function PeriodClose() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [evidenceDialogOpen, setEvidenceDialogOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<CloseTask | null>(null);

  const { data: cycles = [], isLoading: cyclesLoading } = useQuery<CloseCycle[]>({
    queryKey: ["/api/close-cycles"],
  });

  const { data: tasks = [], isLoading: tasksLoading } = useQuery<CloseTaskWithDetails[]>({
    queryKey: ["/api/close-tasks"],
  });

  const activeCycle = cycles.find((c) => c.status !== "closed");
  
  const { data: readiness } = useQuery<ReadinessData>({
    queryKey: ["/api/close-cycles", activeCycle?.id, "readiness"],
    enabled: !!activeCycle?.id,
  });

  const closePeriodMutation = useMutation({
    mutationFn: async (cycleId: number) => {
      return apiRequest("PATCH", `/api/close-cycles/${cycleId}`, { status: "closed" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/close-cycles"] });
      toast({ title: "Period closed", description: "The period has been locked successfully." });
    },
    onError: (error: Error) => {
      let message = "Failed to close period.";
      try {
        const errorText = error.message;
        if (errorText.includes("not all tasks")) {
          message = "Cannot close period: complete all tasks first";
        } else {
          const jsonMatch = errorText.match(/\{.*\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            message = parsed.message || message;
          }
        }
      } catch {
        // Use default message
      }
      toast({ title: "Error", description: message, variant: "destructive" });
    },
  });

  const cycleTasks = tasks.filter((t) => t.cycleId === activeCycle?.id);
  const completedTasks = cycleTasks.filter((t) => t.status === "completed").length;
  const blockedTasks = cycleTasks.filter((t) => t.status === "blocked").length;
  const progress = cycleTasks.length > 0 ? Math.round((completedTasks / cycleTasks.length) * 100) : 0;

  const handleUploadClick = (task: CloseTask) => {
    setSelectedTask(task);
    setEvidenceDialogOpen(true);
  };

  if (cyclesLoading || tasksLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6" data-testid="page-period-close">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Period Close</h1>
          <p className="text-muted-foreground">Monthly and quarterly close checklists</p>
        </div>
        <Button onClick={() => setCreateDialogOpen(true)} data-testid="button-new-cycle">
          <Plus className="h-4 w-4 mr-2" />
          New Close Cycle
        </Button>
      </div>

      {activeCycle ? (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            <Card className={`md:col-span-2 ${progress === 100 ? "border-green-500/30" : blockedTasks > 0 ? "border-destructive/30" : ""}`}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg">{activeCycle.name}</CardTitle>
                    <p className="text-sm text-muted-foreground mt-1">
                      {new Date(activeCycle.periodStart).toLocaleDateString()} - {new Date(activeCycle.periodEnd).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <Badge variant={activeCycle.status === "closed" ? "default" : "secondary"} className="text-sm">
                      {activeCycle.status === "closed" ? (
                        <><Lock className="h-3 w-3 mr-1" /> Closed</>
                      ) : (
                        <><Clock className="h-3 w-3 mr-1" /> {activeCycle.status.replace("_", " ")}</>
                      )}
                    </Badge>
                    {progress === 100 && activeCycle.status !== "closed" && (
                      <Button 
                        onClick={() => closePeriodMutation.mutate(activeCycle.id)}
                        disabled={closePeriodMutation.isPending}
                        data-testid="button-close-period"
                      >
                        <Lock className="h-4 w-4 mr-2" />
                        Close Period
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span>Progress</span>
                    <span className="font-medium">{completedTasks} / {cycleTasks.length} tasks</span>
                  </div>
                  <Progress 
                    value={progress} 
                    className={`h-3 ${progress === 100 ? "[&>div]:bg-green-500" : ""}`} 
                  />
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <CheckCircle className="h-4 w-4 text-green-500" />
                      {completedTasks} completed
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="h-4 w-4 text-amber-500" />
                      {cycleTasks.length - completedTasks - blockedTasks} pending
                    </span>
                    {blockedTasks > 0 && (
                      <span className="flex items-center gap-1">
                        <AlertTriangle className="h-4 w-4 text-destructive" />
                        {blockedTasks} blocked
                      </span>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className={readiness?.isReady ? "border-green-500/30" : readiness?.blockers?.length ? "border-destructive/30" : ""}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-medium flex items-center gap-2">
                  {readiness?.isReady ? (
                    <CheckCircle className="h-5 w-5 text-green-500" />
                  ) : (
                    <AlertIcon className="h-5 w-5 text-amber-500" />
                  )}
                  Close Readiness
                </CardTitle>
              </CardHeader>
              <CardContent>
                {readiness?.isReady ? (
                  <div className="text-center py-4">
                    <p className="text-green-600 font-medium">Ready to Close!</p>
                    <p className="text-sm text-muted-foreground mt-1">All tasks completed</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {readiness?.overdueTasks && readiness.overdueTasks.length > 0 && (
                      <div>
                        <p className="text-sm font-medium text-destructive flex items-center gap-1">
                          <AlertTriangle className="h-4 w-4" />
                          {readiness.overdueTasks.length} Overdue
                        </p>
                        <ul className="mt-1 text-xs text-muted-foreground space-y-1">
                          {readiness.overdueTasks.slice(0, 3).map(t => (
                            <li key={t.id}>• {t.name}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {readiness?.blockers && readiness.blockers.length > 0 && (
                      <div>
                        <p className="text-sm font-medium text-destructive flex items-center gap-1">
                          <AlertTriangle className="h-4 w-4" />
                          {readiness.blockers.length} Blocked
                        </p>
                        <ul className="mt-1 text-xs text-muted-foreground space-y-1">
                          {readiness.blockers.map(b => (
                            <li key={b.id}>• {b.name}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {readiness && (
                      <div className="pt-2 border-t text-xs text-muted-foreground">
                        <p>{readiness.pending} pending • {readiness.inProgress} in progress</p>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base font-medium">Close Checklist</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {cycleTasks.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Calendar className="h-12 w-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No tasks in this close cycle</p>
                </div>
              ) : (
                cycleTasks.map((task) => (
                  <TaskItem key={task.id} task={task} onUpload={handleUploadClick} />
                ))
              )}
            </CardContent>
          </Card>
        </>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Calendar className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground mb-4">No active close cycle</p>
            <Button onClick={() => setCreateDialogOpen(true)} data-testid="button-create-cycle">
              <Plus className="h-4 w-4 mr-2" />
              Create Close Cycle
            </Button>
          </CardContent>
        </Card>
      )}

      {cycles.filter((c) => c.status === "closed").length > 0 && (
        <div>
          <h2 className="text-lg font-medium mb-4">Closed Periods</h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {cycles
              .filter((c) => c.status === "closed")
              .map((cycle) => (
                <Card key={cycle.id} className="hover-elevate opacity-75">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-medium">{cycle.name}</span>
                      <Badge variant="default">
                        <Lock className="h-3 w-3 mr-1" /> Closed
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Closed on {cycle.closedAt && new Date(cycle.closedAt).toLocaleDateString()}
                    </p>
                  </CardContent>
                </Card>
              ))}
          </div>
        </div>
      )}

      <CloseCycleDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />

      <EvidenceUploadDialog
        open={evidenceDialogOpen}
        onOpenChange={setEvidenceDialogOpen}
        task={selectedTask}
      />
    </div>
  );
}
