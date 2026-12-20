"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireWorkspaceRole } from "@/lib/auth-guard";
import { logActivity } from "@/lib/activity";
import { dispatchWebhookEvent } from "@/lib/webhooks";
import {
  completeSprintSchema,
  createSprintSchema,
  updateSprintSchema,
} from "@/lib/validators";
import { ActionResult, fail, ok } from "@/lib/action-result";

export async function createSprintAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  const parsed = createSprintSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid sprint data");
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
    ]);

    const sprint = await db.sprint.create({
      data: {
        projectId: project.id,
        name: parsed.data.name,
        goal: parsed.data.goal || null,
        startDate: parsed.data.startDate ? new Date(parsed.data.startDate) : null,
        endDate: parsed.data.endDate ? new Date(parsed.data.endDate) : null,
      },
    });

    await logActivity({
      type: "SPRINT_CREATED",
      workspaceId: workspace.id,
      projectId: project.id,
      actorId: user.id,
      metadata: { sprintName: sprint.name, projectKey: project.key },
    });

    revalidatePath(`/${workspace.slug}`);
    revalidatePath(`/${workspace.slug}/projects/${project.id}`);
    return ok({ id: sprint.id });
  } catch (error) {
    return fail(error);
  }
}

export async function updateSprintAction(
  input: unknown
): Promise<ActionResult<undefined>> {
  const parsed = updateSprintSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid sprint update");
  }

  try {
    const sprint = await db.sprint.findUnique({
      where: { id: parsed.data.sprintId },
      include: { project: { select: { id: true, workspaceId: true } } },
    });
    if (!sprint) return fail("Sprint not found.");

    const { workspace } = await requireWorkspaceRole(
      sprint.project.workspaceId,
      ["OWNER", "ADMIN"]
    );

    await db.sprint.update({
      where: { id: sprint.id },
      data: {
        name: parsed.data.name,
        goal: parsed.data.goal === undefined ? undefined : parsed.data.goal || null,
        startDate:
          parsed.data.startDate === undefined
            ? undefined
            : parsed.data.startDate
              ? new Date(parsed.data.startDate)
              : null,
        endDate:
          parsed.data.endDate === undefined
            ? undefined
            : parsed.data.endDate
              ? new Date(parsed.data.endDate)
              : null,
      },
    });

    revalidatePath(`/${workspace.slug}/projects/${sprint.project.id}`);
    return ok();
  } catch (error) {
    return fail(error);
  }
}

export async function startSprintAction(
  sprintId: string
): Promise<ActionResult<undefined>> {
  const parsed = z.string().cuid().safeParse(sprintId);
  if (!parsed.success) return fail("Invalid sprint ID");

  try {
    const sprint = await db.sprint.findUnique({
      where: { id: parsed.data },
      include: { project: { select: { id: true, key: true, workspaceId: true } } },
    });
    if (!sprint) return fail("Sprint not found.");

    const { user, workspace } = await requireWorkspaceRole(
      sprint.project.workspaceId,
      ["OWNER", "ADMIN"]
    );

    await db.$transaction([
      db.sprint.updateMany({
        where: { projectId: sprint.project.id, status: "ACTIVE" },
        data: { status: "COMPLETED" },
      }),
      db.sprint.update({
        where: { id: sprint.id },
        data: {
          status: "ACTIVE",
          startDate: sprint.startDate ?? new Date(),
        },
      }),
    ]);

    await logActivity({
      type: "SPRINT_STARTED",
      workspaceId: workspace.id,
      projectId: sprint.project.id,
      actorId: user.id,
      metadata: { sprintName: sprint.name, projectKey: sprint.project.key },
    });

    void dispatchWebhookEvent(workspace.id, "sprint.started", {
      sprintId: sprint.id,
      name: sprint.name,
      projectId: sprint.project.id,
      projectKey: sprint.project.key,
    });

    revalidatePath(`/${workspace.slug}`);
    revalidatePath(`/${workspace.slug}/projects/${sprint.project.id}`);
    return ok();
  } catch (error) {
    return fail(error);
  }
}

export async function completeSprintAction(
  input: unknown
): Promise<ActionResult<{ movedCount: number }>> {
  const parsed = completeSprintSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid sprint completion");
  }

  try {
    const sprint = await db.sprint.findUnique({
      where: { id: parsed.data.sprintId },
      include: { project: { select: { id: true, key: true, workspaceId: true } } },
    });
    if (!sprint) return fail("Sprint not found.");

    const { user, workspace } = await requireWorkspaceRole(
      sprint.project.workspaceId,
      ["OWNER", "ADMIN"]
    );

    if (parsed.data.moveUnfinishedToSprintId) {
      const target = await db.sprint.findUnique({
        where: {
          id: parsed.data.moveUnfinishedToSprintId,
          projectId: sprint.project.id,
        },
        select: { id: true },
      });
      if (!target) return fail("Target sprint not found.");
    }

    const moved = await db.$transaction(async (tx) => {
      await tx.sprint.update({
        where: { id: sprint.id },
        data: { status: "COMPLETED", endDate: sprint.endDate ?? new Date() },
      });

      const res = await tx.task.updateMany({
        where: {
          sprintId: sprint.id,
          column: { category: { not: "DONE" } },
        },
        data: {
          sprintId: parsed.data.moveUnfinishedToSprintId ?? null,
        },
      });
      return res.count;
    });

    await logActivity({
      type: "SPRINT_COMPLETED",
      workspaceId: workspace.id,
      projectId: sprint.project.id,
      actorId: user.id,
      metadata: {
        sprintName: sprint.name,
        projectKey: sprint.project.key,
        movedCount: moved,
      },
    });

    void dispatchWebhookEvent(workspace.id, "sprint.completed", {
      sprintId: sprint.id,
      name: sprint.name,
      projectId: sprint.project.id,
      projectKey: sprint.project.key,
      movedCount: moved,
    });

    revalidatePath(`/${workspace.slug}`);
    revalidatePath(`/${workspace.slug}/projects/${sprint.project.id}`);
    return ok({ movedCount: moved });
  } catch (error) {
    return fail(error);
  }
}

export async function deleteSprintAction(
  sprintId: string
): Promise<ActionResult<undefined>> {
  const parsed = z.string().cuid().safeParse(sprintId);
  if (!parsed.success) return fail("Invalid sprint ID");

  try {
    const sprint = await db.sprint.findUnique({
      where: { id: parsed.data },
      include: { project: { select: { id: true, workspaceId: true } } },
    });
    if (!sprint) return fail("Sprint not found.");

    const { workspace } = await requireWorkspaceRole(
      sprint.project.workspaceId,
      ["OWNER", "ADMIN"]
    );

    await db.sprint.delete({ where: { id: sprint.id } });

    revalidatePath(`/${workspace.slug}/projects/${sprint.project.id}`);
    return ok();
  } catch (error) {
    return fail(error);
  }
}
