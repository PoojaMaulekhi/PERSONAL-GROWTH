"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireWorkspaceRole } from "@/lib/auth-guard";
import { logActivity } from "@/lib/activity";
import { dispatchWebhookEvent } from "@/lib/webhooks";
import { sendTaskAssignedEmail } from "@/lib/mail";

function notifyTaskAssignee(params: {
  assigneeId: string;
  actorId: string;
  assignerName: string;
  workspaceName: string;
  workspaceSlug: string;
  projectId: string;
  taskId: string;
  taskKey: string;
  taskTitle: string;
  priority: string;
  dueDate: Date | null;
}) {
  if (params.assigneeId === params.actorId) return;
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const taskUrl = `${baseUrl}/${params.workspaceSlug}/projects/${params.projectId}?task=${params.taskId}`;

  void db.user
    .findUnique({
      where: { id: params.assigneeId },
      select: { email: true, name: true },
    })
    .then((assignee) => {
      if (!assignee?.email) return;
      return sendTaskAssignedEmail({
        to: assignee.email,
        assigneeName: assignee.name || assignee.email,
        assignerName: params.assignerName,
        workspaceName: params.workspaceName,
        taskKey: params.taskKey,
        taskTitle: params.taskTitle,
        priority: params.priority,
        dueDate: params.dueDate,
        taskUrl,
      });
    })
    .catch((err) => {
      console.error("[TaskFlow Assignee Notify Error]", err);
    });
}
import {
  bulkDeleteTasksSchema,
  bulkUpdateTasksSchema,
  createTaskSchema,
  moveTaskSchema,
  updateTaskSchema,
} from "@/lib/validators";
import { ActionResult, fail, ok } from "@/lib/action-result";

export async function createTaskAction(
  input: unknown
): Promise<ActionResult<{ id: string; number: number }>> {
  const parsed = createTaskSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid task data");
  }

  try {
    const project = await db.project.findUnique({
      where: { id: parsed.data.projectId },
      select: { id: true, key: true, workspaceId: true },
    });
    if (!project) return fail("Project not found.");

    const { user, workspace } = await requireWorkspaceRole(project.workspaceId, [
      "OWNER",
      "ADMIN",
      "MEMBER",
    ]);

    const column = await db.column.findUnique({
      where: { id: parsed.data.columnId, projectId: project.id },
      select: { id: true },
    });
    if (!column) return fail("Column not found in this project.");

    if (parsed.data.sprintId) {
      const sprint = await db.sprint.findUnique({
        where: { id: parsed.data.sprintId, projectId: project.id },
        select: { id: true },
      });
      if (!sprint) return fail("Sprint not found in this project.");
    }

    const task = await db.$transaction(async (tx) => {
      const [maxNum, maxOrder] = await Promise.all([
        tx.task.aggregate({
          where: { projectId: project.id },
          _max: { number: true },
        }),
        tx.task.aggregate({
          where: { columnId: column.id },
          _max: { order: true },
        }),
      ]);

      return tx.task.create({
        data: {
          projectId: project.id,
          columnId: column.id,
          sprintId: parsed.data.sprintId ?? null,
          creatorId: user.id,
          number: (maxNum._max.number ?? 0) + 1,
          order: (maxOrder._max.order ?? -1) + 1,
          title: parsed.data.title,
          description: parsed.data.description,
          priority: parsed.data.priority,
          estimate: parsed.data.estimate ?? null,
          assigneeId: parsed.data.assigneeId ?? null,
          dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
          labels: parsed.data.labelIds?.length
            ? { connect: parsed.data.labelIds.map((id) => ({ id })) }
            : undefined,
        },
      });
    });

    await logActivity({
      type: "TASK_CREATED",
      workspaceId: workspace.id,
      projectId: project.id,
      taskId: task.id,
      actorId: user.id,
      metadata: { title: task.title, key: `${project.key}-${task.number}` },
    });

    void dispatchWebhookEvent(workspace.id, "task.created", {
      taskId: task.id,
      key: `${project.key}-${task.number}`,
      title: task.title,
      priority: task.priority,
      projectId: project.id,
      sprintId: task.sprintId,
    });

    if (task.assigneeId) {
      notifyTaskAssignee({
        assigneeId: task.assigneeId,
        actorId: user.id,
        assignerName: user.name || user.email,
        workspaceName: workspace.name,
        workspaceSlug: workspace.slug,
        projectId: project.id,
        taskId: task.id,
        taskKey: `${project.key}-${task.number}`,
        taskTitle: task.title,
        priority: task.priority,
        dueDate: task.dueDate,
      });
    }

    revalidatePath(`/${workspace.slug}`);
    revalidatePath(`/${workspace.slug}/projects/${project.id}`);
    return ok({ id: task.id, number: task.number });
  } catch (error) {
    return fail(error);
  }
}

export async function updateTaskAction(
  input: unknown
): Promise<ActionResult<undefined>> {
  const parsed = updateTaskSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid task update");
  }

  try {
    const existing = await db.task.findUnique({
      where: { id: parsed.data.taskId },
      include: { project: { select: { id: true, key: true, workspaceId: true } } },
    });
    if (!existing) return fail("Task not found.");

    const { user, workspace } = await requireWorkspaceRole(
      existing.project.workspaceId,
      ["OWNER", "ADMIN", "MEMBER"]
    );

    if (parsed.data.columnId) {
      const col = await db.column.findUnique({
        where: { id: parsed.data.columnId, projectId: existing.project.id },
      });
      if (!col) return fail("Invalid target column.");
    }

    if (parsed.data.sprintId) {
      const sp = await db.sprint.findUnique({
        where: { id: parsed.data.sprintId, projectId: existing.project.id },
      });
      if (!sp) return fail("Invalid target sprint.");
    }

    await db.task.update({
      where: { id: existing.id },
      data: {
        title: parsed.data.title,
        description: parsed.data.description,
        priority: parsed.data.priority,
        estimate:
          parsed.data.estimate === undefined ? undefined : parsed.data.estimate,
        assigneeId:
          parsed.data.assigneeId === undefined ? undefined : parsed.data.assigneeId,
        columnId: parsed.data.columnId,
        sprintId:
          parsed.data.sprintId === undefined ? undefined : parsed.data.sprintId,
        dueDate:
          parsed.data.dueDate === undefined
            ? undefined
            : parsed.data.dueDate
              ? new Date(parsed.data.dueDate)
              : null,
        labels:
          parsed.data.labelIds === undefined
            ? undefined
            : { set: parsed.data.labelIds.map((id) => ({ id })) },
      },
    });

    await logActivity({
      type: "TASK_UPDATED",
      workspaceId: workspace.id,
      projectId: existing.project.id,
      taskId: existing.id,
      actorId: user.id,
      metadata: {
        title: parsed.data.title ?? existing.title,
        key: `${existing.project.key}-${existing.number}`,
      },
    });

    void dispatchWebhookEvent(workspace.id, "task.updated", {
      taskId: existing.id,
      key: `${existing.project.key}-${existing.number}`,
      title: parsed.data.title ?? existing.title,
      projectId: existing.project.id,
    });

    if (
      parsed.data.assigneeId &&
      parsed.data.assigneeId !== existing.assigneeId
    ) {
      const nextDueDate =
        parsed.data.dueDate === undefined
          ? existing.dueDate
          : parsed.data.dueDate
            ? new Date(parsed.data.dueDate)
            : null;
      notifyTaskAssignee({
        assigneeId: parsed.data.assigneeId,
        actorId: user.id,
        assignerName: user.name || user.email,
        workspaceName: workspace.name,
        workspaceSlug: workspace.slug,
        projectId: existing.project.id,
        taskId: existing.id,
        taskKey: `${existing.project.key}-${existing.number}`,
        taskTitle: parsed.data.title ?? existing.title,
        priority: parsed.data.priority ?? existing.priority,
        dueDate: nextDueDate,
      });
    }

    revalidatePath(`/${workspace.slug}`);
    revalidatePath(`/${workspace.slug}/projects/${existing.project.id}`);
    return ok();
  } catch (error) {
    return fail(error);
  }
}

export async function moveTaskAction(
  input: unknown
): Promise<ActionResult<undefined>> {
  const parsed = moveTaskSchema.safeParse(input);
  if (!parsed.success) {
    return fail("Invalid move payload");
  }

  try {
    const project = await db.project.findUnique({
      where: { id: parsed.data.projectId },
      select: { id: true, key: true, workspaceId: true },
    });
    if (!project) return fail("Project not found.");

    const { user, workspace } = await requireWorkspaceRole(project.workspaceId, [
      "OWNER",
      "ADMIN",
      "MEMBER",
    ]);

    const task = await db.task.findUnique({
      where: { id: parsed.data.taskId, projectId: project.id },
      include: { column: { select: { id: true, name: true } } },
    });
    if (!task) return fail("Task not found.");

    const targetCol = await db.column.findUnique({
      where: { id: parsed.data.targetColumnId, projectId: project.id },
      select: { id: true, name: true },
    });
    if (!targetCol) return fail("Target column not found.");

    await db.$transaction(async (tx) => {
      await Promise.all(
        parsed.data.targetOrderedTaskIds.map((id, index) =>
          tx.task.update({
            where: { id, projectId: project.id },
            data: { columnId: targetCol.id, order: index },
          })
        )
      );

      if (
        parsed.data.sourceColumnId &&
        parsed.data.sourceColumnId !== targetCol.id &&
        parsed.data.sourceOrderedTaskIds?.length
      ) {
        await Promise.all(
          parsed.data.sourceOrderedTaskIds.map((id, index) =>
            tx.task.update({
              where: { id, projectId: project.id },
              data: { order: index },
            })
          )
        );
      }
    });

    if (task.columnId !== targetCol.id) {
      await logActivity({
        type: "TASK_MOVED",
        workspaceId: workspace.id,
        projectId: project.id,
        taskId: task.id,
        actorId: user.id,
        metadata: {
          key: `${project.key}-${task.number}`,
          fromColumn: task.column.name,
          toColumn: targetCol.name,
        },
      });

      void dispatchWebhookEvent(workspace.id, "task.moved", {
        taskId: task.id,
        key: `${project.key}-${task.number}`,
        fromColumn: task.column.name,
        toColumn: targetCol.name,
        projectId: project.id,
      });
    }

    revalidatePath(`/${workspace.slug}`);
    revalidatePath(`/${workspace.slug}/projects/${project.id}`);
    return ok();
  } catch (error) {
    return fail(error);
  }
}

export async function deleteTaskAction(
  taskId: string
): Promise<ActionResult<undefined>> {
  const parsed = z.string().cuid().safeParse(taskId);
  if (!parsed.success) return fail("Invalid task ID");

  try {
    const task = await db.task.findUnique({
      where: { id: parsed.data },
      include: { project: { select: { id: true, workspaceId: true } } },
    });
    if (!task) return fail("Task not found.");

    const { user, membership, workspace } = await requireWorkspaceRole(
      task.project.workspaceId,
      ["OWNER", "ADMIN", "MEMBER"]
    );

    if (
      membership.role === "MEMBER" &&
      task.creatorId !== user.id
    ) {
      return fail("Members can only delete tasks they created.");
    }

    await db.task.delete({ where: { id: task.id } });

    void dispatchWebhookEvent(workspace.id, "task.deleted", {
      taskId: task.id,
      projectId: task.project.id,
    });

    revalidatePath(`/${workspace.slug}`);
    revalidatePath(`/${workspace.slug}/projects/${task.project.id}`);
    return ok();
  } catch (error) {
    return fail(error);
  }
}

export async function duplicateTaskAction(
  taskId: string
): Promise<ActionResult<{ id: string; number: number }>> {
  const parsed = z.string().cuid().safeParse(taskId);
  if (!parsed.success) return fail("Invalid task ID");

  try {
    const source = await db.task.findUnique({
      where: { id: parsed.data },
      include: {
        project: { select: { id: true, key: true, workspaceId: true } },
        labels: { select: { id: true } },
        subtasks: { orderBy: { order: "asc" } },
      },
    });
    if (!source) return fail("Task not found.");

    const { user, workspace } = await requireWorkspaceRole(
      source.project.workspaceId,
      ["OWNER", "ADMIN", "MEMBER"]
    );

    const duplicated = await db.$transaction(async (tx) => {
      const [maxNum, maxOrder] = await Promise.all([
        tx.task.aggregate({
          where: { projectId: source.project.id },
          _max: { number: true },
        }),
        tx.task.aggregate({
          where: { columnId: source.columnId },
          _max: { order: true },
        }),
      ]);

      return tx.task.create({
        data: {
          projectId: source.project.id,
          columnId: source.columnId,
          creatorId: user.id,
          assigneeId: source.assigneeId,
          number: (maxNum._max.number ?? 0) + 1,
          order: (maxOrder._max.order ?? -1) + 1,
          title: `Copy of ${source.title}`.slice(0, 160),
          description: source.description,
          priority: source.priority,
          estimate: source.estimate,
          dueDate: source.dueDate,
          labels: source.labels.length
            ? { connect: source.labels.map((l) => ({ id: l.id })) }
            : undefined,
          subtasks: source.subtasks.length
            ? {
                createMany: {
                  data: source.subtasks.map((s, idx) => ({
                    title: s.title,
                    completed: false,
                    order: idx,
                  })),
                },
              }
            : undefined,
        },
      });
    });

    await logActivity({
      type: "TASK_CREATED",
      workspaceId: workspace.id,
      projectId: source.project.id,
      taskId: duplicated.id,
      actorId: user.id,
      metadata: {
        title: duplicated.title,
        key: `${source.project.key}-${duplicated.number}`,
      },
    });

    revalidatePath(`/${workspace.slug}`);
    revalidatePath(`/${workspace.slug}/projects/${source.project.id}`);
    return ok({ id: duplicated.id, number: duplicated.number });
  } catch (error) {
    return fail(error);
  }
}

export async function bulkUpdateTasksAction(
  input: unknown
): Promise<ActionResult<{ count: number }>> {
  const parsed = bulkUpdateTasksSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid bulk update");
  }

  try {
    const project = await db.project.findUnique({
      where: { id: parsed.data.projectId },
      select: { id: true, workspaceId: true },
    });
    if (!project) return fail("Project not found.");

    const { workspace } = await requireWorkspaceRole(project.workspaceId, [
      "OWNER",
      "ADMIN",
      "MEMBER",
    ]);

    if (parsed.data.columnId) {
      const col = await db.column.findUnique({
        where: { id: parsed.data.columnId, projectId: project.id },
      });
      if (!col) return fail("Target column not found.");
    }

    if (parsed.data.sprintId) {
      const sp = await db.sprint.findUnique({
        where: { id: parsed.data.sprintId, projectId: project.id },
      });
      if (!sp) return fail("Target sprint not found.");
    }

    const result = await db.task.updateMany({
      where: {
        id: { in: parsed.data.taskIds },
        projectId: project.id,
      },
      data: {
        ...(parsed.data.columnId !== undefined
          ? { columnId: parsed.data.columnId }
          : {}),
        ...(parsed.data.sprintId !== undefined
          ? { sprintId: parsed.data.sprintId }
          : {}),
        ...(parsed.data.priority !== undefined
          ? { priority: parsed.data.priority }
          : {}),
        ...(parsed.data.assigneeId !== undefined
          ? { assigneeId: parsed.data.assigneeId }
          : {}),
      },
    });

    revalidatePath(`/${workspace.slug}`);
    revalidatePath(`/${workspace.slug}/projects/${project.id}`);
    return ok({ count: result.count });
  } catch (error) {
    return fail(error);
  }
}

export async function bulkDeleteTasksAction(
  input: unknown
): Promise<ActionResult<{ count: number }>> {
  const parsed = bulkDeleteTasksSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid bulk delete");
  }

  try {
    const project = await db.project.findUnique({
      where: { id: parsed.data.projectId },
      select: { id: true, workspaceId: true },
    });
    if (!project) return fail("Project not found.");

    const { workspace } = await requireWorkspaceRole(project.workspaceId, [
      "OWNER",
      "ADMIN",
    ]);

    const result = await db.task.deleteMany({
      where: {
        id: { in: parsed.data.taskIds },
        projectId: project.id,
      },
    });

    revalidatePath(`/${workspace.slug}`);
    revalidatePath(`/${workspace.slug}/projects/${project.id}`);
    return ok({ count: result.count });
  } catch (error) {
    return fail(error);
  }
}
