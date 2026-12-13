"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser, requireWorkspaceRole } from "@/lib/auth-guard";
import { logActivity } from "@/lib/activity";
import {
  createLabelSchema,
  createWorkspaceSchema,
  updateWorkspaceSchema,
} from "@/lib/validators";
import { ActionResult, fail, ok } from "@/lib/action-result";
import { slugify } from "@/lib/utils";
import { z } from "zod";

export async function createWorkspaceAction(
  input: unknown
): Promise<ActionResult<{ id: string; slug: string }>> {
  const parsed = createWorkspaceSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid workspace data");
  }

  try {
    const user = await requireUser();
    const baseSlug = slugify(parsed.data.slug || parsed.data.name) || "workspace";

    let slug = baseSlug;
    const existing = await db.workspace.findUnique({ where: { slug } });
    if (existing) {
      slug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
    }

    const workspace = await db.workspace.create({
      data: {
        name: parsed.data.name,
        slug,
        members: {
          create: {
            userId: user.id,
            role: "OWNER",
          },
        },
        labels: {
          createMany: {
            data: [
              { name: "Bug", color: "#ef4444" },
              { name: "Feature", color: "#6366f1" },
              { name: "Improvement", color: "#10b981" },
              { name: "Docs", color: "#f59e0b" },
            ],
          },
        },
      },
    });

    await logActivity({
      type: "WORKSPACE_CREATED",
      workspaceId: workspace.id,
      actorId: user.id,
      metadata: { workspaceName: workspace.name },
    });

    revalidatePath("/");
    return ok({ id: workspace.id, slug: workspace.slug });
  } catch (error) {
    return fail(error);
  }
}

export async function updateWorkspaceAction(
  input: unknown
): Promise<ActionResult<{ name: string }>> {
  const parsed = updateWorkspaceSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid input");
  }

  try {
    const { workspace } = await requireWorkspaceRole(parsed.data.workspaceId, [
      "OWNER",
      "ADMIN",
    ]);

    const updated = await db.workspace.update({
      where: { id: workspace.id },
      data: { name: parsed.data.name },
    });

    revalidatePath(`/${workspace.slug}`);
    revalidatePath(`/${workspace.slug}/settings`);
    return ok({ name: updated.name });
  } catch (error) {
    return fail(error);
  }
}

export async function deleteWorkspaceAction(
  workspaceId: string
): Promise<ActionResult<undefined>> {
  const parsed = z.string().cuid().safeParse(workspaceId);
  if (!parsed.success) return fail("Invalid workspace ID");

  try {
    await requireWorkspaceRole(parsed.data, ["OWNER"]);
    await db.workspace.delete({ where: { id: parsed.data } });
    revalidatePath("/");
    return ok();
  } catch (error) {
    return fail(error);
  }
}

export async function createLabelAction(
  input: unknown
): Promise<ActionResult<{ id: string; name: string; color: string }>> {
  const parsed = createLabelSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid label data");
  }

  try {
    const { workspace } = await requireWorkspaceRole(parsed.data.workspaceId, [
      "OWNER",
      "ADMIN",
    ]);

    const label = await db.label.create({
      data: {
        workspaceId: workspace.id,
        name: parsed.data.name,
        color: parsed.data.color,
      },
    });

    revalidatePath(`/${workspace.slug}`);
    revalidatePath(`/${workspace.slug}/settings`);
    return ok({ id: label.id, name: label.name, color: label.color });
  } catch (error) {
    return fail(error);
  }
}

export async function deleteLabelAction(input: {
  workspaceId: string;
  labelId: string;
}): Promise<ActionResult<undefined>> {
  const parsed = z
    .object({ workspaceId: z.string().cuid(), labelId: z.string().cuid() })
    .safeParse(input);
  if (!parsed.success) return fail("Invalid input");

  try {
    const { workspace } = await requireWorkspaceRole(parsed.data.workspaceId, [
      "OWNER",
      "ADMIN",
    ]);

    await db.label.delete({
      where: { id: parsed.data.labelId, workspaceId: workspace.id },
    });

    revalidatePath(`/${workspace.slug}`);
    revalidatePath(`/${workspace.slug}/settings`);
    return ok();
  } catch (error) {
    return fail(error);
  }
}
