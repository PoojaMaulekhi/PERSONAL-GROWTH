import nodemailer from "nodemailer";

export interface SendInviteEmailResult {
  sent: boolean;
  reason?: string;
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

export async function sendInviteEmail(params: {
  to: string;
  workspaceName: string;
  inviterName: string;
  role: string;
  inviteUrl: string;
}): Promise<SendInviteEmailResult> {
  const config = getSmtpConfig();
  if (!config) {
    return {
      sent: false,
      reason: "SMTP_USER or SMTP_PASS is not configured in .env.",
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: {
        user: config.user,
        pass: config.pass,
      },
    });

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

    await transporter.sendMail({
      from: config.from,
      to: params.to,
      subject,
      text,
      html,
    });

    return { sent: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to send email";
    console.error("[TaskFlow Mail Error]", message);
    return { sent: false, reason: message };
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
