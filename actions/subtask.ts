"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireWorkspaceRole } from "@/lib/auth-guard";
import { ActionResult, fail, ok } from "@/lib/action-result";

const createSubtaskSchema = z.object({
  taskId: z.string().cuid(),
  title: z.string().trim().min(1, "Subtask title is required").max(160),
});

const toggleSubtaskSchema = z.object({
  subtaskId: z.string().cuid(),
  completed: z.boolean(),
});

const deleteSubtaskSchema = z.object({
  subtaskId: z.string().cuid(),
});

export interface SerializedSubtask {
  id: string;
  title: string;
  completed: boolean;
  order: number;
  taskId: string;
}

export async function createSubtaskAction(
  input: unknown
): Promise<ActionResult<SerializedSubtask>> {
  const parsed = createSubtaskSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid subtask");
  }

  try {
    const task = await db.task.findUnique({
      where: { id: parsed.data.taskId },
      include: { project: { select: { id: true, workspaceId: true } } },
    });
    if (!task) return fail("Task not found.");

    const { workspace } = await requireWorkspaceRole(task.project.workspaceId, [
      "OWNER",
      "ADMIN",
      "MEMBER",
    ]);

    const last = await db.subtask.findFirst({
      where: { taskId: task.id },
      orderBy: { order: "desc" },
      select: { order: true },
    });

    const created = await db.subtask.create({
      data: {
        taskId: task.id,
        title: parsed.data.title,
        order: (last?.order ?? -1) + 1,
      },
    });

    revalidatePath(`/${workspace.slug}/projects/${task.project.id}`);
    return ok({
      id: created.id,
      title: created.title,
      completed: created.completed,
      order: created.order,
      taskId: created.taskId,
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
    return fail(parsed.error.issues[0]?.message ?? "Invalid subtask update");
  }

  try {
    const existing = await db.subtask.findUnique({
      where: { id: parsed.data.subtaskId },
      include: {
        task: { include: { project: { select: { id: true, workspaceId: true } } } },
      },
    });
    if (!existing) return fail("Subtask not found.");

    const { workspace } = await requireWorkspaceRole(
      existing.task.project.workspaceId,
      ["OWNER", "ADMIN", "MEMBER"]
    );

    const updated = await db.subtask.update({
      where: { id: existing.id },
      data: { completed: parsed.data.completed },
    });

    revalidatePath(`/${workspace.slug}/projects/${existing.task.project.id}`);
    return ok({ id: updated.id, completed: updated.completed });
  } catch (error) {
    return fail(error);
  }
}

export async function deleteSubtaskAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  const parsed = deleteSubtaskSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid subtask");
  }

  try {
    const existing = await db.subtask.findUnique({
      where: { id: parsed.data.subtaskId },
      include: {
        task: { include: { project: { select: { id: true, workspaceId: true } } } },
      },
    });
    if (!existing) return fail("Subtask not found.");

    const { workspace } = await requireWorkspaceRole(
      existing.task.project.workspaceId,
      ["OWNER", "ADMIN", "MEMBER"]
    );

    await db.subtask.delete({ where: { id: existing.id } });

    revalidatePath(`/${workspace.slug}/projects/${existing.task.project.id}`);
    return ok({ id: existing.id });
  } catch (error) {
    return fail(error);
  }
}
