import { notFound } from "next/navigation";
import { requireWorkspaceBySlug } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { TaskFlowDemoPlayer } from "@/components/guide/taskflow-demo-player";

export default async function WorkspaceGuidePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ctx = await requireWorkspaceBySlug(slug);
  if (!ctx) {
    notFound();
  }

  const [projects, tasks, members, webhooks] = await Promise.all([
    db.project.count({ where: { workspaceId: ctx.workspace.id } }),
    db.task.count({ where: { project: { workspaceId: ctx.workspace.id } } }),
    db.member.count({ where: { workspaceId: ctx.workspace.id } }),
    db.webhook.count({ where: { workspaceId: ctx.workspace.id } }),
  ]);

  const isAdmin =
    ctx.membership.role === "OWNER" || ctx.membership.role === "ADMIN";

  return (
    <TaskFlowDemoPlayer
      workspaceName={ctx.workspace.name}
      workspaceSlug={ctx.workspace.slug}
      isAdmin={isAdmin}
      stats={{ projects, tasks, members, webhooks }}
    />
  );
}
