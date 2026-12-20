import crypto from "crypto";
import { db } from "@/lib/db";

export function signWebhookPayload(payload: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

export function generateWebhookSecret(): string {
  return `whsec_${crypto.randomBytes(24).toString("hex")}`;
}

export async function dispatchWebhookEvent(
  workspaceId: string,
  event: string,
  data: Record<string, unknown>
): Promise<void> {
  try {
    const webhooks = await db.webhook.findMany({
      where: {
        workspaceId,
        active: true,
        events: { has: event },
      },
      select: { id: true, url: true, secret: true },
    });

    if (webhooks.length === 0) return;

    const body = JSON.stringify({
      event,
      workspaceId,
      timestamp: new Date().toISOString(),
      data,
    });

    await Promise.allSettled(
      webhooks.map(async (hook) => {
        const signature = signWebhookPayload(body, hook.secret);
        let statusCode = 0;
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 5000);
          const res = await fetch(hook.url, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-TaskFlow-Event": event,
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

        await db.webhook
          .update({
            where: { id: hook.id },
            data: {
              lastTriggeredAt: new Date(),
              lastStatus: statusCode,
            },
          })
          .catch(() => {});
      })
    );
  } catch (err) {
    console.error("[dispatchWebhookEvent] failed:", err);
  }
}
