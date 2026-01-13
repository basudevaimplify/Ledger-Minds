import { useQuery } from "@tanstack/react-query";
import { Calendar, CheckCircle, Clock, AlertTriangle, Lock, Plus, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Checkbox } from "@/components/ui/checkbox";
import type { CloseCycle, CloseTask } from "@shared/schema";

interface CloseTaskWithDetails extends CloseTask {
  evidenceCount?: number;
}

function TaskItem({ task }: { task: CloseTaskWithDetails }) {
  const getStatusIcon = () => {
    switch (task.status) {
      case "completed": return <CheckCircle className="h-4 w-4 text-green-500" />;
      case "in_progress": return <Clock className="h-4 w-4 text-primary" />;
      case "blocked": return <AlertTriangle className="h-4 w-4 text-destructive" />;
      default: return <div className="h-4 w-4 rounded-full border-2 border-muted-foreground" />;
    }
  };

  return (
    <div className={`flex items-center gap-4 p-4 border-b border-border last:border-0 ${task.status === "completed" ? "opacity-60" : ""}`}>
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
        </div>
        {task.description && (
          <p className="text-sm text-muted-foreground">{task.description}</p>
        )}
        <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
          {task.dueDate && (
            <span>Due: {new Date(task.dueDate).toLocaleDateString()}</span>
          )}
          {task.evidenceCount !== undefined && task.evidenceCount > 0 && (
            <Badge variant="outline" className="text-xs">
              {task.evidenceCount} evidence files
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
        <Button variant="ghost" size="icon">
          <Upload className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

export default function PeriodClose() {
  const { data: cycles = [], isLoading: cyclesLoading } = useQuery<CloseCycle[]>({
    queryKey: ["/api/close-cycles"],
  });

  const { data: tasks = [], isLoading: tasksLoading } = useQuery<CloseTaskWithDetails[]>({
    queryKey: ["/api/close-tasks"],
  });

  const activeCycle = cycles.find((c) => c.status !== "closed");
  const cycleTasks = tasks.filter((t) => t.cycleId === activeCycle?.id);
  const completedTasks = cycleTasks.filter((t) => t.status === "completed").length;
  const blockedTasks = cycleTasks.filter((t) => t.status === "blocked").length;
  const progress = cycleTasks.length > 0 ? Math.round((completedTasks / cycleTasks.length) * 100) : 0;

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
        <Button data-testid="button-new-cycle">
          <Plus className="h-4 w-4 mr-2" />
          New Close Cycle
        </Button>
      </div>

      {activeCycle ? (
        <>
          <Card className={`${progress === 100 ? "border-green-500/30" : blockedTasks > 0 ? "border-destructive/30" : ""}`}>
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
                    <Button data-testid="button-close-period">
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
                cycleTasks.map((task) => <TaskItem key={task.id} task={task} />)
              )}
            </CardContent>
          </Card>
        </>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Calendar className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground mb-4">No active close cycle</p>
            <Button data-testid="button-create-cycle">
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
    </div>
  );
}
