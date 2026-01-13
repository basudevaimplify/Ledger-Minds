import { useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { FinanceChat } from "@/components/finance-chat";
import { Skeleton } from "@/components/ui/skeleton";

export default function Home() {
  const { user, isLoading, isAuthenticated } = useAuth();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      window.location.href = "/api/login";
    }
  }, [isLoading, isAuthenticated]);

  if (isLoading) {
    return (
      <div className="h-full flex flex-col">
        <div className="border-b border-border p-4">
          <Skeleton className="h-8 w-48" />
        </div>
        <div className="flex-1 p-4 space-y-4">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-3/4" />
          <Skeleton className="h-16 w-full" />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="h-full" data-testid="page-home">
      <FinanceChat />
    </div>
  );
}
