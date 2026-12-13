"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireWorkspaceRole } from "@/lib/auth-guard";
import { createSubtaskSchema, toggleSubtaskSchema } from "@/lib/validators";
import { ActionResult, fail, ok } from "@/lib/action-result";

export async function createSubtaskAction(input: unknown): Promise<
  ActionResult<{ id: string; title: string; completed: boolean; order: number }>
> {
  const parsed = createSubtaskSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid subtask data");
  }

  try {
    const task = await db.task.findUnique({
      where: { id: parsed.data.taskId },
      include: { project: { select: { id: true, workspaceId: true } } },
    });
    if (!task) return fail("Task not found.");

    const { workspace } = await requireWorkspaceRole(
      task.project.workspaceId,
      ["OWNER", "ADMIN", "MEMBER"]
    );

    const maxOrder = await db.subtask.aggregate({
      where: { taskId: task.id },
      _max: { order: true },
    });

    const subtask = await db.subtask.create({
      data: {
        taskId: task.id,
        title: parsed.data.title,
        order: (maxOrder._max.order ?? -1) + 1,
      },
    });

    revalidatePath(`/${workspace.slug}/projects/${task.project.id}`);
    return ok({
      id: subtask.id,
      title: subtask.title,
      completed: subtask.completed,
      order: subtask.order,
    });
  } catch (error) {
    return fail(error);
  }
}

export async function toggleSubtaskAction(
  input: unknown
): Promise<ActionResult<{ id: string; completed: boolean }>> {
  const parsed = toggleSubtaskSchema.safeParse(input);
  if (!parsed.success) {
    return fail("Invalid subtask input");
  }

  try {
    const subtask = await db.subtask.findUnique({
      where: { id: parsed.data.subtaskId },
      include: {
        task: {
          include: { project: { select: { id: true, workspaceId: true } } },
        },
      },
    });
    if (!subtask) return fail("Subtask not found.");

    const { workspace } = await requireWorkspaceRole(
      subtask.task.project.workspaceId,
      ["OWNER", "ADMIN", "MEMBER"]
    );

    const updated = await db.subtask.update({
      where: { id: subtask.id },
      data: { completed: parsed.data.completed },
    });

    revalidatePath(`/${workspace.slug}/projects/${subtask.task.project.id}`);
    return ok({ id: updated.id, completed: updated.completed });
  } catch (error) {
    return fail(error);
  }
}

export async function deleteSubtaskAction(
  subtaskId: string
): Promise<ActionResult<undefined>> {
  const parsed = z.string().cuid().safeParse(subtaskId);
  if (!parsed.success) return fail("Invalid subtask ID");

  try {
    const subtask = await db.subtask.findUnique({
      where: { id: parsed.data },
      include: {
        task: {
          include: { project: { select: { id: true, workspaceId: true } } },
        },
      },
    });
    if (!subtask) return fail("Subtask not found.");

    const { workspace } = await requireWorkspaceRole(
      subtask.task.project.workspaceId,
      ["OWNER", "ADMIN", "MEMBER"]
    );

    await db.subtask.delete({ where: { id: subtask.id } });

    revalidatePath(`/${workspace.slug}/projects/${subtask.task.project.id}`);
    return ok();
  } catch (error) {
    return fail(error);
  }
}
