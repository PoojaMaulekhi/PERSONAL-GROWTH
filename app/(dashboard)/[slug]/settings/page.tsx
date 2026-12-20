import { notFound } from "next/navigation";
import { requireWorkspaceBySlug } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { WorkspaceSettings } from "@/components/settings/workspace-settings";

export default async function WorkspaceSettingsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ctx = await requireWorkspaceBySlug(slug);
  if (!ctx) {
    notFound();
  }

  const [members, invites, labels, webhooks, projectCount, taskCount] =
    await Promise.all([
      db.member.findMany({
        where: { workspaceId: ctx.workspace.id },
        include: {
          user: { select: { id: true, name: true, email: true, image: true } },
        },
        orderBy: { createdAt: "asc" },
      }),
      db.invite.findMany({
        where: {
          workspaceId: ctx.workspace.id,
          acceptedAt: null,
          expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: "desc" },
      }),
      db.label.findMany({
        where: { workspaceId: ctx.workspace.id },
        include: {
          _count: { select: { tasks: true } },
        },
        orderBy: { name: "asc" },
      }),
      db.webhook.findMany({
        where: { workspaceId: ctx.workspace.id },
        select: {
          id: true,
          name: true,
          url: true,
          events: true,
          active: true,
          lastTriggeredAt: true,
          lastStatus: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      db.project.count({ where: { workspaceId: ctx.workspace.id } }),
      db.task.count({ where: { project: { workspaceId: ctx.workspace.id } } }),
    ]);

  return (
    <WorkspaceSettings
      workspace={{
        id: ctx.workspace.id,
        name: ctx.workspace.name,
        slug: ctx.workspace.slug,
        createdAt: ctx.workspace.createdAt.toISOString(),
      }}
      stats={{
        projectCount,
        taskCount,
        memberCount: members.length,
        labelCount: labels.length,
        pendingInviteCount: invites.length,
      }}
      currentRole={ctx.membership.role}
      currentUserId={ctx.user.id}
      members={members.map((m) => ({
        id: m.id,
        role: m.role,
        joinedAt: m.createdAt.toISOString(),
        user: m.user,
      }))}
      invites={invites.map((i) => ({
        id: i.id,
        email: i.email,
        role: i.role,
        token: i.token,
        expiresAt: i.expiresAt.toISOString(),
      }))}
      labels={labels.map((l) => ({
        id: l.id,
        name: l.name,
        color: l.color,
        taskCount: l._count.tasks,
      }))}
      webhooks={webhooks.map((w) => ({
        ...w,
        lastTriggeredAt: w.lastTriggeredAt
          ? w.lastTriggeredAt.toISOString()
          : null,
      }))}
    />
  );
}
