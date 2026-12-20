"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireWorkspaceRole } from "@/lib/auth-guard";
import { logActivity } from "@/lib/activity";
import { dispatchWebhookEvent } from "@/lib/webhooks";
import { createCommentSchema } from "@/lib/validators";
import { ActionResult, fail, ok } from "@/lib/action-result";

export async function createCommentAction(
  input: unknown
): Promise<
  ActionResult<{
    id: string;
    content: string;
    createdAt: string;
    author: { id: string; name: string | null; email: string; image: string | null };
  }>
> {
  const parsed = createCommentSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid comment");
  }

  try {
    const task = await db.task.findUnique({
      where: { id: parsed.data.taskId },
      include: { project: { select: { id: true, key: true, workspaceId: true } } },
    });
    if (!task) return fail("Task not found.");

    const { user, workspace } = await requireWorkspaceRole(
      task.project.workspaceId,
      ["OWNER", "ADMIN", "MEMBER"]
    );

    const comment = await db.comment.create({
      data: {
        taskId: task.id,
        authorId: user.id,
        content: parsed.data.content,
      },
      include: {
        author: { select: { id: true, name: true, email: true, image: true } },
      },
    });

    await logActivity({
      type: "COMMENT_ADDED",
      workspaceId: workspace.id,
      projectId: task.project.id,
      taskId: task.id,
      actorId: user.id,
      metadata: { key: `${task.project.key}-${task.number}` },
    });

    void dispatchWebhookEvent(workspace.id, "comment.added", {
      taskId: task.id,
      key: `${task.project.key}-${task.number}`,
      author: user.name || user.email,
      projectId: task.project.id,
    });

    revalidatePath(`/${workspace.slug}`);
    revalidatePath(`/${workspace.slug}/projects/${task.project.id}`);
    return ok({
      id: comment.id,
      content: comment.content,
      createdAt: comment.createdAt.toISOString(),
      author: comment.author,
    });
  } catch (error) {
    return fail(error);
  }
}

export async function deleteCommentAction(
  commentId: string
): Promise<ActionResult<undefined>> {
  const parsed = z.string().cuid().safeParse(commentId);
  if (!parsed.success) return fail("Invalid comment ID");

  try {
    const comment = await db.comment.findUnique({
      where: { id: parsed.data },
      include: {
        task: {
          include: { project: { select: { id: true, workspaceId: true } } },
        },
      },
    });
    if (!comment) return fail("Comment not found.");

    const { user, membership, workspace } = await requireWorkspaceRole(
      comment.task.project.workspaceId,
      ["OWNER", "ADMIN", "MEMBER"]
    );

    if (comment.authorId !== user.id && membership.role === "MEMBER") {
      return fail("You can only delete your own comments.");
    }

    await db.comment.delete({ where: { id: comment.id } });

    revalidatePath(`/${workspace.slug}/projects/${comment.task.project.id}`);
    return ok();
  } catch (error) {
    return fail(error);
  }
}
