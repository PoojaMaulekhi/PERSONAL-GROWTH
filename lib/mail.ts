import tls from "tls";
import nodemailer from "nodemailer";

export interface SendInviteEmailResult {
  sent: boolean;
  reason?: string;
}

function getTrustedCaBundle(): string[] | undefined {
  const getCa = (
    tls as unknown as {
      getCACertificates?: (type: "default" | "system") => string[];
    }
  ).getCACertificates;
  if (typeof getCa !== "function") {
    return undefined;
  }
  try {
    return [...getCa("default"), ...getCa("system")];
  } catch {
    return undefined;
  }
}

function getSmtpConfig() {
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.replace(/\s+/g, "");
  if (!user || !pass) {
    return null;
  }

  const host = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT || "587");
  const secure = process.env.SMTP_SECURE
    ? process.env.SMTP_SECURE === "true"
    : port === 465;
  const from = process.env.SMTP_FROM?.trim() || `TaskFlow <${user}>`;

  return { host, port, secure, user, pass, from };
}

async function sendMailInternal(params: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<SendInviteEmailResult> {
  const config = getSmtpConfig();
  if (!config) {
    return {
      sent: false,
      reason: "SMTP_USER or SMTP_PASS is not configured in .env.",
    };
  }

  try {
    const ca = getTrustedCaBundle();
    const transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      ...(ca ? { tls: { ca } } : {}),
      auth: {
        user: config.user,
        pass: config.pass,
      },
    });

    await transporter.sendMail({
      from: config.from,
      to: params.to,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });

    return { sent: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to send email";
    console.error("[TaskFlow Mail Error]", message);
    return { sent: false, reason: message };
  }
}

export async function sendInviteEmail(params: {
  to: string;
  workspaceName: string;
  inviterName: string;
  role: string;
  inviteUrl: string;
}): Promise<SendInviteEmailResult> {
  const subject = `You're invited to join ${params.workspaceName} on TaskFlow`;
  const text = [
    `Hi,`,
    ``,
    `${params.inviterName} invited you to join the "${params.workspaceName}" workspace on TaskFlow as a ${params.role}.`,
    ``,
    `Accept your invite (valid for 7 days):`,
    params.inviteUrl,
    ``,
    `Important: Sign in or register using this exact email address (${params.to}) to accept the invitation.`,
    ``,
    `— TaskFlow`,
  ].join("\n");

  const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #0f172a;">
        <div style="display: inline-block; background: linear-gradient(135deg, #4f46e5, #7c3aed); color: #ffffff; font-weight: 700; font-size: 13px; padding: 6px 10px; border-radius: 8px; margin-bottom: 16px;">
          TF · TaskFlow
        </div>
        <h2 style="margin: 0 0 12px; font-size: 20px; color: #0f172a;">
          You're invited to ${escapeHtml(params.workspaceName)}
        </h2>
        <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #334155;">
          <strong>${escapeHtml(params.inviterName)}</strong> invited you to collaborate in the
          <strong>${escapeHtml(params.workspaceName)}</strong> workspace as a
          <strong>${escapeHtml(params.role)}</strong>.
        </p>
        <div style="margin: 24px 0;">
          <a href="${escapeHtml(params.inviteUrl)}" style="display: inline-block; background: #4f46e5; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 14px; padding: 12px 22px; border-radius: 8px;">
            Accept Invitation
          </a>
        </div>
        <p style="margin: 0 0 8px; font-size: 12px; color: #64748b;">
          Or copy this link into your browser (valid for 7 days):
        </p>
        <p style="margin: 0 0 16px; font-size: 12px; word-break: break-all; color: #4f46e5;">
          ${escapeHtml(params.inviteUrl)}
        </p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
        <p style="margin: 0; font-size: 12px; color: #64748b;">
          Sign in or register using <strong>${escapeHtml(params.to)}</strong> to accept this invite.
        </p>
      </div>
    `;

  return sendMailInternal({ to: params.to, subject, text, html });
}

export async function sendTaskAssignedEmail(params: {
  to: string;
  assigneeName: string;
  assignerName: string;
  workspaceName: string;
  taskKey: string;
  taskTitle: string;
  priority: string;
  dueDate: Date | null;
  taskUrl: string;
}): Promise<SendInviteEmailResult> {
  const dueStr = params.dueDate
    ? params.dueDate.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "No due date";

  const subject = `[${params.taskKey}] Assigned to you: ${params.taskTitle}`;
  const text = [
    `Hi ${params.assigneeName},`,
    ``,
    `${params.assignerName} assigned a task to you in "${params.workspaceName}":`,
    ``,
    `${params.taskKey} — ${params.taskTitle}`,
    `Priority: ${params.priority}`,
    `Due Date: ${dueStr}`,
    ``,
    `Open task:`,
    params.taskUrl,
    ``,
    `— TaskFlow`,
  ].join("\n");

  const priorityColors: Record<string, string> = {
    URGENT: "#dc2626",
    HIGH: "#ea580c",
    MEDIUM: "#ca8a04",
    LOW: "#2563eb",
    NONE: "#64748b",
  };
  const badgeColor = priorityColors[params.priority] || "#4f46e5";

  const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #0f172a;">
        <div style="display: inline-block; background: linear-gradient(135deg, #4f46e5, #7c3aed); color: #ffffff; font-weight: 700; font-size: 13px; padding: 6px 10px; border-radius: 8px; margin-bottom: 16px;">
          TF · TaskFlow
        </div>
        <h2 style="margin: 0 0 8px; font-size: 18px; color: #0f172a;">
          New task assigned to you
        </h2>
        <p style="margin: 0 0 16px; font-size: 14px; color: #475569;">
          <strong>${escapeHtml(params.assignerName)}</strong> assigned you a task in
          <strong>${escapeHtml(params.workspaceName)}</strong>.
        </p>
        <div style="border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px; background: #f8fafc; margin-bottom: 20px;">
          <div style="font-family: monospace; font-size: 12px; font-weight: 700; color: #4f46e5; margin-bottom: 6px;">
            ${escapeHtml(params.taskKey)}
          </div>
          <div style="font-size: 16px; font-weight: 600; color: #0f172a; margin-bottom: 10px;">
            ${escapeHtml(params.taskTitle)}
          </div>
          <div style="font-size: 12px; color: #475569;">
            <span style="display: inline-block; background: ${badgeColor}; color: #fff; font-weight: 600; padding: 2px 8px; border-radius: 999px; margin-right: 8px;">
              ${escapeHtml(params.priority)}
            </span>
            <span>Due: <strong>${escapeHtml(dueStr)}</strong></span>
          </div>
        </div>
        <a href="${escapeHtml(params.taskUrl)}" style="display: inline-block; background: #4f46e5; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 14px; padding: 11px 20px; border-radius: 8px;">
          Open Task
        </a>
      </div>
    `;

  return sendMailInternal({ to: params.to, subject, text, html });
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
