import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle, XCircle, Clock, FileText, Receipt, BookOpen, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { ApprovalRequest } from "@shared/schema";

function ApprovalCard({ request, onApprove, onReject }: { 
  request: ApprovalRequest; 
  onApprove: () => void; 
  onReject: () => void;
}) {
  const getIcon = () => {
    switch (request.entityType) {
      case "invoice": return <FileText className="h-5 w-5" />;
      case "vendor_bill": return <Receipt className="h-5 w-5" />;
      case "journal": return <BookOpen className="h-5 w-5" />;
      case "payment": return <CreditCard className="h-5 w-5" />;
      default: return <FileText className="h-5 w-5" />;
    }
  };

  return (
    <Card className="hover-elevate">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center text-primary flex-shrink-0">
              {getIcon()}
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="font-medium capitalize">{request.entityType.replace("_", " ")}</span>
                <Badge variant="outline">#{request.entityId}</Badge>
              </div>
              {request.amount && (
                <p className="text-lg font-semibold font-mono">
                  ${Number(request.amount).toLocaleString()}
                </p>
              )}
              <p className="text-sm text-muted-foreground">
                Requested by User {request.requestedBy}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {new Date(request.requestedAt).toLocaleString()}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={onReject}
              data-testid={`button-reject-${request.id}`}
            >
              <XCircle className="h-4 w-4 mr-1" />
              Reject
            </Button>
            <Button
              size="sm"
              onClick={onApprove}
              data-testid={`button-approve-${request.id}`}
            >
              <CheckCircle className="h-4 w-4 mr-1" />
              Approve
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Approvals() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: requests = [], isLoading } = useQuery<ApprovalRequest[]>({
    queryKey: ["/api/approvals"],
  });

  const approveMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("POST", `/api/approvals/${id}/approve`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/approvals"] });
      toast({ title: "Approved", description: "Request has been approved." });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("POST", `/api/approvals/${id}/reject`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/approvals"] });
      toast({ title: "Rejected", description: "Request has been rejected." });
    },
  });

  const pendingRequests = requests.filter((r) => r.status === "pending");
  const approvedRequests = requests.filter((r) => r.status === "approved");
  const rejectedRequests = requests.filter((r) => r.status === "rejected");

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="space-y-4">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6" data-testid="page-approvals">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Approvals</h1>
          <p className="text-muted-foreground">Review and approve pending requests</p>
        </div>
        <Badge variant="outline" className="text-lg px-4 py-2">
          <Clock className="h-4 w-4 mr-2" />
          {pendingRequests.length} Pending
        </Badge>
      </div>

      <Tabs defaultValue="pending">
        <TabsList>
          <TabsTrigger value="pending">Pending ({pendingRequests.length})</TabsTrigger>
          <TabsTrigger value="approved">Approved ({approvedRequests.length})</TabsTrigger>
          <TabsTrigger value="rejected">Rejected ({rejectedRequests.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="pending" className="mt-4">
          {pendingRequests.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <CheckCircle className="h-12 w-12 text-green-500 mb-4" />
                <p className="text-muted-foreground">No pending approvals</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {pendingRequests.map((request) => (
                <ApprovalCard
                  key={request.id}
                  request={request}
                  onApprove={() => approveMutation.mutate(request.id)}
                  onReject={() => rejectMutation.mutate(request.id)}
                />
              ))}
            </div>
          )}
        </TabsContent>
        <TabsContent value="approved" className="mt-4">
          {approvedRequests.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <p className="text-muted-foreground">No approved requests</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {approvedRequests.map((request) => (
                <Card key={request.id} className="opacity-75">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Badge variant="default">Approved</Badge>
                        <span className="capitalize">{request.entityType.replace("_", " ")} #{request.entityId}</span>
                        {request.amount && (
                          <span className="font-mono">${Number(request.amount).toLocaleString()}</span>
                        )}
                      </div>
                      <span className="text-sm text-muted-foreground">
                        {request.approvedAt && new Date(request.approvedAt).toLocaleString()}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
        <TabsContent value="rejected" className="mt-4">
          {rejectedRequests.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <p className="text-muted-foreground">No rejected requests</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {rejectedRequests.map((request) => (
                <Card key={request.id} className="opacity-75">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Badge variant="destructive">Rejected</Badge>
                        <span className="capitalize">{request.entityType.replace("_", " ")} #{request.entityId}</span>
                      </div>
                      <span className="text-sm text-muted-foreground">
                        {request.comments}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
