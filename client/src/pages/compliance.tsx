import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  Calendar, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  Plus, 
  FileText, 
  ChevronLeft, 
  ChevronRight, 
  Bell,
  Filter,
  MoreHorizontal,
  Upload,
  PlayCircle
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { ComplianceItemDialog } from "@/components/compliance-item-dialog";
import { ComplianceEvidenceDialog } from "@/components/compliance-evidence-dialog";
import type { ComplianceItem, ComplianceCategory } from "@shared/schema";

interface ComplianceStats {
  total: number;
  completed: number;
  overdue: number;
  dueSoon: number;
  pending: number;
  inProgress: number;
  completionRate: number;
  upcomingItems: ComplianceItem[];
}

interface ComplianceItemWithCategory extends ComplianceItem {
  category?: ComplianceCategory | null;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const filingTypeLabels: Record<string, string> = {
  tax_filing: "Tax Filing",
  regulatory_report: "Regulatory Report",
  license_renewal: "License Renewal",
  audit: "Audit",
  insurance: "Insurance",
  contract: "Contract",
  other: "Other",
};

const priorityColors: Record<string, string> = {
  low: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
  medium: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
  high: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  critical: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
};

function getStatusBadge(item: ComplianceItem) {
  const now = new Date();
  const dueDate = new Date(item.dueDate);
  
  if (item.status === "completed") {
    return <Badge variant="default" className="gap-1"><CheckCircle2 className="h-3 w-3" />Completed</Badge>;
  }
  
  if (dueDate < now) {
    return <Badge variant="destructive" className="gap-1"><AlertTriangle className="h-3 w-3" />Overdue</Badge>;
  }
  
  const daysUntilDue = Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  
  if (daysUntilDue <= (item.reminderDays ?? 7)) {
    return <Badge variant="secondary" className="gap-1 bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"><Bell className="h-3 w-3" />Due Soon</Badge>;
  }
  
  if (item.status === "in_progress") {
    return <Badge variant="secondary" className="gap-1"><PlayCircle className="h-3 w-3" />In Progress</Badge>;
  }
  
  return <Badge variant="outline" className="gap-1"><Clock className="h-3 w-3" />Pending</Badge>;
}

function ComplianceItemRow({ 
  item, 
  onEdit, 
  onUploadEvidence,
  onStatusChange 
}: { 
  item: ComplianceItemWithCategory;
  onEdit: (item: ComplianceItem) => void;
  onUploadEvidence: (item: ComplianceItem) => void;
  onStatusChange: (item: ComplianceItem, status: string) => void;
}) {
  const now = new Date();
  const dueDate = new Date(item.dueDate);
  const isOverdue = item.status !== "completed" && dueDate < now;
  const daysUntilDue = Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  const isEscalation = item.status !== "completed" && daysUntilDue <= (item.escalationDays ?? 3) && daysUntilDue > 0;
  
  return (
    <div 
      className={`flex items-center gap-4 p-4 border-b border-border last:border-0 ${
        item.status === "completed" ? "opacity-60" : ""
      } ${isOverdue ? "bg-destructive/5" : isEscalation ? "bg-amber-500/5" : ""}`}
      data-testid={`compliance-item-${item.id}`}
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <span className={`font-medium ${item.status === "completed" ? "line-through" : ""}`}>
            {item.name}
          </span>
          {getStatusBadge(item)}
          <Badge variant="outline" className={`text-xs ${priorityColors[item.priority ?? "medium"]}`}>
            {item.priority}
          </Badge>
          {isEscalation && (
            <Badge variant="destructive" className="text-xs gap-1">
              <AlertTriangle className="h-3 w-3" />
              Escalation
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-3 text-sm text-muted-foreground flex-wrap">
          <span>{filingTypeLabels[item.filingType] || item.filingType}</span>
          {item.category && (
            <Badge 
              variant="outline" 
              className="text-xs"
              style={{ 
                borderColor: item.category.color || undefined,
                color: item.category.color || undefined 
              }}
            >
              {item.category.name}
            </Badge>
          )}
          <span className={isOverdue ? "text-destructive font-medium" : ""}>
            Due: {dueDate.toLocaleDateString()}
          </span>
          {item.frequency !== "one_time" && (
            <span className="capitalize">{item.frequency}</span>
          )}
        </div>
      </div>
      
      <div className="flex items-center gap-2">
        {item.assigneeId && (
          <Avatar className="h-7 w-7">
            <AvatarFallback className="text-xs bg-primary text-primary-foreground">
              {item.assigneeId.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
        )}
        
        <Button 
          variant="ghost" 
          size="icon" 
          onClick={() => onUploadEvidence(item)}
          data-testid={`button-evidence-${item.id}`}
        >
          <Upload className="h-4 w-4" />
        </Button>
        
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" data-testid={`button-menu-${item.id}`}>
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => onEdit(item)} data-testid={`menu-edit-${item.id}`}>
              Edit
            </DropdownMenuItem>
            {item.status === "pending" && (
              <DropdownMenuItem onClick={() => onStatusChange(item, "in_progress")} data-testid={`menu-start-${item.id}`}>
                Start Working
              </DropdownMenuItem>
            )}
            {item.status !== "completed" && (
              <DropdownMenuItem onClick={() => onStatusChange(item, "completed")} data-testid={`menu-complete-${item.id}`}>
                Mark Complete
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

function CalendarView({ 
  items, 
  month, 
  year,
  onMonthChange 
}: { 
  items: ComplianceItemWithCategory[];
  month: number;
  year: number;
  onMonthChange: (month: number, year: number) => void;
}) {
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const daysInMonth = lastDay.getDate();
  const startDay = firstDay.getDay();
  
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  const itemsByDate = items.reduce((acc, item) => {
    const date = new Date(item.dueDate);
    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {} as Record<string, ComplianceItemWithCategory[]>);
  
  const handlePrevMonth = () => {
    if (month === 0) {
      onMonthChange(11, year - 1);
    } else {
      onMonthChange(month - 1, year);
    }
  };
  
  const handleNextMonth = () => {
    if (month === 11) {
      onMonthChange(0, year + 1);
    } else {
      onMonthChange(month + 1, year);
    }
  };
  
  const cells = [];
  for (let i = 0; i < startDay; i++) {
    cells.push(<div key={`empty-${i}`} className="h-24 border border-border/50 bg-muted/20" />);
  }
  
  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(year, month, day);
    const key = `${year}-${month}-${day}`;
    const dayItems = itemsByDate[key] || [];
    const isToday = date.getTime() === today.getTime();
    
    cells.push(
      <div 
        key={day} 
        className={`h-24 border border-border/50 p-1 overflow-hidden ${isToday ? "bg-primary/5 border-primary/30" : ""}`}
        data-testid={`calendar-day-${day}`}
      >
        <div className={`text-sm font-medium mb-1 ${isToday ? "text-primary" : "text-muted-foreground"}`}>
          {day}
        </div>
        <div className="space-y-1">
          {dayItems.slice(0, 2).map(item => (
            <div 
              key={item.id}
              className={`text-xs p-1 rounded truncate ${
                item.status === "completed" 
                  ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300" 
                  : date < today
                    ? "bg-destructive/10 text-destructive"
                    : "bg-primary/10 text-primary"
              }`}
              title={item.name}
            >
              {item.name}
            </div>
          ))}
          {dayItems.length > 2 && (
            <div className="text-xs text-muted-foreground px-1">
              +{dayItems.length - 2} more
            </div>
          )}
        </div>
      </div>
    );
  }
  
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Button variant="outline" size="icon" onClick={handlePrevMonth} data-testid="button-prev-month">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="font-semibold text-lg">{MONTHS[month]} {year}</span>
        <Button variant="outline" size="icon" onClick={handleNextMonth} data-testid="button-next-month">
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
      
      <div className="grid grid-cols-7 gap-0">
        {DAYS.map(day => (
          <div key={day} className="text-center text-sm font-medium text-muted-foreground py-2 border-b border-border">
            {day}
          </div>
        ))}
        {cells}
      </div>
    </div>
  );
}

export default function Compliance() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState<ComplianceItem | null>(null);
  const [evidenceDialogOpen, setEvidenceDialogOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ComplianceItem | null>(null);
  const [activeTab, setActiveTab] = useState("all");
  const [calendarMonth, setCalendarMonth] = useState(new Date().getMonth());
  const [calendarYear, setCalendarYear] = useState(new Date().getFullYear());
  
  const { data: stats, isLoading: statsLoading } = useQuery<ComplianceStats>({
    queryKey: ["/api/compliance/stats"],
  });
  
  const { data: items = [], isLoading: itemsLoading } = useQuery<ComplianceItemWithCategory[]>({
    queryKey: ["/api/compliance/calendar"],
  });
  
  const { data: categories = [] } = useQuery<ComplianceCategory[]>({
    queryKey: ["/api/compliance/categories"],
  });
  
  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      return apiRequest("PATCH", `/api/compliance/items/${id}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/compliance"] });
      toast({ title: "Status updated" });
    },
    onError: () => {
      toast({ title: "Failed to update status", variant: "destructive" });
    },
  });
  
  const handleStatusChange = (item: ComplianceItem, status: string) => {
    updateStatusMutation.mutate({ id: item.id, status });
  };
  
  const handleUploadEvidence = (item: ComplianceItem) => {
    setSelectedItem(item);
    setEvidenceDialogOpen(true);
  };
  
  const handleEdit = (item: ComplianceItem) => {
    setEditItem(item);
    setCreateDialogOpen(true);
  };
  
  const now = new Date();
  
  const filteredItems = items.filter(item => {
    const dueDate = new Date(item.dueDate);
    const isOverdue = item.status !== "completed" && dueDate < now;
    const daysUntilDue = Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    const isDueSoon = item.status !== "completed" && daysUntilDue >= 0 && daysUntilDue <= 7;
    
    switch (activeTab) {
      case "overdue":
        return isOverdue;
      case "due-soon":
        return isDueSoon;
      case "completed":
        return item.status === "completed";
      case "in-progress":
        return item.status === "in_progress";
      default:
        return true;
    }
  });
  
  if (statsLoading || itemsLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid gap-4 md:grid-cols-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }
  
  return (
    <div className="p-6 space-y-6" data-testid="page-compliance">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold">Compliance Tracker</h1>
          <p className="text-muted-foreground">Monitor filings, renewals, and regulatory deadlines</p>
        </div>
        <Button onClick={() => { setEditItem(null); setCreateDialogOpen(true); }} data-testid="button-new-item">
          <Plus className="h-4 w-4 mr-2" />
          New Filing
        </Button>
      </div>
      
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Items</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">{stats?.total || 0}</div>
            <p className="text-xs text-muted-foreground">
              {stats?.completionRate || 0}% completion rate
            </p>
          </CardContent>
        </Card>
        
        <Card className={stats?.overdue && stats.overdue > 0 ? "border-destructive/30" : ""}>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Overdue</CardTitle>
            <AlertTriangle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono text-destructive">{stats?.overdue || 0}</div>
            <p className="text-xs text-muted-foreground">
              Requires immediate attention
            </p>
          </CardContent>
        </Card>
        
        <Card className={stats?.dueSoon && stats.dueSoon > 0 ? "border-amber-500/30" : ""}>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Due Soon</CardTitle>
            <Bell className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono text-amber-600">{stats?.dueSoon || 0}</div>
            <p className="text-xs text-muted-foreground">
              Within next 7 days
            </p>
          </CardContent>
        </Card>
        
        <Card className={(stats?.completed === stats?.total && (stats?.total ?? 0) > 0) ? "border-green-500/30" : ""}>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono text-green-600">{stats?.completed || 0}</div>
            <p className="text-xs text-muted-foreground">
              Out of {stats?.total || 0} items
            </p>
          </CardContent>
        </Card>
      </div>
      
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <div className="flex items-center justify-between gap-4 flex-wrap mb-4">
          <TabsList>
            <TabsTrigger value="all" data-testid="tab-all">All ({items.length})</TabsTrigger>
            <TabsTrigger value="overdue" data-testid="tab-overdue">
              Overdue ({stats?.overdue || 0})
            </TabsTrigger>
            <TabsTrigger value="due-soon" data-testid="tab-due-soon">
              Due Soon ({stats?.dueSoon || 0})
            </TabsTrigger>
            <TabsTrigger value="in-progress" data-testid="tab-in-progress">
              In Progress ({stats?.inProgress || 0})
            </TabsTrigger>
            <TabsTrigger value="completed" data-testid="tab-completed">
              Completed ({stats?.completed || 0})
            </TabsTrigger>
            <TabsTrigger value="calendar" data-testid="tab-calendar">
              <Calendar className="h-4 w-4 mr-1" />
              Calendar
            </TabsTrigger>
          </TabsList>
        </div>
        
        <TabsContent value="all" className="mt-0">
          <Card>
            <CardContent className="p-0">
              {filteredItems.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground">
                  <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No compliance items found</p>
                  <Button variant="outline" className="mt-4" onClick={() => setCreateDialogOpen(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add First Item
                  </Button>
                </div>
              ) : (
                filteredItems.map(item => (
                  <ComplianceItemRow
                    key={item.id}
                    item={item}
                    onEdit={handleEdit}
                    onUploadEvidence={handleUploadEvidence}
                    onStatusChange={handleStatusChange}
                  />
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="overdue" className="mt-0">
          <Card>
            <CardContent className="p-0">
              {filteredItems.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground">
                  <CheckCircle2 className="h-12 w-12 mx-auto mb-4 text-green-500 opacity-50" />
                  <p>No overdue items</p>
                </div>
              ) : (
                filteredItems.map(item => (
                  <ComplianceItemRow
                    key={item.id}
                    item={item}
                    onEdit={handleEdit}
                    onUploadEvidence={handleUploadEvidence}
                    onStatusChange={handleStatusChange}
                  />
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="due-soon" className="mt-0">
          <Card>
            <CardContent className="p-0">
              {filteredItems.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground">
                  <Clock className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No items due soon</p>
                </div>
              ) : (
                filteredItems.map(item => (
                  <ComplianceItemRow
                    key={item.id}
                    item={item}
                    onEdit={handleEdit}
                    onUploadEvidence={handleUploadEvidence}
                    onStatusChange={handleStatusChange}
                  />
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="in-progress" className="mt-0">
          <Card>
            <CardContent className="p-0">
              {filteredItems.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground">
                  <Clock className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No items in progress</p>
                </div>
              ) : (
                filteredItems.map(item => (
                  <ComplianceItemRow
                    key={item.id}
                    item={item}
                    onEdit={handleEdit}
                    onUploadEvidence={handleUploadEvidence}
                    onStatusChange={handleStatusChange}
                  />
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="completed" className="mt-0">
          <Card>
            <CardContent className="p-0">
              {filteredItems.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground">
                  <Clock className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No completed items</p>
                </div>
              ) : (
                filteredItems.map(item => (
                  <ComplianceItemRow
                    key={item.id}
                    item={item}
                    onEdit={handleEdit}
                    onUploadEvidence={handleUploadEvidence}
                    onStatusChange={handleStatusChange}
                  />
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="calendar" className="mt-0">
          <Card>
            <CardContent className="p-4">
              <CalendarView 
                items={items}
                month={calendarMonth}
                year={calendarYear}
                onMonthChange={(m, y) => { setCalendarMonth(m); setCalendarYear(y); }}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      
      <ComplianceItemDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        item={editItem}
        categories={categories}
      />
      
      <ComplianceEvidenceDialog
        open={evidenceDialogOpen}
        onOpenChange={setEvidenceDialogOpen}
        item={selectedItem}
      />
    </div>
  );
}
