import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, BookOpen, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable, Column, StatusBadge } from "@/components/data-table";
import { MetricCard } from "@/components/dashboard-cards";
import { Skeleton } from "@/components/ui/skeleton";
import type { JournalHeader } from "@shared/schema";

const columns: Column<JournalHeader>[] = [
  { key: "journalNumber", header: "Journal #", sortable: true },
  {
    key: "journalDate",
    header: "Date",
    sortable: true,
    render: (journal) => new Date(journal.journalDate).toLocaleDateString(),
  },
  { key: "description", header: "Description" },
  { key: "sourceType", header: "Source" },
  {
    key: "status",
    header: "Status",
    render: (journal) => <StatusBadge status={journal.status} />,
  },
  {
    key: "createdBy",
    header: "Created By",
  },
];

export default function Journals() {
  const { data: journals = [], isLoading } = useQuery<JournalHeader[]>({
    queryKey: ["/api/journals"],
  });

  const { data: stats } = useQuery({
    queryKey: ["/api/journals/stats"],
  });

  const journalStats = stats || {
    totalDraft: 5,
    pendingReview: 3,
    postedThisMonth: 42,
    reversals: 2,
  };

  const draftJournals = journals.filter((j) => j.status === "draft");
  const pendingJournals = journals.filter((j) => j.status === "pending_review");
  const postedJournals = journals.filter((j) => j.status === "posted");

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24" />)}
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6" data-testid="page-journals">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Journal Entries</h1>
          <p className="text-muted-foreground">Manage general ledger journal entries</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" data-testid="button-export-journals">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Button data-testid="button-new-journal">
            <Plus className="h-4 w-4 mr-2" />
            New Journal
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Draft Journals"
          value={journalStats.totalDraft.toString()}
          icon={<BookOpen className="h-4 w-4" />}
        />
        <MetricCard
          title="Pending Review"
          value={journalStats.pendingReview.toString()}
          icon={<BookOpen className="h-4 w-4" />}
        />
        <MetricCard
          title="Posted This Month"
          value={journalStats.postedThisMonth.toString()}
          icon={<BookOpen className="h-4 w-4" />}
        />
        <MetricCard
          title="Reversals"
          value={journalStats.reversals.toString()}
          icon={<BookOpen className="h-4 w-4" />}
        />
      </div>

      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all">All Journals ({journals.length})</TabsTrigger>
          <TabsTrigger value="draft">Draft ({draftJournals.length})</TabsTrigger>
          <TabsTrigger value="pending">Pending ({pendingJournals.length})</TabsTrigger>
          <TabsTrigger value="posted">Posted ({postedJournals.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="all" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable
                data={journals}
                columns={columns}
                searchKey="journalNumber"
                searchPlaceholder="Search journals..."
                actions={(journal) => [
                  { label: "View Details", onClick: () => {} },
                  { label: "Approve", onClick: () => {} },
                  { label: "Post", onClick: () => {} },
                  { label: "Reverse", onClick: () => {}, variant: "destructive" },
                ]}
                emptyMessage="No journal entries found."
              />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="draft" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable data={draftJournals} columns={columns} emptyMessage="No draft journals" />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="pending" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable data={pendingJournals} columns={columns} emptyMessage="No pending journals" />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="posted" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <DataTable data={postedJournals} columns={columns} emptyMessage="No posted journals" />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
