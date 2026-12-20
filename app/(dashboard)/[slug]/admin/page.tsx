import { notFound } from "next/navigation";
import {
  Activity as ActivityIcon,
  CheckSquare,
  FolderKanban,
  GitBranch,
  MessageSquare,
  Paperclip,
  Repeat,
  Tag,
  UserPlus,
  Users,
  Webhook,
} from "lucide-react";
import { requireWorkspaceBySlug } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageDirectory } from "@/components/admin/page-directory";

export default async function AdminOverviewPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ctx = await requireWorkspaceBySlug(slug, ["OWNER", "ADMIN"]);
  if (!ctx) {
    notFound();
  }

  const [
    projects,
    memberships,
    sprintCount,
    activeSprintCount,
    taskCount,
    subtaskCount,
    commentCount,
    attachmentCount,
    dependencyCount,
    labelCount,
    webhookCount,
    activeWebhookCount,
    pendingInviteCount,
    activityCount,
  ] = await Promise.all([
    db.project.findMany({
      where: { workspaceId: ctx.workspace.id },
      include: { _count: { select: { tasks: true } } },
      orderBy: { createdAt: "asc" },
    }),
    db.member.findMany({
      where: { userId: ctx.user.id },
      include: {
        workspace: { select: { slug: true, name: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    db.sprint.count({ where: { project: { workspaceId: ctx.workspace.id } } }),
    db.sprint.count({
      where: { project: { workspaceId: ctx.workspace.id }, status: "ACTIVE" },
    }),
    db.task.count({ where: { project: { workspaceId: ctx.workspace.id } } }),
    db.subtask.count({
      where: { task: { project: { workspaceId: ctx.workspace.id } } },
    }),
    db.comment.count({
      where: { task: { project: { workspaceId: ctx.workspace.id } } },
    }),
    db.attachment.count({
      where: { task: { project: { workspaceId: ctx.workspace.id } } },
    }),
    db.taskDependency.count({
      where: { blocked: { project: { workspaceId: ctx.workspace.id } } },
    }),
    db.label.count({ where: { workspaceId: ctx.workspace.id } }),
    db.webhook.count({ where: { workspaceId: ctx.workspace.id } }),
    db.webhook.count({ where: { workspaceId: ctx.workspace.id, active: true } }),
    db.invite.count({
      where: {
        workspaceId: ctx.workspace.id,
        acceptedAt: null,
        expiresAt: { gt: new Date() },
      },
    }),
    db.activity.count({ where: { workspaceId: ctx.workspace.id } }),
  ]);

  const memberCount = await db.member.count({
    where: { workspaceId: ctx.workspace.id },
  });

  return (
    <div className="space-y-8">
      {/* Primary System Stats */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {[
          { label: "Projects", value: projects.length, sub: "Active boards", icon: FolderKanban },
          { label: "Sprints", value: sprintCount, sub: `${activeSprintCount} active`, icon: Repeat },
          { label: "Tasks", value: taskCount, sub: `${subtaskCount} subtasks`, icon: CheckSquare },
          { label: "Members", value: memberCount, sub: `${pendingInviteCount} pending`, icon: Users },
          { label: "Webhooks", value: webhookCount, sub: `${activeWebhookCount} enabled`, icon: Webhook },
          { label: "Audit Logs", value: activityCount, sub: "Recorded events", icon: ActivityIcon },
        ].map((stat, i) => {
          const Icon = stat.icon;
          return (
            <Card
              key={stat.label}
              className={`card-interactive animate-fade-up stagger-${i + 1}`}
            >
              <CardHeader className="flex flex-row items-center justify-between pb-1.5">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  {stat.label}
                </CardTitle>
                <Icon className="h-3.5 w-3.5 text-primary" />
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{stat.value}</p>
                <p className="text-[11px] text-muted-foreground">{stat.sub}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Secondary Database Entities Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="flex items-center gap-2.5 rounded-xl border bg-card px-3.5 py-2.5 text-xs">
          <GitBranch className="h-4 w-4 text-primary" />
          <span className="text-muted-foreground">Dependencies:</span>
          <strong className="ml-auto">{dependencyCount}</strong>
        </div>
        <div className="flex items-center gap-2.5 rounded-xl border bg-card px-3.5 py-2.5 text-xs">
          <Paperclip className="h-4 w-4 text-primary" />
          <span className="text-muted-foreground">Attachments:</span>
          <strong className="ml-auto">{attachmentCount}</strong>
        </div>
        <div className="flex items-center gap-2.5 rounded-xl border bg-card px-3.5 py-2.5 text-xs">
          <MessageSquare className="h-4 w-4 text-primary" />
          <span className="text-muted-foreground">Comments:</span>
          <strong className="ml-auto">{commentCount}</strong>
        </div>
        <div className="flex items-center gap-2.5 rounded-xl border bg-card px-3.5 py-2.5 text-xs">
          <Tag className="h-4 w-4 text-primary" />
          <span className="text-muted-foreground">Labels:</span>
          <strong className="ml-auto">{labelCount}</strong>
        </div>
      </div>

      {/* Page Directory */}
      <PageDirectory
        workspaceSlug={ctx.workspace.slug}
        projects={projects.map((p) => ({
          id: p.id,
          name: p.name,
          key: p.key,
          color: p.color,
          taskCount: p._count.tasks,
        }))}
        workspaces={memberships.map((m) => ({
          slug: m.workspace.slug,
          name: m.workspace.name,
          role: m.role,
        }))}
        pendingInviteCount={pendingInviteCount}
      />

      {/* Helpful footnote for dynamic routes */}
      <div className="flex items-center gap-2 rounded-xl border bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
        <UserPlus className="h-4 w-4 shrink-0 text-primary" />
        <span>
          Dynamic invite links (<code className="rounded bg-muted px-1 py-0.5 font-mono">/invite/[token]</code>) and task deep links (<code className="rounded bg-muted px-1 py-0.5 font-mono">?task=[id]</code>) are generated automatically inside <strong>Users &amp; Invites</strong> and each project board.
        </span>
      </div>
    </div>
  );
}
