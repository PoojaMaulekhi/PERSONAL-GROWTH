import { notFound } from "next/navigation";
import { requireWorkspaceBySlug } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { AuditExplorer } from "@/components/admin/audit-explorer";

export default async function AdminAuditPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ctx = await requireWorkspaceBySlug(slug, ["OWNER", "ADMIN"]);
  if (!ctx) {
    notFound();
  }

  const activities = await db.activity.findMany({
    where: { workspaceId: ctx.workspace.id },
    include: {
      actor: { select: { id: true, name: true, email: true, image: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return (
    <AuditExplorer
      workspaceSlug={ctx.workspace.slug}
      items={activities.map((a) => ({
        id: a.id,
        type: a.type,
        metadata: a.metadata as Record<string, unknown> | null,
        projectId: a.projectId,
        taskId: a.taskId,
        createdAt: a.createdAt.toISOString(),
        actor: a.actor,
      }))}
    />
  );
}
