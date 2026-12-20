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
      sprints: {
        orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      },
      columns: {
        orderBy: { order: "asc" },
        include: {
          tasks: {
            orderBy: { order: "asc" },
            include: {
              assignee: {
                select: { id: true, name: true, email: true, image: true },
              },
              creator: {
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
              attachments: {
                orderBy: { createdAt: "desc" },
                include: {
                  uploadedBy: {
                    select: { id: true, name: true, email: true, image: true },
                  },
                },
              },
              blockedBy: {
                include: {
                  blocker: {
                    select: {
                      id: true,
                      number: true,
                      title: true,
                      project: { select: { key: true } },
                      column: { select: { name: true, category: true } },
                    },
                  },
                },
              },
              blocking: {
                include: {
                  blocked: {
                    select: {
                      id: true,
                      number: true,
                      title: true,
                      project: { select: { key: true } },
                      column: { select: { name: true, category: true } },
                    },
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

  const serializedSprints = project.sprints.map((s) => ({
    id: s.id,
    name: s.name,
    goal: s.goal,
    status: s.status,
    startDate: s.startDate ? s.startDate.toISOString() : null,
    endDate: s.endDate ? s.endDate.toISOString() : null,
  }));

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
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
      columnId: t.columnId,
      sprintId: t.sprintId,
      assigneeId: t.assigneeId,
      creatorId: t.creatorId,
      creator: t.creator,
      assignee: t.assignee,
      labels: t.labels,
      subtasks: t.subtasks,
      comments: t.comments.map((c) => ({
        id: c.id,
        content: c.content,
        createdAt: c.createdAt.toISOString(),
        author: c.author,
      })),
      attachments: t.attachments.map((a) => ({
        id: a.id,
        name: a.name,
        url: a.url,
        mimeType: a.mimeType,
        size: a.size,
        createdAt: a.createdAt.toISOString(),
        uploadedBy: a.uploadedBy,
      })),
      blockedBy: t.blockedBy.map((d) => ({
        id: d.id,
        blockerId: d.blockerId,
        blockedId: d.blockedId,
        task: {
          id: d.blocker.id,
          number: d.blocker.number,
          title: d.blocker.title,
          projectKey: d.blocker.project.key,
          columnCategory: d.blocker.column.category,
          columnName: d.blocker.column.name,
        },
      })),
      blocking: t.blocking.map((d) => ({
        id: d.id,
        blockerId: d.blockerId,
        blockedId: d.blockedId,
        task: {
          id: d.blocked.id,
          number: d.blocked.number,
          title: d.blocked.title,
          projectKey: d.blocked.project.key,
          columnCategory: d.blocked.column.category,
          columnName: d.blocked.column.name,
        },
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
      sprints={serializedSprints}
      members={memberships.map((m) => m.user)}
      labels={labels}
      currentUserId={ctx.user.id}
      currentRole={ctx.membership.role}
    />
  );
}
