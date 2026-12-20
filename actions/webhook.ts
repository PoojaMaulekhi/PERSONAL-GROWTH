"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireWorkspaceRole } from "@/lib/auth-guard";
import { generateWebhookSecret, signWebhookPayload } from "@/lib/webhooks";
import { createWebhookSchema, toggleWebhookSchema } from "@/lib/validators";
import { ActionResult, fail, ok } from "@/lib/action-result";

export async function createWebhookAction(
  input: unknown
): Promise<ActionResult<{ id: string; secret: string }>> {
  const parsed = createWebhookSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid webhook data");
  }

  try {
    const { workspace } = await requireWorkspaceRole(parsed.data.workspaceId, [
      "OWNER",
      "ADMIN",
    ]);

    const secret = generateWebhookSecret();
    const webhook = await db.webhook.create({
      data: {
        workspaceId: workspace.id,
        name: parsed.data.name,
        url: parsed.data.url,
        secret,
        events: parsed.data.events,
      },
    });

    revalidatePath(`/${workspace.slug}/settings`);
    return ok({ id: webhook.id, secret: webhook.secret });
  } catch (error) {
    return fail(error);
  }
}

export async function toggleWebhookAction(
  input: unknown
): Promise<ActionResult<undefined>> {
  const parsed = toggleWebhookSchema.safeParse(input);
  if (!parsed.success) return fail("Invalid webhook toggle payload");

  try {
    const hook = await db.webhook.findUnique({
      where: { id: parsed.data.webhookId },
      select: { id: true, workspaceId: true },
    });
    if (!hook) return fail("Webhook not found.");

    const { workspace } = await requireWorkspaceRole(hook.workspaceId, [
      "OWNER",
      "ADMIN",
    ]);

    await db.webhook.update({
      where: { id: hook.id },
      data: { active: parsed.data.active },
    });

    revalidatePath(`/${workspace.slug}/settings`);
    return ok();
  } catch (error) {
    return fail(error);
  }
}

export async function deleteWebhookAction(
  webhookId: string
): Promise<ActionResult<undefined>> {
  const parsed = z.string().cuid().safeParse(webhookId);
  if (!parsed.success) return fail("Invalid webhook ID");

  try {
    const hook = await db.webhook.findUnique({
      where: { id: parsed.data },
      select: { id: true, workspaceId: true },
    });
    if (!hook) return fail("Webhook not found.");

    const { workspace } = await requireWorkspaceRole(hook.workspaceId, [
      "OWNER",
      "ADMIN",
    ]);

    await db.webhook.delete({ where: { id: hook.id } });

    revalidatePath(`/${workspace.slug}/settings`);
    return ok();
  } catch (error) {
    return fail(error);
  }
}

export async function testWebhookAction(
  webhookId: string
): Promise<ActionResult<{ status: number }>> {
  const parsed = z.string().cuid().safeParse(webhookId);
  if (!parsed.success) return fail("Invalid webhook ID");

  try {
    const hook = await db.webhook.findUnique({
      where: { id: parsed.data },
    });
    if (!hook) return fail("Webhook not found.");

    const { workspace } = await requireWorkspaceRole(hook.workspaceId, [
      "OWNER",
      "ADMIN",
    ]);

    const body = JSON.stringify({
      event: "webhook.ping",
      workspaceId: workspace.id,
      workspaceSlug: workspace.slug,
      timestamp: new Date().toISOString(),
      data: { message: "Test delivery from TaskFlow" },
    });
    const signature = signWebhookPayload(body, hook.secret);

    let statusCode = 0;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(hook.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-TaskFlow-Event": "webhook.ping",
          "X-TaskFlow-Signature": `sha256=${signature}`,
        },
        body,
        signal: controller.signal,
      });
      clearTimeout(timer);
      statusCode = res.status;
    } catch {
      statusCode = 0;
    }

    await db.webhook.update({
      where: { id: hook.id },
      data: {
        lastTriggeredAt: new Date(),
        lastStatus: statusCode,
      },
    });

    revalidatePath(`/${workspace.slug}/settings`);
    return ok({ status: statusCode });
  } catch (error) {
    return fail(error);
  }
}
