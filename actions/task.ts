"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireWorkspaceRole } from "@/lib/auth-guard";
import { logActivity } from "@/lib/activity";
import {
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
          creatorId: user.id,
          number: (maxNum._max.number ?? 0) + 1,
          order: (maxOrder._max.order ?? -1) + 1,
          title: parsed.data.title,
          description: parsed.data.description,
          priority: parsed.data.priority,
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

    await db.task.update({
      where: { id: existing.id },
      data: {
        title: parsed.data.title,
        description: parsed.data.description,
        priority: parsed.data.priority,
        assigneeId:
          parsed.data.assigneeId === undefined ? undefined : parsed.data.assigneeId,
        columnId: parsed.data.columnId,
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

    revalidatePath(`/${workspace.slug}`);
    revalidatePath(`/${workspace.slug}/projects/${task.project.id}`);
    return ok();
  } catch (error) {
    return fail(error);
  }
}
