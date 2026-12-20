"use client";

import * as React from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  ArrowUpRight,
  Ban,
  Calendar,
  CheckSquare,
  Download,
  ListTodo,
  MessageSquare,
  Paperclip,
  Search,
  UserCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  CATEGORY_META,
  ColumnCategoryValue,
  DueFilterValue,
  PRIORITY_META,
  PriorityValue,
} from "@/lib/board-types";
import {
  cn,
  downloadTextFile,
  escapeCsvCell,
  getDaysDeltaLabel,
  getDueStatus,
  getInitials,
} from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PagePreviewButton } from "@/components/admin/page-preview-dialog";

export interface GlobalTaskRow {
  id: string;
  number: number;
  title: string;
  priority: PriorityValue;
  estimate: number | null;
  dueDate: string | null;
  updatedAt: string;
  project: { id: string; key: string; name: string; color: string };
  column: { name: string; category: ColumnCategoryValue };
  sprintName: string | null;
  assignee: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
  } | null;
  labels: Array<{ id: string; name: string; color: string }>;
  subtasksDone: number;
  subtasksTotal: number;
  commentsCount: number;
  attachmentsCount: number;
  openBlockersCount: number;
}

interface AllTasksExplorerProps {
  workspaceSlug: string;
  currentUserId: string;
  tasks: GlobalTaskRow[];
  projects: Array<{ id: string; name: string; key: string }>;
  members: Array<{ id: string; name: string | null; email: string }>;
}

export function AllTasksExplorer({
  workspaceSlug,
  currentUserId,
  tasks,
  projects,
  members,
}: AllTasksExplorerProps) {
  const [search, setSearch] = React.useState("");
  const [projectFilter, setProjectFilter] = React.useState("ALL");
  const [statusFilter, setStatusFilter] = React.useState<"ALL" | ColumnCategoryValue>("ALL");
  const [priorityFilter, setPriorityFilter] = React.useState<"ALL" | PriorityValue>("ALL");
  const [assigneeFilter, setAssigneeFilter] = React.useState("ALL");
  const [dueFilter, setDueFilter] = React.useState<DueFilterValue>("ALL");
  const [blockedOnly, setBlockedOnly] = React.useState(false);
  const [sortBy, setSortBy] = React.useState<"UPDATED" | "PRIORITY" | "DUE" | "ESTIMATE">("UPDATED");

  const isMyTasks = assigneeFilter === currentUserId;
  const hasFilters =
    Boolean(search) ||
    projectFilter !== "ALL" ||
    statusFilter !== "ALL" ||
    priorityFilter !== "ALL" ||
    assigneeFilter !== "ALL" ||
    dueFilter !== "ALL" ||
    blockedOnly;

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = tasks.filter((t) => {
      const isDone = t.column.category === "DONE";
      if (projectFilter !== "ALL" && t.project.id !== projectFilter) return false;
      if (statusFilter !== "ALL" && t.column.category !== statusFilter) return false;
      if (priorityFilter !== "ALL" && t.priority !== priorityFilter) return false;
      if (assigneeFilter === "UNASSIGNED" && t.assignee) return false;
      if (
        assigneeFilter !== "ALL" &&
        assigneeFilter !== "UNASSIGNED" &&
        t.assignee?.id !== assigneeFilter
      ) {
        return false;
      }
      if (blockedOnly && (isDone || t.openBlockersCount === 0)) return false;
      if (dueFilter !== "ALL") {
        const st = getDueStatus(t.dueDate, isDone);
        if (dueFilter === "UNSCHEDULED" && t.dueDate) return false;
        if (dueFilter === "OVERDUE" && st !== "overdue") return false;
        if (dueFilter === "TODAY" && st !== "today") return false;
        if (dueFilter === "THIS_WEEK" && st !== "today" && st !== "soon") return false;
      }
      if (q) {
        const key = `${t.project.key}-${t.number}`.toLowerCase();
        const hay = `${key} ${t.title} ${t.project.name} ${t.sprintName ?? ""} ${t.assignee?.name ?? ""} ${t.labels.map((l) => l.name).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      switch (sortBy) {
        case "PRIORITY":
          return PRIORITY_META[a.priority].rank - PRIORITY_META[b.priority].rank;
        case "DUE": {
          if (!a.dueDate && !b.dueDate) return 0;
          if (!a.dueDate) return 1;
          if (!b.dueDate) return -1;
          return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
        }
        case "ESTIMATE":
          return (b.estimate ?? -1) - (a.estimate ?? -1);
        case "UPDATED":
        default:
          return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      }
    });

    return list;
  }, [
    tasks,
    search,
    projectFilter,
    statusFilter,
    priorityFilter,
    assigneeFilter,
    dueFilter,
    blockedOnly,
    sortBy,
  ]);

  const stats = React.useMemo(() => {
    let done = 0;
    let overdue = 0;
    let blocked = 0;
    let points = 0;
    for (const t of filtered) {
      points += t.estimate ?? 0;
      if (t.column.category === "DONE") {
        done++;
      } else {
        if (getDueStatus(t.dueDate, false) === "overdue") overdue++;
        if (t.openBlockersCount > 0) blocked++;
      }
    }
    return { total: filtered.length, open: filtered.length - done, done, overdue, blocked, points };
  }, [filtered]);

  function exportCsv() {
    const rows = [
      ["Key", "Project", "Title", "Status", "Sprint", "Priority", "Assignee", "Estimate", "Due Date", "Blocked", "Labels"],
    ];
    for (const t of filtered) {
      rows.push([
        `${t.project.key}-${t.number}`,
        t.project.name,
        t.title,
        t.column.name,
        t.sprintName ?? "",
        t.priority,
        t.assignee?.name || t.assignee?.email || "Unassigned",
        t.estimate !== null ? String(t.estimate) : "",
        t.dueDate ? t.dueDate.slice(0, 10) : "",
        t.openBlockersCount > 0 && t.column.category !== "DONE" ? "Yes" : "No",
        t.labels.map((l) => l.name).join("; "),
      ]);
    }
    const csv = rows.map((r) => r.map(escapeCsvCell).join(",")).join("\n");
    downloadTextFile(`${workspaceSlug}-all-tasks.csv`, csv, "text/csv;charset=utf-8;");
    toast.success(`Exported ${filtered.length} tasks to CSV`);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <ListTodo className="h-6 w-6 text-primary" />
            All Tasks Explorer
          </h1>
          <p className="text-sm text-muted-foreground">
            Unified cross-project search, filtering, blocker monitoring &amp; CSV export.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={exportCsv}>
          <Download className="h-4 w-4" />
          Export CSV ({filtered.length})
        </Button>
      </div>

      {/* Live Counter Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Matching", value: stats.total },
          { label: "Open", value: stats.open },
          { label: "Done", value: stats.done },
          { label: "Overdue", value: stats.overdue, danger: stats.overdue > 0 },
          { label: "Blocked", value: stats.blocked, danger: stats.blocked > 0 },
          { label: "Story Pts", value: stats.points },
        ].map((s, idx) => (
          <div
            key={s.label}
            className={`card-interactive animate-fade-up stagger-${idx + 1} rounded-xl border bg-card p-3`}
          >
            <p className="text-[11px] text-muted-foreground">{s.label}</p>
            <p
              className={cn(
                "text-xl font-bold",
                s.danger && "text-destructive"
              )}
            >
              {s.value}
            </p>
          </div>
        ))}
      </div>

      {/* Filter Bar */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search key, title, project, sprint, label..."
              className="pl-8"
            />
          </div>

          <Button
            type="button"
            size="sm"
            variant={isMyTasks ? "default" : "outline"}
            onClick={() => setAssigneeFilter(isMyTasks ? "ALL" : currentUserId)}
          >
            <UserCheck className="h-3.5 w-3.5" />
            My tasks
          </Button>

          <Button
            type="button"
            size="sm"
            variant={blockedOnly ? "destructive" : "outline"}
            onClick={() => setBlockedOnly((p) => !p)}
          >
            <Ban className="h-3.5 w-3.5" />
            Blocked
          </Button>

          <Select value={projectFilter} onValueChange={setProjectFilter}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Project" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All projects</SelectItem>
              {projects.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.key} · {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={statusFilter}
            onValueChange={(v) => setStatusFilter(v as "ALL" | ColumnCategoryValue)}
          >
            <SelectTrigger className="w-[130px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All statuses</SelectItem>
              <SelectItem value="TODO">Todo</SelectItem>
              <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
              <SelectItem value="DONE">Done</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={priorityFilter}
            onValueChange={(v) => setPriorityFilter(v as "ALL" | PriorityValue)}
          >
            <SelectTrigger className="w-[125px]">
              <SelectValue placeholder="Priority" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All priorities</SelectItem>
              <SelectItem value="URGENT">Urgent</SelectItem>
              <SelectItem value="HIGH">High</SelectItem>
              <SelectItem value="MEDIUM">Medium</SelectItem>
              <SelectItem value="LOW">Low</SelectItem>
              <SelectItem value="NONE">None</SelectItem>
            </SelectContent>
          </Select>

          <Select value={assigneeFilter} onValueChange={setAssigneeFilter}>
            <SelectTrigger className="w-[135px]">
              <SelectValue placeholder="Assignee" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All assignees</SelectItem>
              <SelectItem value="UNASSIGNED">Unassigned</SelectItem>
              {members.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.name || m.email}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={dueFilter}
            onValueChange={(v) => setDueFilter(v as DueFilterValue)}
          >
            <SelectTrigger className="w-[130px]">
              <SelectValue placeholder="Due date" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Any due date</SelectItem>
              <SelectItem value="OVERDUE">Overdue</SelectItem>
              <SelectItem value="TODAY">Due today</SelectItem>
              <SelectItem value="THIS_WEEK">Due this week</SelectItem>
              <SelectItem value="UNSCHEDULED">Unscheduled</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={sortBy}
            onValueChange={(v) =>
              setSortBy(v as "UPDATED" | "PRIORITY" | "DUE" | "ESTIMATE")
            }
          >
            <SelectTrigger className="w-[135px]">
              <SelectValue placeholder="Sort" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="UPDATED">Recently updated</SelectItem>
              <SelectItem value="PRIORITY">Priority</SelectItem>
              <SelectItem value="DUE">Due date</SelectItem>
              <SelectItem value="ESTIMATE">Estimate (high)</SelectItem>
            </SelectContent>
          </Select>

          {hasFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch("");
                setProjectFilter("ALL");
                setStatusFilter("ALL");
                setPriorityFilter("ALL");
                setAssigneeFilter("ALL");
                setDueFilter("ALL");
                setBlockedOnly(false);
              }}
            >
              <X className="h-3.5 w-3.5" />
              Reset
            </Button>
          )}
        </div>
      </Card>

      {/* Tasks Table */}
      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            No tasks match your current filters.
          </p>
        ) : (
          <div className="divide-y">
            {filtered.map((t) => {
              const pMeta = PRIORITY_META[t.priority];
              const cMeta = CATEGORY_META[t.column.category];
              const dueStatus = getDueStatus(t.dueDate, t.column.category === "DONE");
              const dueDelta = getDaysDeltaLabel(t.dueDate);
              const taskHref = `/${workspaceSlug}/projects/${t.project.id}?task=${t.id}`;

              return (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm transition-colors hover:bg-accent/40"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: t.project.color }}
                      />
                      <Link
                        href={taskHref}
                        className="font-mono text-xs text-muted-foreground hover:text-primary hover:underline"
                      >
                        {t.project.key}-{t.number}
                      </Link>
                      <Link
                        href={taskHref}
                        className="truncate font-medium hover:text-primary hover:underline"
                      >
                        {t.title}
                      </Link>
                      {t.openBlockersCount > 0 && t.column.category !== "DONE" && (
                        <Badge variant="destructive" className="text-[10px]">
                          <Ban className="mr-1 h-2.5 w-2.5" />
                          Blocked
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                      <span className={cn("inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-medium", cMeta.badgeClass)}>
                        {t.column.name}
                      </span>
                      {t.sprintName && (
                        <Badge variant="outline" className="text-[10px]">
                          {t.sprintName}
                        </Badge>
                      )}
                      {t.labels.map((l) => (
                        <span key={l.id} className="inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px]">
                          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: l.color }} />
                          {l.name}
                        </span>
                      ))}
                      {t.subtasksTotal > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <CheckSquare className="h-3 w-3" />
                          {t.subtasksDone}/{t.subtasksTotal}
                        </span>
                      )}
                      {t.commentsCount > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <MessageSquare className="h-3 w-3" />
                          {t.commentsCount}
                        </span>
                      )}
                      {t.attachmentsCount > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Paperclip className="h-3 w-3" />
                          {t.attachmentsCount}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5 text-xs">
                    {t.estimate !== null && (
                      <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                        {t.estimate}pt
                      </span>
                    )}
                    {t.priority !== "NONE" && (
                      <span className={cn("inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium", pMeta.badgeClass)}>
                        {pMeta.label}
                      </span>
                    )}
                    {t.dueDate && (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 text-[11px] text-muted-foreground",
                          dueStatus === "overdue" && "font-medium text-destructive",
                          dueStatus === "today" && "font-medium text-amber-600 dark:text-amber-400"
                        )}
                        title={dueDelta ?? undefined}
                      >
                        <Calendar className="h-3 w-3" />
                        {format(new Date(t.dueDate), "MMM d")}
                      </span>
                    )}
                    {t.assignee && (
                      <Avatar className="h-6 w-6" title={t.assignee.name || t.assignee.email}>
                        {t.assignee.image && (
                          <AvatarImage src={t.assignee.image} alt={t.assignee.name || t.assignee.email} />
                        )}
                        <AvatarFallback className="text-[9px]">
                          {getInitials(t.assignee.name, t.assignee.email)}
                        </AvatarFallback>
                      </Avatar>
                    )}
                    <PagePreviewButton
                      title={`${t.project.key}-${t.number} · ${t.title}`}
                      path={taskHref}
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                    />
                    <Button asChild size="icon" variant="ghost" className="h-7 w-7">
                      <Link href={taskHref} title="Open task">
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
