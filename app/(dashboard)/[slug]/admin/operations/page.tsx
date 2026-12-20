import Link from "next/link";
import { notFound } from "next/navigation";
import { format, formatDistanceToNow } from "date-fns";
import {
  ArrowUpRight,
  Ban,
  FolderKanban,
  Repeat,
  Webhook,
} from "lucide-react";
import { requireWorkspaceBySlug } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { getDueStatus } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PagePreviewButton } from "@/components/admin/page-preview-dialog";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default async function AdminOperationsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ctx = await requireWorkspaceBySlug(slug, ["OWNER", "ADMIN"]);
  if (!ctx) {
    notFound();
  }

  const now = new Date();

  const [projects, sprints, webhooks, dependencies] = await Promise.all([
    db.project.findMany({
      where: { workspaceId: ctx.workspace.id },
      orderBy: { createdAt: "asc" },
      include: {
        columns: { select: { id: true } },
        sprints: {
          where: { status: "ACTIVE" },
          select: { name: true },
          take: 1,
        },
        tasks: {
          select: {
            estimate: true,
            dueDate: true,
            column: { select: { category: true } },
          },
        },
      },
    }),
    db.sprint.findMany({
      where: { project: { workspaceId: ctx.workspace.id } },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      include: {
        project: { select: { id: true, name: true, key: true, color: true } },
        tasks: {
          select: {
            estimate: true,
            column: { select: { category: true } },
          },
        },
      },
    }),
    db.webhook.findMany({
      where: { workspaceId: ctx.workspace.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        url: true,
        events: true,
        active: true,
        lastStatus: true,
        lastTriggeredAt: true,
      },
    }),
    db.taskDependency.findMany({
      where: {
        blocked: {
          project: { workspaceId: ctx.workspace.id },
          column: { category: { not: "DONE" } },
        },
        blocker: {
          column: { category: { not: "DONE" } },
        },
      },
      include: {
        blocked: {
          select: {
            id: true,
            number: true,
            title: true,
            project: { select: { id: true, key: true } },
            column: { select: { name: true } },
          },
        },
        blocker: {
          select: {
            id: true,
            number: true,
            title: true,
            project: { select: { id: true, key: true } },
            column: { select: { name: true } },
          },
        },
      },
      take: 30,
    }),
  ]);

  return (
    <div className="space-y-6">
      {/* All Projects Table */}
      <Card className="animate-fade-up">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FolderKanban className="h-4 w-4 text-primary" />
            Projects Overview ({projects.length})
          </CardTitle>
          <CardDescription>
            Health metrics, active sprint, columns, and direct links to each board.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {projects.length === 0 ? (
            <p className="text-sm text-muted-foreground">No projects yet.</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Project</th>
                    <th className="px-4 py-2.5 font-medium">Active Sprint</th>
                    <th className="px-4 py-2.5 font-medium">Progress</th>
                    <th className="px-4 py-2.5 font-medium">Points</th>
                    <th className="px-4 py-2.5 font-medium">Overdue</th>
                    <th className="px-4 py-2.5 text-right font-medium">Open</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {projects.map((p) => {
                    const total = p.tasks.length;
                    const done = p.tasks.filter(
                      (t) => t.column.category === "DONE"
                    ).length;
                    const overdue = p.tasks.filter(
                      (t) =>
                        getDueStatus(t.dueDate, t.column.category === "DONE", now) ===
                        "overdue"
                    ).length;
                    const pts = p.tasks.reduce((s, t) => s + (t.estimate ?? 0), 0);
                    const pct = total > 0 ? Math.round((done / total) * 100) : 0;

                    return (
                      <tr key={p.id} className="transition-colors hover:bg-accent/30">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: p.color }}
                            />
                            <span className="font-medium">{p.name}</span>
                            <Badge variant="secondary" className="font-mono text-[10px]">
                              {p.key}
                            </Badge>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {p.sprints[0]?.name ?? "—"}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex min-w-[120px] items-center gap-2">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                              <div
                                className="animate-bar-grow h-full rounded-full"
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: p.color,
                                }}
                              />
                            </div>
                            <span className="text-xs font-medium">{pct}%</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                          {pts}pt
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {overdue > 0 ? (
                            <Badge variant="destructive" className="text-[10px]">
                              {overdue} late
                            </Badge>
                          ) : (
                            <span className="text-emerald-600 dark:text-emerald-400">
                              On track
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <PagePreviewButton
                              title={`${p.name} (${p.key})`}
                              path={`/${ctx.workspace.slug}/projects/${p.id}`}
                              size="sm"
                              variant="outline"
                              className="h-8 text-xs"
                            />
                            <Button asChild size="sm" variant="secondary" className="h-8 text-xs">
                              <Link href={`/${ctx.workspace.slug}/projects/${p.id}`}>
                                Open
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              </Link>
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Active Blockers Monitor */}
      <Card className="animate-fade-up stagger-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Ban className="h-4 w-4 text-destructive" />
            Active Blocked Tasks ({dependencies.length})
          </CardTitle>
          <CardDescription>
            Open tasks currently waiting on an unfinished dependency blocker.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {dependencies.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Zero active blockers — everything can move freely.
            </p>
          ) : (
            <div className="divide-y rounded-lg border">
              {dependencies.map((d) => (
                <div
                  key={d.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3 text-xs"
                >
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                    <Link
                      href={`/${ctx.workspace.slug}/projects/${d.blocked.project.id}?task=${d.blocked.id}`}
                      className="font-medium hover:underline"
                    >
                      <span className="mr-1 font-mono text-destructive">
                        {d.blocked.project.key}-{d.blocked.number}
                      </span>
                      {d.blocked.title}
                    </Link>
                    <span className="text-muted-foreground">is blocked by</span>
                    <Link
                      href={`/${ctx.workspace.slug}/projects/${d.blocker.project.id}?task=${d.blocker.id}`}
                      className="font-medium hover:underline"
                    >
                      <span className="mr-1 font-mono text-primary">
                        {d.blocker.project.key}-{d.blocker.number}
                      </span>
                      {d.blocker.title}
                    </Link>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Badge variant="outline" className="text-[10px]">
                      Blocker: {d.blocker.column.name}
                    </Badge>
                    <PagePreviewButton
                      title={`${d.blocked.project.key}-${d.blocked.number} · ${d.blocked.title}`}
                      path={`/${ctx.workspace.slug}/projects/${d.blocked.project.id}?task=${d.blocked.id}`}
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Sprints across workspace */}
        <Card className="animate-fade-up stagger-3">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Repeat className="h-4 w-4 text-primary" />
              All Sprints ({sprints.length})
            </CardTitle>
            <CardDescription>Cycles across every project.</CardDescription>
          </CardHeader>
          <CardContent>
            {sprints.length === 0 ? (
              <p className="text-sm text-muted-foreground">No sprints created yet.</p>
            ) : (
              <div className="divide-y rounded-lg border">
                {sprints.map((s) => {
                  const total = s.tasks.length;
                  const done = s.tasks.filter(
                    (t) => t.column.category === "DONE"
                  ).length;
                  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
                  return (
                    <div key={s.id} className="space-y-1.5 p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          href={`/${ctx.workspace.slug}/projects/${s.project.id}`}
                          className="truncate font-semibold hover:underline"
                        >
                          {s.name}
                        </Link>
                        <Badge
                          variant={
                            s.status === "ACTIVE"
                              ? "default"
                              : s.status === "COMPLETED"
                                ? "secondary"
                                : "outline"
                          }
                          className="text-[10px]"
                        >
                          {s.status}
                        </Badge>
                      </div>
                      <p className="text-muted-foreground">
                        {s.project.name} ({s.project.key}) · {done}/{total} done ({pct}%)
                        {s.endDate ? ` · Ends ${format(s.endDate, "MMM d")}` : ""}
                      </p>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="animate-bar-grow h-full rounded-full"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: s.project.color,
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

        {/* Webhooks overview */}
        <Card className="animate-fade-up stagger-4">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Webhook className="h-4 w-4 text-primary" />
                Webhooks ({webhooks.length})
              </CardTitle>
              <CardDescription>Outgoing event delivery health.</CardDescription>
            </div>
            <div className="flex items-center gap-1.5">
              <PagePreviewButton
                title="Workspace Settings (Webhooks)"
                path={`/${ctx.workspace.slug}/settings`}
                size="sm"
                variant="ghost"
                className="h-8 text-xs"
              />
              <Button asChild size="sm" variant="outline">
                <Link href={`/${ctx.workspace.slug}/settings`}>Manage</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {webhooks.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No webhooks configured yet.
              </p>
            ) : (
              <div className="divide-y rounded-lg border">
                {webhooks.map((w) => {
                  const ok =
                    w.lastStatus !== null &&
                    w.lastStatus >= 200 &&
                    w.lastStatus < 300;
                  return (
                    <div key={w.id} className="space-y-1 p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">{w.name}</span>
                        <div className="flex items-center gap-1.5">
                          <Badge
                            variant={w.active ? "default" : "secondary"}
                            className="text-[10px]"
                          >
                            {w.active ? "Active" : "Paused"}
                          </Badge>
                          {w.lastStatus !== null && (
                            <Badge
                              variant={ok ? "secondary" : "destructive"}
                              className="font-mono text-[10px]"
                            >
                              {w.lastStatus === 0 ? "ERR" : `HTTP ${w.lastStatus}`}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <p className="truncate font-mono text-muted-foreground">
                        {w.url}
                      </p>
                      <p className="text-muted-foreground">
                        {w.events.length} events
                        {w.lastTriggeredAt
                          ? ` · Last sent ${formatDistanceToNow(w.lastTriggeredAt, { addSuffix: true })}`
                          : " · Never triggered"}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
