"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireWorkspaceRole } from "@/lib/auth-guard";
import { logActivity } from "@/lib/activity";
import { addAttachmentSchema } from "@/lib/validators";
import { ActionResult, fail, ok } from "@/lib/action-result";

export async function addAttachmentAction(
  input: unknown
): Promise<
  ActionResult<{
    id: string;
    name: string;
    url: string;
    mimeType: string | null;
    size: number | null;
    createdAt: string;
    uploadedBy: { id: string; name: string | null; email: string; image: string | null };
  }>
> {
  const parsed = addAttachmentSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid attachment data");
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

    const attachment = await db.attachment.create({
      data: {
        taskId: task.id,
        uploadedById: user.id,
        name: parsed.data.name,
        url: parsed.data.url,
        mimeType: parsed.data.mimeType || null,
        size: parsed.data.size ?? null,
      },
      include: {
        uploadedBy: {
          select: { id: true, name: true, email: true, image: true },
        },
      },
    });

    await logActivity({
      type: "ATTACHMENT_ADDED",
      workspaceId: workspace.id,
      projectId: task.project.id,
      taskId: task.id,
      actorId: user.id,
      metadata: {
        key: `${task.project.key}-${task.number}`,
        attachmentName: attachment.name,
      },
    });

    revalidatePath(`/${workspace.slug}/projects/${task.project.id}`);
    return ok({
      id: attachment.id,
      name: attachment.name,
      url: attachment.url,
      mimeType: attachment.mimeType,
      size: attachment.size,
      createdAt: attachment.createdAt.toISOString(),
      uploadedBy: attachment.uploadedBy,
    });
  } catch (error) {
    return fail(error);
  }
}

export async function deleteAttachmentAction(
  attachmentId: string
): Promise<ActionResult<undefined>> {
  const parsed = z.string().cuid().safeParse(attachmentId);
  if (!parsed.success) return fail("Invalid attachment ID");

  try {
    const attachment = await db.attachment.findUnique({
      where: { id: parsed.data },
      include: {
        task: {
          include: { project: { select: { id: true, workspaceId: true } } },
        },
      },
    });
    if (!attachment) return fail("Attachment not found.");

    const { user, membership, workspace } = await requireWorkspaceRole(
      attachment.task.project.workspaceId,
      ["OWNER", "ADMIN", "MEMBER"]
    );

    if (attachment.uploadedById !== user.id && membership.role === "MEMBER") {
      return fail("Members can only remove attachments they added.");
    }

    await db.attachment.delete({ where: { id: attachment.id } });

    revalidatePath(`/${workspace.slug}/projects/${attachment.task.project.id}`);
    return ok();
  } catch (error) {
    return fail(error);
  }
}
