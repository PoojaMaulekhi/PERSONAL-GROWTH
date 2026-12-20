import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  FolderKanban,
  Layers,
  Users,
} from "lucide-react";
import { requireWorkspaceBySlug } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { PRIORITY_META, PriorityValue } from "@/lib/board-types";
import { cn, getInitials } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default async function AnalyticsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ctx = await requireWorkspaceBySlug(slug);
  if (!ctx) notFound();

  const [projects, tasks, members] = await Promise.all([
    db.project.findMany({
      where: { workspaceId: ctx.workspace.id },
      include: {
        tasks: {
          select: {
            column: { select: { category: true } },
          },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    db.task.findMany({
      where: { project: { workspaceId: ctx.workspace.id } },
      select: {
        id: true,
        priority: true,
        dueDate: true,
        assigneeId: true,
        column: { select: { category: true } },
        subtasks: { select: { completed: true } },
      },
    }),
    db.member.findMany({
      where: { workspaceId: ctx.workspace.id },
      include: {
        user: { select: { id: true, name: true, email: true, image: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const now = new Date();
  const totalTasks = tasks.length;
  const statusCounts = { TODO: 0, IN_PROGRESS: 0, DONE: 0 };
  const priorityCounts: Record<PriorityValue, number> = {
    URGENT: 0,
    HIGH: 0,
    MEDIUM: 0,
    LOW: 0,
    NONE: 0,
  };
  let overdueCount = 0;
  let totalSubtasks = 0;
  let doneSubtasks = 0;

  const workloadMap = new Map<string, { open: number; done: number }>();
  for (const m of members) {
    workloadMap.set(m.user.id, { open: 0, done: 0 });
  }

  for (const t of tasks) {
    statusCounts[t.column.category]++;
    priorityCounts[t.priority]++;
    if (t.dueDate && t.dueDate < now && t.column.category !== "DONE") {
      overdueCount++;
    }
    totalSubtasks += t.subtasks.length;
    doneSubtasks += t.subtasks.filter((s) => s.completed).length;
    if (t.assigneeId && workloadMap.has(t.assigneeId)) {
      const entry = workloadMap.get(t.assigneeId)!;
      if (t.column.category === "DONE") entry.done++;
      else entry.open++;
    }
  }

  const completionRate =
    totalTasks > 0 ? Math.round((statusCounts.DONE / totalTasks) * 100) : 0;
  const checklistRate =
    totalSubtasks > 0 ? Math.round((doneSubtasks / totalSubtasks) * 100) : 0;

  const maxPriority = Math.max(1, ...Object.values(priorityCounts));
  const priorityOrder: PriorityValue[] = ["URGENT", "HIGH", "MEDIUM", "LOW", "NONE"];

  const circumference = 2 * Math.PI * 42;
  const strokeDashoffset = circumference - (completionRate / 100) * circumference;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <BarChart3 className="h-6 w-6 text-primary" />
          Analytics &amp; Insights
        </h1>
        <p className="text-sm text-muted-foreground">
          Real-time performance metrics and team workload across{" "}
          <span className="font-medium text-foreground">{ctx.workspace.name}</span>.
        </p>
      </div>

      {/* KPI row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Tasks
            </CardTitle>
            <Layers className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalTasks}</div>
            <p className="text-xs text-muted-foreground">
              Across {projects.length} project{projects.length === 1 ? "" : "s"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Completion Rate
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {completionRate}%
            </div>
            <p className="text-xs text-muted-foreground">
              {statusCounts.DONE} of {totalTasks} tasks completed
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Checklist Progress
            </CardTitle>
            <BarChart3 className="h-4 w-4 text-indigo-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{checklistRate}%</div>
            <p className="text-xs text-muted-foreground">
              {doneSubtasks} / {totalSubtasks} subtasks done
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              At Risk / Overdue
            </CardTitle>
            <AlertTriangle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{overdueCount}</div>
            <p className="text-xs text-muted-foreground">
              Past due date &amp; still open
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts row */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Completion Ring + Status Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle>Status Breakdown</CardTitle>
            <CardDescription>Overall delivery progress across all columns.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-6 sm:flex-row">
            <div className="relative flex h-32 w-32 shrink-0 items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  strokeWidth="10"
                  className="stroke-muted"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="stroke-emerald-500 transition-all duration-500"
                />
              </svg>
              <div className="absolute text-center">
                <span className="text-2xl font-bold">{completionRate}%</span>
                <p className="text-[10px] text-muted-foreground">Done</p>
              </div>
            </div>

            <div className="w-full flex-1 space-y-3">
              {[
                { label: "Todo", count: statusCounts.TODO, color: "bg-slate-400" },
                {
                  label: "In Progress",
                  count: statusCounts.IN_PROGRESS,
                  color: "bg-amber-500",
                },
                { label: "Done", count: statusCounts.DONE, color: "bg-emerald-500" },
              ].map((row) => {
                const pct =
                  totalTasks > 0 ? Math.round((row.count / totalTasks) * 100) : 0;
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="font-medium">{row.label}</span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {row.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn("h-full rounded-full transition-all", row.color)}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Priority Distribution */}
        <Card>
          <CardHeader>
            <CardTitle>Tasks by Priority</CardTitle>
            <CardDescription>Distribution of urgency across workspace tasks.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {priorityOrder.map((p) => {
              const meta = PRIORITY_META[p];
              const count = priorityCounts[p];
              const width = Math.round((count / maxPriority) * 100);
              return (
                <div key={p} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span className={cn("h-2.5 w-2.5 rounded-full", meta.dotClass)} />
                      <span className="font-medium">{meta.label}</span>
                    </div>
                    <span className="font-mono text-xs text-muted-foreground">
                      {count} task{count === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn("h-full rounded-full transition-all", meta.dotClass)}
                      style={{ width: `${count > 0 ? Math.max(6, width) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Team Workload + Project Progress */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              Team Workload
            </CardTitle>
            <CardDescription>Assigned open vs. completed tasks per member.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {members.map((m) => {
              const stats = workloadMap.get(m.user.id) ?? { open: 0, done: 0 };
              const memberTotal = stats.open + stats.done;
              const donePct =
                memberTotal > 0 ? Math.round((stats.done / memberTotal) * 100) : 0;
              return (
                <div key={m.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar className="h-7 w-7">
                        {m.user.image && (
                          <AvatarImage
                            src={m.user.image}
                            alt={m.user.name || m.user.email}
                          />
                        )}
                        <AvatarFallback className="text-[10px]">
                          {getInitials(m.user.name, m.user.email)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {m.user.name || m.user.email}
                        </p>
                      </div>
                      <Badge variant="outline" className="text-[10px] font-mono">
                        {m.role}
                      </Badge>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">{stats.open}</span> open ·{" "}
                      <span className="text-emerald-600 dark:text-emerald-400">
                        {stats.done}
                      </span>{" "}
                      done
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${donePct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FolderKanban className="h-4 w-4 text-primary" />
              Project Health
            </CardTitle>
            <CardDescription>Completion progress for each workspace project.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {projects.length === 0 ? (
              <p className="text-sm text-muted-foreground">No projects yet.</p>
            ) : (
              projects.map((p) => {
                const pTotal = p.tasks.length;
                const pDone = p.tasks.filter((t) => t.column.category === "DONE").length;
                const pct = pTotal > 0 ? Math.round((pDone / pTotal) * 100) : 0;
                return (
                  <Link
                    key={p.id}
                    href={`/${ctx.workspace.slug}/projects/${p.id}`}
                    className="block space-y-1.5 rounded-lg border p-3 transition-colors hover:border-primary/50 hover:bg-accent/30"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: p.color }}
                        />
                        <span className="truncate text-sm font-medium">{p.name}</span>
                        <span className="font-mono text-[10px] text-muted-foreground">
                          {p.key}
                        </span>
                      </div>
                      <span className="font-mono text-xs font-medium">
                        {pDone}/{pTotal} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: p.color }}
                      />
                    </div>
                  </Link>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
