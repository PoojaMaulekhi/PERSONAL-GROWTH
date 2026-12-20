import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDistanceToNow, format } from "date-fns";
import {
  Activity as ActivityIcon,
  AlertTriangle,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  CircleDot,
  Clock,
  FolderKanban,
  Gauge,
  MessageSquare,
  Tag,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import { requireWorkspaceBySlug } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { PRIORITY_META, PRIORITY_ORDER, PriorityValue } from "@/lib/board-types";
import { cn, getDaysDeltaLabel, getDueStatus, getInitials } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AnalyticsCharts } from "@/components/dashboard/analytics-charts";

function formatActivityMessage(
  type: string,
  metadata: Record<string, unknown> | null
): string {
  const key = typeof metadata?.key === "string" ? metadata.key : "";
  switch (type) {
    case "WORKSPACE_CREATED":
      return `created workspace ${String(metadata?.workspaceName ?? "")}`;
    case "MEMBER_INVITED":
      return `invited ${String(metadata?.email ?? "a teammate")} as ${String(metadata?.role ?? "MEMBER")}`;
    case "MEMBER_JOINED":
      return `joined the workspace as ${String(metadata?.role ?? "MEMBER")}`;
    case "PROJECT_CREATED":
      return `created project ${String(metadata?.projectName ?? "")} (${String(metadata?.projectKey ?? "")})`;
    case "TASK_CREATED":
      return `created task ${key} "${String(metadata?.title ?? "")}"`;
    case "TASK_UPDATED":
      return `updated task ${key}`;
    case "TASK_MOVED":
      return `moved ${key} from ${String(metadata?.fromColumn ?? "")} to ${String(metadata?.toColumn ?? "")}`;
    case "COMMENT_ADDED":
      return `commented on ${key}`;
    case "SPRINT_CREATED":
      return `created sprint ${String(metadata?.sprintName ?? "")}`;
    case "SPRINT_STARTED":
      return `started sprint ${String(metadata?.sprintName ?? "")}`;
    case "SPRINT_COMPLETED":
      return `completed sprint ${String(metadata?.sprintName ?? "")}`;
    case "DEPENDENCY_ADDED":
      return `linked blocker ${String(metadata?.blockerKey ?? "")} → ${key}`;
    case "ATTACHMENT_ADDED":
      return `attached "${String(metadata?.attachmentName ?? "file")}" to ${key}`;
    default:
      return "performed an action";
  }
}

export default async function WorkspaceDashboardPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ctx = await requireWorkspaceBySlug(slug);
  if (!ctx) {
    notFound();
  }

  const now = new Date();

  const [projects, tasks, members, labels, activities] = await Promise.all([
    db.project.findMany({
      where: { workspaceId: ctx.workspace.id },
      orderBy: { createdAt: "asc" },
    }),
    db.task.findMany({
      where: { project: { workspaceId: ctx.workspace.id } },
      select: {
        id: true,
        number: true,
        title: true,
        priority: true,
        estimate: true,
        dueDate: true,
        projectId: true,
        assigneeId: true,
        updatedAt: true,
        project: { select: { id: true, name: true, key: true } },
        column: { select: { name: true, category: true } },
        subtasks: { select: { completed: true } },
        labels: { select: { id: true, name: true, color: true } },
        _count: { select: { comments: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    db.member.findMany({
      where: { workspaceId: ctx.workspace.id },
      include: {
        user: { select: { id: true, name: true, email: true, image: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    db.label.findMany({
      where: { workspaceId: ctx.workspace.id },
      orderBy: { name: "asc" },
    }),
    db.activity.findMany({
      where: { workspaceId: ctx.workspace.id },
      include: {
        actor: { select: { name: true, email: true, image: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
  ]);

  const counts = { TODO: 0, IN_PROGRESS: 0, DONE: 0 };
  const priorityCounts: Record<PriorityValue, number> = {
    URGENT: 0,
    HIGH: 0,
    MEDIUM: 0,
    LOW: 0,
    NONE: 0,
  };

  let totalPoints = 0;
  let donePoints = 0;
  let totalSubtasks = 0;
  let doneSubtasks = 0;
  let totalComments = 0;
  let unassignedOpenCount = 0;
  let completedLast7d = 0;
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const labelCounts = new Map<string, number>();

  for (const t of tasks) {
    counts[t.column.category]++;
    priorityCounts[t.priority]++;

    const pts = t.estimate ?? 0;
    totalPoints += pts;
    if (t.column.category === "DONE") {
      donePoints += pts;
      if (t.updatedAt >= sevenDaysAgo) {
        completedLast7d++;
      }
    } else if (!t.assigneeId) {
      unassignedOpenCount++;
    }

    totalSubtasks += t.subtasks.length;
    doneSubtasks += t.subtasks.filter((s) => s.completed).length;
    totalComments += t._count.comments;

    for (const l of t.labels) {
      labelCounts.set(l.id, (labelCounts.get(l.id) ?? 0) + 1);
    }
  }

  const totalTasks = tasks.length;
  const completionPct =
    totalTasks > 0 ? Math.round((counts.DONE / totalTasks) * 100) : 0;
  const pointsCompletionPct =
    totalPoints > 0 ? Math.round((donePoints / totalPoints) * 100) : 0;
  const subtaskCompletionPct =
    totalSubtasks > 0 ? Math.round((doneSubtasks / totalSubtasks) * 100) : 0;

  const todoPct = totalTasks > 0 ? (counts.TODO / totalTasks) * 100 : 0;
  const inProgressPct =
    totalTasks > 0 ? (counts.IN_PROGRESS / totalTasks) * 100 : 0;
  const donePct = totalTasks > 0 ? (counts.DONE / totalTasks) * 100 : 0;

  const allOverdueTasks = tasks
    .filter(
      (t) =>
        getDueStatus(t.dueDate, t.column.category === "DONE", now) === "overdue"
    )
    .sort((a, b) => a.dueDate!.getTime() - b.dueDate!.getTime());
  const overdueTasks = allOverdueTasks.slice(0, 8);

  const dueSoonTasks = tasks
    .filter((t) => {
      const status = getDueStatus(t.dueDate, t.column.category === "DONE", now);
      return status === "today" || status === "soon";
    })
    .sort((a, b) => a.dueDate!.getTime() - b.dueDate!.getTime())
    .slice(0, 8);

  const allMyOpenTasks = tasks.filter(
    (t) => t.assigneeId === ctx.user.id && t.column.category !== "DONE"
  );
  const myOpenTasks = allMyOpenTasks.slice(0, 8);

  const projectProgress = projects.map((p) => {
    const projectTasks = tasks.filter((t) => t.projectId === p.id);
    const todoCount = projectTasks.filter(
      (t) => t.column.category === "TODO"
    ).length;
    const doneCount = projectTasks.filter(
      (t) => t.column.category === "DONE"
    ).length;
    const inProgressCount = projectTasks.filter(
      (t) => t.column.category === "IN_PROGRESS"
    ).length;
    const overdueCount = projectTasks.filter(
      (t) =>
        getDueStatus(t.dueDate, t.column.category === "DONE", now) === "overdue"
    ).length;
    const projPoints = projectTasks.reduce((s, t) => s + (t.estimate ?? 0), 0);
    const projDonePoints = projectTasks
      .filter((t) => t.column.category === "DONE")
      .reduce((s, t) => s + (t.estimate ?? 0), 0);
    const pct =
      projectTasks.length > 0
        ? Math.round((doneCount / projectTasks.length) * 100)
        : 0;
    return {
      ...p,
      total: projectTasks.length,
      todo: todoCount,
      done: doneCount,
      inProgress: inProgressCount,
      overdue: overdueCount,
      points: projPoints,
      donePoints: projDonePoints,
      pct,
    };
  });

  const memberWorkload = members.map((m) => {
    const memberTasks = tasks.filter((t) => t.assigneeId === m.user.id);
    const open = memberTasks.filter((t) => t.column.category !== "DONE");
    const done = memberTasks.filter((t) => t.column.category === "DONE");
    const overdue = open.filter(
      (t) => getDueStatus(t.dueDate, false, now) === "overdue"
    ).length;
    const openPoints = open.reduce((sum, t) => sum + (t.estimate ?? 0), 0);
    return {
      user: m.user,
      role: m.role,
      openCount: open.length,
      doneCount: done.length,
      overdueCount: overdue,
      openPoints,
    };
  });
  const maxOpenWorkload = Math.max(
    1,
    ...memberWorkload.map((m) => m.openCount)
  );

  const labelBreakdown = labels
    .map((l) => ({
      ...l,
      count: labelCounts.get(l.id) ?? 0,
    }))
    .sort((a, b) => b.count - a.count);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header & Overall Progress */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {ctx.workspace.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            Workspace velocity, status health, priority breakdown, team workload, and activity.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-6 text-right">
          <div>
            <p className="text-xs text-muted-foreground">Story points</p>
            <p className="text-lg font-semibold">
              {donePoints}/{totalPoints}{" "}
              <span className="text-xs font-normal text-muted-foreground">
                ({pointsCompletionPct}%)
              </span>
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Overall completion</p>
            <p className="text-lg font-semibold">
              {completionPct}%{" "}
              <span className="text-xs font-normal text-muted-foreground">
                ({counts.DONE}/{totalTasks})
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Stacked Status Progress Bar */}
      {totalTasks > 0 && (
        <Card>
          <CardContent className="pt-5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-4">
                <span className="flex items-center gap-1.5 font-medium">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  Done: {counts.DONE} ({Math.round(donePct)}%)
                </span>
                <span className="flex items-center gap-1.5 font-medium">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                  In Progress: {counts.IN_PROGRESS} ({Math.round(inProgressPct)}%)
                </span>
                <span className="flex items-center gap-1.5 font-medium">
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
                  Todo: {counts.TODO} ({Math.round(todoPct)}%)
                </span>
              </div>
              <span className="text-muted-foreground">
                {completedLast7d} completed in last 7 days
              </span>
            </div>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted">
              {donePct > 0 && (
                <div
                  className="animate-bar-grow h-full bg-emerald-500 transition-all"
                  style={{ width: `${donePct}%` }}
                />
              )}
              {inProgressPct > 0 && (
                <div
                  className="animate-bar-grow stagger-2 h-full bg-amber-500 transition-all"
                  style={{ width: `${inProgressPct}%` }}
                />
              )}
              {todoPct > 0 && (
                <div
                  className="animate-bar-grow stagger-3 h-full bg-slate-400 transition-all"
                  style={{ width: `${todoPct}%` }}
                />
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Primary KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="card-interactive animate-fade-up stagger-1">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Todo
            </CardTitle>
            <CircleDot className="h-4 w-4 text-slate-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{counts.TODO}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              Queued across {projects.length} project{projects.length === 1 ? "" : "s"}
            </p>
          </CardContent>
        </Card>

        <Card className="card-interactive animate-fade-up stagger-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              In Progress
            </CardTitle>
            <Clock className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{counts.IN_PROGRESS}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              {dueSoonTasks.length} due within 7 days
            </p>
          </CardContent>
        </Card>

        <Card className="card-interactive animate-fade-up stagger-3">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Done
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{counts.DONE}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              {donePoints} of {totalPoints} story points shipped
            </p>
          </CardContent>
        </Card>

        <Card className="card-interactive animate-fade-up stagger-4">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Overdue
            </CardTitle>
            <AlertTriangle
              className={cn(
                "h-4 w-4 text-destructive",
                allOverdueTasks.length > 0 && "animate-pulse"
              )}
            />
          </CardHeader>
          <CardContent>
            <div
              className={cn(
                "text-2xl font-bold",
                allOverdueTasks.length > 0 && "text-destructive"
              )}
            >
              {allOverdueTasks.length}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {unassignedOpenCount} open unassigned
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Secondary Workspace Insights Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card-interactive animate-fade-up stagger-2 flex items-center gap-3 rounded-xl border bg-card p-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Gauge className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Velocity (7d)</p>
            <p className="text-sm font-semibold">{completedLast7d} tasks done</p>
          </div>
        </div>

        <div className="card-interactive animate-fade-up stagger-3 flex items-center gap-3 rounded-xl border bg-card p-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <CheckSquare className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Subtasks</p>
            <p className="text-sm font-semibold">
              {doneSubtasks}/{totalSubtasks} ({subtaskCompletionPct}%)
            </p>
          </div>
        </div>

        <div className="card-interactive animate-fade-up stagger-4 flex items-center gap-3 rounded-xl border bg-card p-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <MessageSquare className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Discussions</p>
            <p className="text-sm font-semibold">{totalComments} comments</p>
          </div>
        </div>

        <div className="card-interactive animate-fade-up stagger-5 flex items-center gap-3 rounded-xl border bg-card p-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <UserX className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Unassigned</p>
            <p className="text-sm font-semibold">{unassignedOpenCount} open tasks</p>
          </div>
        </div>
      </div>

      {/* Interactive SVG Charts */}
      <AnalyticsCharts
        status={{
          todo: counts.TODO,
          inProgress: counts.IN_PROGRESS,
          done: counts.DONE,
        }}
        projects={projectProgress.map((p) => ({
          id: p.id,
          key: p.key,
          name: p.name,
          color: p.color,
          todo: p.todo,
          inProgress: p.inProgress,
          done: p.done,
        }))}
      />

      {/* Projects health */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FolderKanban className="h-4 w-4 text-primary" />
            Projects ({projects.length})
          </CardTitle>
          <CardDescription>
            Completion progress, active work, overdue alerts, and story points across all projects.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {projectProgress.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No projects yet. Create one from the sidebar to start tracking tasks.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {projectProgress.map((p) => (
                <Link
                  key={p.id}
                  href={`/${ctx.workspace.slug}/projects/${p.id}`}
                  className="card-interactive space-y-3 rounded-xl border p-3.5 hover:bg-accent/30"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: p.color }}
                      />
                      <span className="truncate font-medium">{p.name}</span>
                    </div>
                    <Badge variant="secondary" className="font-mono text-[10px]">
                      {p.key}
                    </Badge>
                  </div>
                  {p.description && (
                    <p className="line-clamp-1 text-xs text-muted-foreground">
                      {p.description}
                    </p>
                  )}
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>
                        {p.done}/{p.total} done
                      </span>
                      <span className="font-medium text-foreground">{p.pct}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="animate-bar-grow h-full rounded-full transition-all"
                        style={{
                          width: `${p.pct}%`,
                          backgroundColor: p.color,
                        }}
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                    <span>{p.inProgress} active</span>
                    <span>
                      {p.donePoints}/{p.points} pts
                    </span>
                    {p.overdue > 0 ? (
                      <span className="font-medium text-destructive">
                        {p.overdue} overdue
                      </span>
                    ) : (
                      <span className="text-emerald-600 dark:text-emerald-400">
                        On track
                      </span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Analytics Row: Priority Breakdown + Team Workload + Labels */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              Priority Distribution
            </CardTitle>
            <CardDescription>Tasks grouped by urgency level.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {PRIORITY_ORDER.map((key) => {
              const count = priorityCounts[key];
              const pct =
                totalTasks > 0 ? Math.round((count / totalTasks) * 100) : 0;
              const meta = PRIORITY_META[key];
              return (
                <div key={key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium">
                      <span className={cn("h-2 w-2 rounded-full", meta.dotClass)} />
                      {meta.label}
                    </span>
                    <span className="text-muted-foreground">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn("animate-bar-grow h-full rounded-full", meta.dotClass)}
                      style={{ width: `${pct}%` }}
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
              <Users className="h-4 w-4 text-primary" />
              Team Workload
            </CardTitle>
            <CardDescription>Open tasks, points & completed count.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3.5">
            {memberWorkload.map((item) => (
              <div key={item.user.id} className="space-y-1.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <Avatar className="h-6 w-6">
                      {item.user.image && (
                        <AvatarImage
                          src={item.user.image}
                          alt={item.user.name || item.user.email}
                        />
                      )}
                      <AvatarFallback className="text-[10px]">
                        {getInitials(item.user.name, item.user.email)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="truncate font-medium">
                      {item.user.name || item.user.email}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {item.overdueCount > 0 && (
                      <Badge variant="destructive" className="text-[10px]">
                        {item.overdueCount} late
                      </Badge>
                    )}
                    <Badge variant="secondary" className="text-[10px]">
                      {item.openCount} open · {item.openPoints}pt
                    </Badge>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="animate-bar-grow h-full rounded-full bg-primary transition-all"
                      style={{
                        width: `${Math.round((item.openCount / maxOpenWorkload) * 100)}%`,
                      }}
                    />
                  </div>
                  <span className="text-[10px] text-muted-foreground">
                    {item.doneCount} done
                  </span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Tag className="h-4 w-4 text-primary" />
              Label Usage
            </CardTitle>
            <CardDescription>Distribution of tags across workspace tasks.</CardDescription>
          </CardHeader>
          <CardContent>
            {labelBreakdown.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No labels configured yet.
              </p>
            ) : (
              <div className="space-y-3">
                {labelBreakdown.map((label) => {
                  const pct =
                    totalTasks > 0 ? Math.round((label.count / totalTasks) * 100) : 0;
                  return (
                    <div key={label.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-2 font-medium">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: label.color }}
                          />
                          {label.name}
                        </span>
                        <span className="text-muted-foreground">
                          {label.count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="animate-bar-grow h-full rounded-full"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: label.color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* My Tasks + Due Soon + Overdue + Activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-primary" />
              Assigned to Me ({allMyOpenTasks.length})
            </CardTitle>
            <CardDescription>Your open tasks across projects.</CardDescription>
          </CardHeader>
          <CardContent>
            {myOpenTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                You have no open assigned tasks.
              </p>
            ) : (
              <div className="divide-y">
                {myOpenTasks.map((task) => {
                  const meta = PRIORITY_META[task.priority];
                  const delta = getDaysDeltaLabel(task.dueDate, now);
                  const dueStatus = getDueStatus(task.dueDate, false, now);
                  return (
                    <Link
                      key={task.id}
                      href={`/${ctx.workspace.slug}/projects/${task.project.id}?task=${task.id}`}
                      className="flex items-center justify-between gap-2 py-2.5 text-sm hover:underline"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          <span className="mr-1.5 font-mono text-xs text-muted-foreground">
                            {task.project.key}-{task.number}
                          </span>
                          {task.title}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {task.project.name} · {task.column.name}
                          {task.estimate !== null ? ` · ${task.estimate}pt` : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {delta && (
                          <Badge
                            variant={dueStatus === "overdue" ? "destructive" : "secondary"}
                            className="text-[10px]"
                          >
                            {delta}
                          </Badge>
                        )}
                        {task.priority !== "NONE" && (
                          <span
                            className={cn(
                              "h-2 w-2 rounded-full",
                              meta.dotClass
                            )}
                            title={meta.label}
                          />
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-amber-500" />
              Due Soon (Next 7 Days)
            </CardTitle>
            <CardDescription>Upcoming open tasks approaching their deadline.</CardDescription>
          </CardHeader>
          <CardContent>
            {dueSoonTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No tasks due in the next 7 days.
              </p>
            ) : (
              <div className="divide-y">
                {dueSoonTasks.map((task) => {
                  const delta = getDaysDeltaLabel(task.dueDate, now);
                  const status = getDueStatus(task.dueDate, false, now);
                  return (
                    <Link
                      key={task.id}
                      href={`/${ctx.workspace.slug}/projects/${task.project.id}?task=${task.id}`}
                      className="flex items-center justify-between gap-2 py-2.5 text-sm hover:underline"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          <span className="mr-1.5 font-mono text-xs text-muted-foreground">
                            {task.project.key}-{task.number}
                          </span>
                          {task.title}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {task.project.name} · Due{" "}
                          {task.dueDate ? format(task.dueDate, "MMM d") : ""}
                        </p>
                      </div>
                      <Badge
                        variant="secondary"
                        className={cn(
                          "shrink-0 text-[10px]",
                          status === "today" &&
                            "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                        )}
                      >
                        {delta}
                      </Badge>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              Overdue Tasks ({allOverdueTasks.length})
            </CardTitle>
            <CardDescription>Open tasks past their due date.</CardDescription>
          </CardHeader>
          <CardContent>
            {overdueTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No overdue tasks — everything is on track.
              </p>
            ) : (
              <div className="divide-y">
                {overdueTasks.map((task) => {
                  const delta = getDaysDeltaLabel(task.dueDate, now);
                  return (
                    <Link
                      key={task.id}
                      href={`/${ctx.workspace.slug}/projects/${task.project.id}?task=${task.id}`}
                      className="flex items-center justify-between gap-2 py-2.5 text-sm hover:underline"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          <span className="mr-1.5 font-mono text-xs text-muted-foreground">
                            {task.project.key}-{task.number}
                          </span>
                          {task.title}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {task.column.name} · Due{" "}
                          {task.dueDate ? format(task.dueDate, "MMM d") : ""}
                        </p>
                      </div>
                      <Badge variant="destructive" className="shrink-0 text-[10px]">
                        {delta ?? "Overdue"}
                      </Badge>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ActivityIcon className="h-4 w-4 text-primary" />
              Recent Activity
            </CardTitle>
            <CardDescription>Latest workspace updates.</CardDescription>
          </CardHeader>
          <CardContent>
            {activities.length === 0 ? (
              <p className="text-sm text-muted-foreground">No activity yet.</p>
            ) : (
              <div className="space-y-3">
                {activities.map((item) => (
                  <div key={item.id} className="flex items-start gap-3 text-sm">
                    <Avatar className="mt-0.5 h-7 w-7">
                      {item.actor.image && (
                        <AvatarImage
                          src={item.actor.image}
                          alt={item.actor.name || item.actor.email}
                        />
                      )}
                      <AvatarFallback className="text-[10px]">
                        {getInitials(item.actor.name, item.actor.email)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="leading-snug">
                        <span className="font-medium">
                          {item.actor.name || item.actor.email}
                        </span>{" "}
                        {formatActivityMessage(
                          item.type,
                          item.metadata as Record<string, unknown> | null
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDistanceToNow(item.createdAt, { addSuffix: true })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
