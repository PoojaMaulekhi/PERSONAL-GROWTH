import { notFound } from "next/navigation";
import { requireWorkspaceBySlug } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { KanbanBoard } from "@/components/board/kanban-board";

export default async function ProjectBoardPage({
  params,
}: {
  params: Promise<{ slug: string; projectId: string }>;
}) {
  const { slug, projectId } = await params;
  const ctx = await requireWorkspaceBySlug(slug);
  if (!ctx) {
    notFound();
  }

  const project = await db.project.findUnique({
    where: { id: projectId, workspaceId: ctx.workspace.id },
    include: {
      columns: {
        orderBy: { order: "asc" },
        include: {
          tasks: {
            orderBy: { order: "asc" },
            include: {
              assignee: {
                select: { id: true, name: true, email: true, image: true },
              },
              labels: {
                select: { id: true, name: true, color: true },
              },
              subtasks: {
                orderBy: { order: "asc" },
                select: { id: true, title: true, completed: true, order: true },
              },
              comments: {
                orderBy: { createdAt: "asc" },
                include: {
                  author: {
                    select: { id: true, name: true, email: true, image: true },
                  },
                },
              },
              activities: {
                orderBy: { createdAt: "desc" },
                take: 15,
                include: {
                  actor: {
                    select: { id: true, name: true, email: true, image: true },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!project) {
    notFound();
  }

  const [memberships, labels] = await Promise.all([
    db.member.findMany({
      where: { workspaceId: ctx.workspace.id },
      include: {
        user: { select: { id: true, name: true, email: true, image: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    db.label.findMany({
      where: { workspaceId: ctx.workspace.id },
      select: { id: true, name: true, color: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const serializedColumns = project.columns.map((col) => ({
    id: col.id,
    name: col.name,
    category: col.category,
    order: col.order,
    tasks: col.tasks.map((t) => ({
      id: t.id,
      number: t.number,
      title: t.title,
      description: t.description,
      priority: t.priority,
      order: t.order,
      estimate: t.estimate,
      dueDate: t.dueDate ? t.dueDate.toISOString() : null,
      columnId: t.columnId,
      assigneeId: t.assigneeId,
      creatorId: t.creatorId,
      assignee: t.assignee,
      labels: t.labels,
      subtasks: t.subtasks,
      comments: t.comments.map((c) => ({
        id: c.id,
        content: c.content,
        createdAt: c.createdAt.toISOString(),
        author: c.author,
      })),
      activities: t.activities.map((a) => ({
        id: a.id,
        type: a.type,
        metadata: a.metadata as Record<string, unknown> | null,
        createdAt: a.createdAt.toISOString(),
        actor: a.actor,
      })),
    })),
  }));

  return (
    <KanbanBoard
      workspaceSlug={ctx.workspace.slug}
      project={{
        id: project.id,
        name: project.name,
        key: project.key,
        description: project.description,
        color: project.color,
      }}
      initialColumns={serializedColumns}
      members={memberships.map((m) => m.user)}
      labels={labels}
      currentUserId={ctx.user.id}
      currentRole={ctx.membership.role}
    />
  );
}
