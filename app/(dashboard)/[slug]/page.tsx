import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDistanceToNow, format } from "date-fns";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  CheckSquare,
  CircleDot,
  Clock,
  FolderKanban,
  Activity as ActivityIcon,
} from "lucide-react";
import { requireWorkspaceBySlug } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { getInitials } from "@/lib/utils";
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

  const [projects, tasks, overdueTasks, activities] = await Promise.all([
    db.project.findMany({
      where: { workspaceId: ctx.workspace.id },
      include: {
        _count: { select: { tasks: true } },
        tasks: {
          select: { column: { select: { category: true } } },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    db.task.findMany({
      where: { project: { workspaceId: ctx.workspace.id } },
      select: {
        id: true,
        column: { select: { category: true } },
      },
    }),
    db.task.findMany({
      where: {
        project: { workspaceId: ctx.workspace.id },
        dueDate: { lt: now },
        column: { category: { not: "DONE" } },
      },
      include: {
        project: { select: { id: true, name: true, key: true } },
        column: { select: { name: true } },
        assignee: { select: { name: true, email: true, image: true } },
      },
      orderBy: { dueDate: "asc" },
      take: 8,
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

  const counts = {
    TODO: 0,
    IN_PROGRESS: 0,
    DONE: 0,
  };
  for (const t of tasks) {
    counts[t.column.category]++;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {ctx.workspace.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            Overview of task progress, overdue items, and recent team activity.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/${ctx.workspace.slug}/my-tasks`}
            className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 text-xs font-medium transition-colors hover:bg-accent"
          >
            <CheckSquare className="h-3.5 w-3.5 text-primary" />
            My Tasks
          </Link>
          <Link
            href={`/${ctx.workspace.slug}/analytics`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Analytics
            <ArrowRight className="h-3 w-3" />
          </Link>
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

      {/* Projects row */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FolderKanban className="h-4 w-4 text-primary" />
            Projects ({projects.length})
          </CardTitle>
          <CardDescription>Jump directly into a Kanban board.</CardDescription>
        </CardHeader>
        <CardContent>
          {projects.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No projects yet. Create one from the sidebar to start tracking tasks.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {projects.map((p) => {
                const total = p.tasks.length;
                const done = p.tasks.filter((t) => t.column.category === "DONE").length;
                const pct = total > 0 ? Math.round((done / total) * 100) : 0;
                return (
                  <Link
                    key={p.id}
                    href={`/${ctx.workspace.slug}/projects/${p.id}`}
                    className="flex flex-col gap-3 rounded-lg border p-3.5 transition-colors hover:border-primary/50 hover:bg-accent/40"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: p.color }}
                          />
                          <span className="truncate font-medium">{p.name}</span>
                        </div>
                        <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                          {p.key}
                        </p>
                      </div>
                      <Badge variant="secondary" className="shrink-0">
                        {p._count.tasks} tasks
                      </Badge>
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-muted-foreground">
                        <span>Progress</span>
                        <span className="font-mono">{pct}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${pct}%`, backgroundColor: p.color }}
                        />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Overdue + Activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              Overdue Tasks
            </CardTitle>
            <CardDescription>
              Open tasks past their due date.
            </CardDescription>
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
                    href={`/${ctx.workspace.slug}/projects/${task.project.id}`}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm hover:underline"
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
            <CardDescription>Latest updates across your workspace.</CardDescription>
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
