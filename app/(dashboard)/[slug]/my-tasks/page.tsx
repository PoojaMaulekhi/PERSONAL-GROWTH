import Link from "next/link";
import { notFound } from "next/navigation";
import { format, isPast, isToday } from "date-fns";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  Inbox,
} from "lucide-react";
import { requireWorkspaceBySlug } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { PRIORITY_META } from "@/lib/board-types";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default async function MyTasksPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ctx = await requireWorkspaceBySlug(slug);
  if (!ctx) notFound();

  const tasks = await db.task.findMany({
    where: {
      assigneeId: ctx.user.id,
      project: { workspaceId: ctx.workspace.id },
    },
    include: {
      project: { select: { id: true, name: true, key: true, color: true } },
      column: { select: { name: true, category: true } },
      labels: { select: { id: true, name: true, color: true } },
      subtasks: { select: { completed: true } },
    },
    orderBy: [{ dueDate: "asc" }, { updatedAt: "desc" }],
  });

  const overdue: typeof tasks = [];
  const today: typeof tasks = [];
  const upcoming: typeof tasks = [];
  const backlog: typeof tasks = [];
  const done: typeof tasks = [];

  for (const t of tasks) {
    if (t.column.category === "DONE") {
      done.push(t);
    } else if (!t.dueDate) {
      backlog.push(t);
    } else if (isToday(t.dueDate)) {
      today.push(t);
    } else if (isPast(t.dueDate)) {
      overdue.push(t);
    } else {
      upcoming.push(t);
    }
  }

  const sections = [
    {
      title: "Overdue",
      description: "Needs immediate attention.",
      icon: AlertTriangle,
      iconClass: "text-destructive",
      items: overdue,
    },
    {
      title: "Due Today",
      description: "Scheduled for today.",
      icon: Clock,
      iconClass: "text-amber-500",
      items: today,
    },
    {
      title: "Upcoming",
      description: "Due soon across your projects.",
      icon: Calendar,
      iconClass: "text-blue-500",
      items: upcoming,
    },
    {
      title: "No Due Date",
      description: "Assigned open items without a deadline.",
      icon: Inbox,
      iconClass: "text-muted-foreground",
      items: backlog,
    },
    {
      title: "Completed",
      description: "Tasks you have already wrapped up.",
      icon: CheckCircle2,
      iconClass: "text-emerald-500",
      items: done,
    },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <CheckSquare className="h-6 w-6 text-primary" />
            My Tasks
          </h1>
          <p className="text-sm text-muted-foreground">
            Everything assigned to {ctx.user.name || ctx.user.email} in{" "}
            <span className="font-medium text-foreground">{ctx.workspace.name}</span>.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">{tasks.length} total</Badge>
          <Badge variant="outline" className="text-emerald-600 dark:text-emerald-400">
            {done.length} done
          </Badge>
          {overdue.length > 0 && (
            <Badge variant="destructive">{overdue.length} overdue</Badge>
          )}
        </div>
      </div>

      {tasks.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            You have no tasks assigned yet. Open any project board to pick up or assign tasks.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {sections.map((section) => {
            if (section.items.length === 0) return null;
            const Icon = section.icon;
            return (
              <Card key={section.title}>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Icon className={cn("h-4 w-4", section.iconClass)} />
                    <span>{section.title}</span>
                    <Badge variant="secondary" className="ml-1 font-mono text-[11px]">
                      {section.items.length}
                    </Badge>
                  </CardTitle>
                  <CardDescription>{section.description}</CardDescription>
                </CardHeader>
                <CardContent className="divide-y p-0">
                  {section.items.map((task) => {
                    const meta = PRIORITY_META[task.priority];
                    const subDone = task.subtasks.filter((s) => s.completed).length;
                    return (
                      <Link
                        key={task.id}
                        href={`/${ctx.workspace.slug}/projects/${task.project.id}`}
                        className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 transition-colors hover:bg-accent/40"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: task.project.color }}
                            />
                            <span className="font-mono text-xs text-muted-foreground">
                              {task.project.key}-{task.number}
                            </span>
                            <span className="truncate text-sm font-medium">
                              {task.title}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            <span>{task.project.name}</span>
                            <span>·</span>
                            <span>{task.column.name}</span>
                            {task.subtasks.length > 0 && (
                              <>
                                <span>·</span>
                                <span className="inline-flex items-center gap-1 font-mono">
                                  <CheckSquare className="h-3 w-3" />
                                  {subDone}/{task.subtasks.length}
                                </span>
                              </>
                            )}
                            {task.labels.map((label) => (
                              <span
                                key={label.id}
                                className="inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px]"
                              >
                                <span
                                  className="h-1.5 w-1.5 rounded-full"
                                  style={{ backgroundColor: label.color }}
                                />
                                {label.name}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <Badge
                            variant="outline"
                            className={cn("text-[10px]", meta.badgeClass)}
                          >
                            {meta.label}
                          </Badge>
                          {task.dueDate && (
                            <span
                              className={cn(
                                "text-xs font-medium",
                                section.title === "Overdue"
                                  ? "text-destructive"
                                  : "text-muted-foreground"
                              )}
                            >
                              {format(task.dueDate, "MMM d")}
                            </span>
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
