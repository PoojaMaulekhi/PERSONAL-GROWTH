import { notFound } from "next/navigation";
import { requireWorkspaceBySlug } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { UsersConsole } from "@/components/admin/users-console";

export default async function AdminUsersPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ctx = await requireWorkspaceBySlug(slug, ["OWNER", "ADMIN"]);
  if (!ctx) {
    notFound();
  }

  const [members, invites, tasks, comments] = await Promise.all([
    db.member.findMany({
      where: { workspaceId: ctx.workspace.id },
      include: {
        user: { select: { id: true, name: true, email: true, image: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    db.invite.findMany({
      where: { workspaceId: ctx.workspace.id },
      include: {
        invitedBy: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.task.findMany({
      where: { project: { workspaceId: ctx.workspace.id } },
      select: {
        assigneeId: true,
        column: { select: { category: true } },
      },
    }),
    db.comment.groupBy({
      by: ["authorId"],
      where: { task: { project: { workspaceId: ctx.workspace.id } } },
      _count: { id: true },
    }),
  ]);

  const commentCountMap = new Map(
    comments.map((c) => [c.authorId, c._count.id])
  );

  return (
    <UsersConsole
      workspaceId={ctx.workspace.id}
      currentRole={ctx.membership.role as "OWNER" | "ADMIN"}
      currentUserId={ctx.user.id}
      members={members.map((m) => {
        const assigned = tasks.filter((t) => t.assigneeId === m.user.id);
        return {
          id: m.id,
          role: m.role,
          joinedAt: m.createdAt.toISOString(),
          openTasks: assigned.filter((t) => t.column.category !== "DONE").length,
          doneTasks: assigned.filter((t) => t.column.category === "DONE").length,
          comments: commentCountMap.get(m.user.id) ?? 0,
          user: m.user,
        };
      })}
      invites={invites.map((i) => ({
        id: i.id,
        email: i.email,
        role: i.role,
        token: i.token,
        expiresAt: i.expiresAt.toISOString(),
        acceptedAt: i.acceptedAt ? i.acceptedAt.toISOString() : null,
        invitedByName: i.invitedBy.name || i.invitedBy.email,
      }))}
    />
  );
}
