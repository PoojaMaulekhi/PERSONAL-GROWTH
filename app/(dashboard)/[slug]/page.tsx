import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDistanceToNow, format } from "date-fns";
import {
  Activity as ActivityIcon,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  CircleDot,
  Clock,
  FolderKanban,
  UserCheck,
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

  const [projects, tasks, members, activities] = await Promise.all([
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
        dueDate: true,
        projectId: true,
        assigneeId: true,
        project: { select: { id: true, name: true, key: true } },
        column: { select: { name: true, category: true } },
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
    db.activity.findMany({
      where: { workspaceId: ctx.workspace.id },
      include: {
        actor: { select: { name: true, email: true, image: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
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

  for (const t of tasks) {
    counts[t.column.category]++;
    priorityCounts[t.priority]++;
  }

  const totalTasks = tasks.length;
  const completionPct =
    totalTasks > 0 ? Math.round((counts.DONE / totalTasks) * 100) : 0;

  const overdueTasks = tasks
    .filter((t) => t.dueDate && t.dueDate < now && t.column.category !== "DONE")
    .sort((a, b) => a.dueDate!.getTime() - b.dueDate!.getTime())
    .slice(0, 8);

  const myOpenTasks = tasks
    .filter((t) => t.assigneeId === ctx.user.id && t.column.category !== "DONE")
    .slice(0, 8);

  const projectProgress = projects.map((p) => {
    const projectTasks = tasks.filter((t) => t.projectId === p.id);
    const doneCount = projectTasks.filter(
      (t) => t.column.category === "DONE"
    ).length;
    const pct =
      projectTasks.length > 0
        ? Math.round((doneCount / projectTasks.length) * 100)
        : 0;
    return {
      ...p,
      total: projectTasks.length,
      done: doneCount,
      pct,
    };
  });

  const memberWorkload = members.map((m) => {
    const assigned = tasks.filter(
      (t) => t.assigneeId === m.user.id && t.column.category !== "DONE"
    );
    const overdue = assigned.filter((t) => t.dueDate && t.dueDate < now).length;
    return {
      user: m.user,
      openCount: assigned.length,
      overdueCount: overdue,
    };
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {ctx.workspace.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            Workspace velocity, priority breakdown, team workload, and activity.
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted-foreground">Overall completion</p>
          <p className="text-lg font-semibold">
            {completionPct}% ({counts.DONE}/{totalTasks})
          </p>
        </div>
      </div>

      {/* Status summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Todo
            </CardTitle>
            <CircleDot className="h-4 w-4 text-slate-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{counts.TODO}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              In Progress
            </CardTitle>
            <Clock className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{counts.IN_PROGRESS}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Done
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{counts.DONE}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Overdue
            </CardTitle>
            <AlertTriangle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">
              {overdueTasks.length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Projects health */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FolderKanban className="h-4 w-4 text-primary" />
            Projects ({projects.length})
          </CardTitle>
          <CardDescription>
            Completion progress across all workspace projects.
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
                  className="space-y-2.5 rounded-lg border p-3.5 transition-colors hover:border-primary/50 hover:bg-accent/40"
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
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>
                        {p.done}/{p.total} done
                      </span>
                      <span>{p.pct}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${p.pct}%`,
                          backgroundColor: p.color,
                        }}
                      />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Analytics Row: Priority Breakdown + Team Workload */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              Priority Distribution
            </CardTitle>
            <CardDescription>Tasks grouped by urgency level.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {(["URGENT", "HIGH", "MEDIUM", "LOW", "NONE"] as PriorityValue[]).map(
              (key) => {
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
                        className={cn("h-full rounded-full", meta.dotClass)}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              }
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              Team Workload
            </CardTitle>
            <CardDescription>Open tasks assigned per teammate.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {memberWorkload.map((item) => (
              <div
                key={item.user.id}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar className="h-7 w-7">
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
                <div className="flex items-center gap-2">
                  {item.overdueCount > 0 && (
                    <Badge variant="destructive" className="text-[10px]">
                      {item.overdueCount} overdue
                    </Badge>
                  )}
                  <Badge variant="secondary">{item.openCount} open</Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* My Tasks + Overdue + Activity */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-primary" />
              Assigned to Me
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
                {myOpenTasks.map((task) => (
                  <Link
                    key={task.id}
                    href={`/${ctx.workspace.slug}/projects/${task.project.id}?task=${task.id}`}
                    className="block py-2.5 text-sm hover:underline"
                  >
                    <p className="truncate font-medium">
                      <span className="mr-1.5 font-mono text-xs text-muted-foreground">
                        {task.project.key}-{task.number}
                      </span>
                      {task.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {task.project.name} · {task.column.name}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              Overdue Tasks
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
                {overdueTasks.map((task) => (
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
                    <Badge variant="destructive" className="shrink-0">
                      Overdue
                    </Badge>
                  </Link>
                ))}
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
