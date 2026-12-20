import { notFound } from "next/navigation";
import { requireWorkspaceBySlug } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { AllTasksExplorer } from "@/components/board/all-tasks-explorer";

export default async function WorkspaceAllTasksPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ctx = await requireWorkspaceBySlug(slug);
  if (!ctx) {
    notFound();
  }

  const [projects, members, tasks] = await Promise.all([
    db.project.findMany({
      where: { workspaceId: ctx.workspace.id },
      select: { id: true, name: true, key: true },
      orderBy: { createdAt: "asc" },
    }),
    db.member.findMany({
      where: { workspaceId: ctx.workspace.id },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    db.task.findMany({
      where: { project: { workspaceId: ctx.workspace.id } },
      orderBy: { updatedAt: "desc" },
      include: {
        project: { select: { id: true, key: true, name: true, color: true } },
        column: { select: { name: true, category: true } },
        sprint: { select: { name: true } },
        assignee: { select: { id: true, name: true, email: true, image: true } },
        labels: { select: { id: true, name: true, color: true } },
        subtasks: { select: { completed: true } },
        blockedBy: {
          select: {
            blocker: { select: { column: { select: { category: true } } } },
          },
        },
        _count: {
          select: { comments: true, attachments: true },
        },
      },
    }),
  ]);

  return (
    <AllTasksExplorer
      workspaceSlug={ctx.workspace.slug}
      currentUserId={ctx.user.id}
      projects={projects}
      members={members.map((m) => m.user)}
      tasks={tasks.map((t) => ({
        id: t.id,
        number: t.number,
        title: t.title,
        priority: t.priority,
        estimate: t.estimate,
        dueDate: t.dueDate ? t.dueDate.toISOString() : null,
        updatedAt: t.updatedAt.toISOString(),
        project: t.project,
        column: t.column,
        sprintName: t.sprint?.name ?? null,
        assignee: t.assignee,
        labels: t.labels,
        subtasksDone: t.subtasks.filter((s) => s.completed).length,
        subtasksTotal: t.subtasks.length,
        commentsCount: t._count.comments,
        attachmentsCount: t._count.attachments,
        openBlockersCount: t.blockedBy.filter(
          (d) => d.blocker.column.category !== "DONE"
        ).length,
      }))}
    />
  );
}
