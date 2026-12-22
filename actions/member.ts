"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser, requireWorkspaceRole } from "@/lib/auth-guard";
import { logActivity } from "@/lib/activity";
import { sendInviteEmail } from "@/lib/mail";
import {
  inviteMemberSchema,
  removeMemberSchema,
  updateMemberRoleSchema,
} from "@/lib/validators";
import { ActionResult, fail, ok } from "@/lib/action-result";

export async function inviteMemberAction(
  input: unknown
): Promise<
  ActionResult<{
    token: string;
    inviteUrl: string;
    emailSent: boolean;
    emailError?: string;
  }>
> {
  const parsed = inviteMemberSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid invite input");
  }

  try {
    const { user, workspace } = await requireWorkspaceRole(
      parsed.data.workspaceId,
      ["OWNER", "ADMIN"]
    );

    const existingUser = await db.user.findUnique({
      where: { email: parsed.data.email },
      select: { id: true },
    });

    if (existingUser) {
      const existingMember = await db.member.findUnique({
        where: {
          userId_workspaceId: {
            userId: existingUser.id,
            workspaceId: workspace.id,
          },
        },
      });
      if (existingMember) {
        return fail("This user is already a member of the workspace.");
      }
    }

    const token = crypto.randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await db.invite.upsert({
      where: {
        email_workspaceId: {
          email: parsed.data.email,
          workspaceId: workspace.id,
        },
      },
      update: {
        token,
        role: parsed.data.role,
        invitedById: user.id,
        expiresAt,
        acceptedAt: null,
      },
      create: {
        email: parsed.data.email,
        role: parsed.data.role,
        token,
        workspaceId: workspace.id,
        invitedById: user.id,
        expiresAt,
      },
    });

    await logActivity({
      type: "MEMBER_INVITED",
      workspaceId: workspace.id,
      actorId: user.id,
      metadata: { email: parsed.data.email, role: parsed.data.role },
    });

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const inviteUrl = `${baseUrl}/invite/${token}`;

    const mailResult = await sendInviteEmail({
      to: parsed.data.email,
      workspaceName: workspace.name,
      inviterName: user.name || user.email,
      role: parsed.data.role,
      inviteUrl,
    });

    revalidatePath(`/${workspace.slug}/settings`);
    return ok({
      token,
      inviteUrl,
      emailSent: mailResult.sent,
      ...(mailResult.reason ? { emailError: mailResult.reason } : {}),
    });
  } catch (error) {
    return fail(error);
  }
}

export async function revokeInviteAction(input: {
  workspaceId: string;
  inviteId: string;
}): Promise<ActionResult<undefined>> {
  const parsed = z
    .object({ workspaceId: z.string().cuid(), inviteId: z.string().cuid() })
    .safeParse(input);
  if (!parsed.success) return fail("Invalid input");

  try {
    const { workspace } = await requireWorkspaceRole(parsed.data.workspaceId, [
      "OWNER",
      "ADMIN",
    ]);

    await db.invite.delete({
      where: { id: parsed.data.inviteId, workspaceId: workspace.id },
    });

    revalidatePath(`/${workspace.slug}/settings`);
    return ok();
  } catch (error) {
    return fail(error);
  }
}

export async function acceptInviteAction(
  token: string
): Promise<ActionResult<{ slug: string }>> {
  const parsed = z.string().min(10).safeParse(token);
  if (!parsed.success) return fail("Invalid invite token");

  try {
    const user = await requireUser();
    const invite = await db.invite.findUnique({
      where: { token: parsed.data },
      include: { workspace: { select: { id: true, slug: true } } },
    });

    if (!invite) return fail("Invite link not found.");
    if (invite.acceptedAt) return fail("This invite has already been used.");
    if (invite.expiresAt < new Date()) return fail("This invite has expired.");

    if (invite.email.toLowerCase() !== user.email.toLowerCase()) {
      return fail(`This invite was sent to ${invite.email}. Sign in with that email to accept.`);
    }

    await db.$transaction(async (tx) => {
      await tx.member.upsert({
        where: {
          userId_workspaceId: {
            userId: user.id,
            workspaceId: invite.workspaceId,
          },
        },
        update: { role: invite.role },
        create: {
          userId: user.id,
          workspaceId: invite.workspaceId,
          role: invite.role,
        },
      });

      await tx.invite.update({
        where: { id: invite.id },
        data: { acceptedAt: new Date() },
      });
    });

    await logActivity({
      type: "MEMBER_JOINED",
      workspaceId: invite.workspaceId,
      actorId: user.id,
      metadata: { role: invite.role },
    });

    revalidatePath(`/${invite.workspace.slug}`);
    return ok({ slug: invite.workspace.slug });
  } catch (error) {
    return fail(error);
  }
}

export async function updateMemberRoleAction(
  input: unknown
): Promise<ActionResult<undefined>> {
  const parsed = updateMemberRoleSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid input");
  }

  try {
    const { membership: actor, workspace } = await requireWorkspaceRole(
      parsed.data.workspaceId,
      ["OWNER", "ADMIN"]
    );

    const target = await db.member.findUnique({
      where: { id: parsed.data.memberId, workspaceId: workspace.id },
    });
    if (!target) return fail("Member not found.");

    if (target.role === "OWNER" && actor.role !== "OWNER") {
      return fail("Only a workspace owner can modify another owner.");
    }
    if (parsed.data.role === "OWNER" && actor.role !== "OWNER") {
      return fail("Only a workspace owner can promote to owner.");
    }

    if (target.role === "OWNER" && parsed.data.role !== "OWNER") {
      const ownerCount = await db.member.count({
        where: { workspaceId: workspace.id, role: "OWNER" },
      });
      if (ownerCount <= 1) {
        return fail("Workspace must have at least one owner.");
      }
    }

    await db.member.update({
      where: { id: target.id },
      data: { role: parsed.data.role },
    });

    revalidatePath(`/${workspace.slug}/settings`);
    return ok();
  } catch (error) {
    return fail(error);
  }
}

export async function removeMemberAction(
  input: unknown
): Promise<ActionResult<undefined>> {
  const parsed = removeMemberSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid input");
  }

  try {
    const { membership: actor, workspace } = await requireWorkspaceRole(
      parsed.data.workspaceId,
      ["OWNER", "ADMIN"]
    );

    const target = await db.member.findUnique({
      where: { id: parsed.data.memberId, workspaceId: workspace.id },
    });
    if (!target) return fail("Member not found.");

    if (target.role === "OWNER" && actor.role !== "OWNER") {
      return fail("Only an owner can remove another owner.");
    }

    if (target.role === "OWNER") {
      const ownerCount = await db.member.count({
        where: { workspaceId: workspace.id, role: "OWNER" },
      });
      if (ownerCount <= 1) {
        return fail("Cannot remove the last workspace owner.");
      }
    }

    await db.member.delete({ where: { id: target.id } });

    revalidatePath(`/${workspace.slug}/settings`);
    return ok();
  } catch (error) {
    return fail(error);
  }
}
