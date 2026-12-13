"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireWorkspaceRole } from "@/lib/auth-guard";
import {
  createColumnSchema,
  reorderColumnsSchema,
  updateColumnSchema,
} from "@/lib/validators";
import { ActionResult, fail, ok } from "@/lib/action-result";

export async function createColumnAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  const parsed = createColumnSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid column data");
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

    const maxOrder = await db.column.aggregate({
      where: { projectId: project.id },
      _max: { order: true },
    });

    const column = await db.column.create({
      data: {
        projectId: project.id,
        name: parsed.data.name,
        category: parsed.data.category,
        order: (maxOrder._max.order ?? -1) + 1,
      },
    });

    revalidatePath(`/${workspace.slug}/projects/${project.id}`);
    return ok({ id: column.id });
  } catch (error) {
    return fail(error);
  }
}

export async function updateColumnAction(
  input: unknown
): Promise<ActionResult<undefined>> {
  const parsed = updateColumnSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid column data");
  }

  try {
    const column = await db.column.findUnique({
      where: { id: parsed.data.columnId },
      include: { project: { select: { id: true, workspaceId: true } } },
    });
    if (!column) return fail("Column not found.");

    const { workspace } = await requireWorkspaceRole(
      column.project.workspaceId,
      ["OWNER", "ADMIN", "MEMBER"]
    );

    await db.column.update({
      where: { id: column.id },
      data: {
        name: parsed.data.name,
        category: parsed.data.category,
      },
    });

    revalidatePath(`/${workspace.slug}/projects/${column.project.id}`);
    return ok();
  } catch (error) {
    return fail(error);
  }
}

export async function deleteColumnAction(
  columnId: string
): Promise<ActionResult<undefined>> {
  const parsed = z.string().cuid().safeParse(columnId);
  if (!parsed.success) return fail("Invalid column ID");

  try {
    const column = await db.column.findUnique({
      where: { id: parsed.data },
      include: {
        project: { select: { id: true, workspaceId: true } },
        _count: { select: { tasks: true } },
      },
    });
    if (!column) return fail("Column not found.");

    const { workspace } = await requireWorkspaceRole(
      column.project.workspaceId,
      ["OWNER", "ADMIN"]
    );

    if (column._count.tasks > 0) {
      return fail("Move or delete all tasks in this column before removing it.");
    }

    const totalColumns = await db.column.count({
      where: { projectId: column.project.id },
    });
    if (totalColumns <= 1) {
      return fail("A project must have at least one column.");
    }

    await db.column.delete({ where: { id: column.id } });

    revalidatePath(`/${workspace.slug}/projects/${column.project.id}`);
    return ok();
  } catch (error) {
    return fail(error);
  }
}

export async function reorderColumnsAction(
  input: unknown
): Promise<ActionResult<undefined>> {
  const parsed = reorderColumnsSchema.safeParse(input);
  if (!parsed.success) {
    return fail("Invalid column order payload");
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

    await db.$transaction(
      parsed.data.orderedColumnIds.map((id, index) =>
        db.column.update({
          where: { id, projectId: project.id },
          data: { order: index },
        })
      )
    );

    revalidatePath(`/${workspace.slug}/projects/${project.id}`);
    return ok();
  } catch (error) {
    return fail(error);
  }
}
