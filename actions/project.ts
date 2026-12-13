"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireWorkspaceRole } from "@/lib/auth-guard";
import { logActivity } from "@/lib/activity";
import { createProjectSchema, updateProjectSchema } from "@/lib/validators";
import { ActionResult, fail, ok } from "@/lib/action-result";

export async function createProjectAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  const parsed = createProjectSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid project data");
  }

  try {
    const { user, workspace } = await requireWorkspaceRole(
      parsed.data.workspaceId,
      ["OWNER", "ADMIN"]
    );

    const existingKey = await db.project.findUnique({
      where: {
        workspaceId_key: {
          workspaceId: workspace.id,
          key: parsed.data.key,
        },
      },
    });
    if (existingKey) {
      return fail(`Project key "${parsed.data.key}" is already in use.`);
    }

    const project = await db.project.create({
      data: {
        workspaceId: workspace.id,
        name: parsed.data.name,
        key: parsed.data.key,
        description: parsed.data.description,
        color: parsed.data.color,
        columns: {
          createMany: {
            data: [
              { name: "Todo", category: "TODO", order: 0 },
              { name: "In Progress", category: "IN_PROGRESS", order: 1 },
              { name: "Done", category: "DONE", order: 2 },
            ],
          },
        },
      },
    });

    await logActivity({
      type: "PROJECT_CREATED",
      workspaceId: workspace.id,
      projectId: project.id,
      actorId: user.id,
      metadata: { projectName: project.name, projectKey: project.key },
    });

    revalidatePath(`/${workspace.slug}`);
    return ok({ id: project.id });
  } catch (error) {
    return fail(error);
  }
}

export async function updateProjectAction(
  input: unknown
): Promise<ActionResult<undefined>> {
  const parsed = updateProjectSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid project data");
  }

  try {
    const existing = await db.project.findUnique({
      where: { id: parsed.data.projectId },
      select: { id: true, workspaceId: true },
    });
    if (!existing) return fail("Project not found.");

    const { workspace } = await requireWorkspaceRole(existing.workspaceId, [
      "OWNER",
      "ADMIN",
    ]);

    await db.project.update({
      where: { id: existing.id },
      data: {
        name: parsed.data.name,
        description: parsed.data.description,
        color: parsed.data.color,
      },
    });

    revalidatePath(`/${workspace.slug}`);
    revalidatePath(`/${workspace.slug}/projects/${existing.id}`);
    return ok();
  } catch (error) {
    return fail(error);
  }
}

export async function deleteProjectAction(
  projectId: string
): Promise<ActionResult<undefined>> {
  const parsed = z.string().cuid().safeParse(projectId);
  if (!parsed.success) return fail("Invalid project ID");

  try {
    const existing = await db.project.findUnique({
      where: { id: parsed.data },
      select: { id: true, workspaceId: true },
    });
    if (!existing) return fail("Project not found.");

    const { workspace } = await requireWorkspaceRole(existing.workspaceId, [
      "OWNER",
      "ADMIN",
    ]);

    await db.project.delete({ where: { id: existing.id } });

    revalidatePath(`/${workspace.slug}`);
    return ok();
  } catch (error) {
    return fail(error);
  }
}
