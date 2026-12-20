"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireWorkspaceRole } from "@/lib/auth-guard";
import { logActivity } from "@/lib/activity";
import { addDependencySchema } from "@/lib/validators";
import { ActionResult, fail, ok } from "@/lib/action-result";

export async function addDependencyAction(
  input: unknown
): Promise<
  ActionResult<{
    id: string;
    blockerId: string;
    blockedId: string;
  }>
> {
  const parsed = addDependencySchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid dependency data");
  }

  const { blockedTaskId, blockerTaskId } = parsed.data;
  if (blockedTaskId === blockerTaskId) {
    return fail("A task cannot block itself.");
  }

  try {
    const [blockedTask, blockerTask] = await Promise.all([
      db.task.findUnique({
        where: { id: blockedTaskId },
        include: {
          project: { select: { id: true, key: true, workspaceId: true } },
        },
      }),
      db.task.findUnique({
        where: { id: blockerTaskId },
        include: {
          project: { select: { id: true, key: true, workspaceId: true } },
        },
      }),
    ]);

    if (!blockedTask || !blockerTask) {
      return fail("One or both tasks were not found.");
    }
    if (blockedTask.project.workspaceId !== blockerTask.project.workspaceId) {
      return fail("Tasks must belong to the same workspace.");
    }

    const { user, workspace } = await requireWorkspaceRole(
      blockedTask.project.workspaceId,
      ["OWNER", "ADMIN", "MEMBER"]
    );

    // Prevent direct reverse cycle (B already blocks A, don't allow A blocking B)
    const reverse = await db.taskDependency.findUnique({
      where: {
        blockerId_blockedId: {
          blockerId: blockedTaskId,
          blockedId: blockerTaskId,
        },
      },
    });
    if (reverse) {
      return fail("Circular dependency detected between these tasks.");
    }

    const created = await db.taskDependency.create({
      data: {
        blockerId: blockerTaskId,
        blockedId: blockedTaskId,
      },
    });

    await logActivity({
      type: "DEPENDENCY_ADDED",
      workspaceId: workspace.id,
      projectId: blockedTask.project.id,
      taskId: blockedTask.id,
      actorId: user.id,
      metadata: {
        key: `${blockedTask.project.key}-${blockedTask.number}`,
        blockerKey: `${blockerTask.project.key}-${blockerTask.number}`,
      },
    });

    revalidatePath(`/${workspace.slug}/projects/${blockedTask.project.id}`);
    return ok({
      id: created.id,
      blockerId: created.blockerId,
      blockedId: created.blockedId,
    });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return fail("This dependency already exists.");
    }
    return fail(error);
  }
}

export async function removeDependencyAction(
  dependencyId: string
): Promise<ActionResult<undefined>> {
  const parsed = z.string().cuid().safeParse(dependencyId);
  if (!parsed.success) return fail("Invalid dependency ID");

  try {
    const dep = await db.taskDependency.findUnique({
      where: { id: parsed.data },
      include: {
        blocked: {
          include: { project: { select: { id: true, workspaceId: true } } },
        },
      },
    });
    if (!dep) return fail("Dependency not found.");

    const { workspace } = await requireWorkspaceRole(
      dep.blocked.project.workspaceId,
      ["OWNER", "ADMIN", "MEMBER"]
    );

    await db.taskDependency.delete({ where: { id: dep.id } });

    revalidatePath(`/${workspace.slug}/projects/${dep.blocked.project.id}`);
    return ok();
  } catch (error) {
    return fail(error);
  }
}
