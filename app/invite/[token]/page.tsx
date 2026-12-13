import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { AcceptInviteCard } from "@/components/settings/accept-invite-card";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const session = await auth();

  if (!session?.user?.email) {
    redirect(`/login?callbackUrl=${encodeURIComponent(`/invite/${token}`)}`);
  }

  const invite = await db.invite.findUnique({
    where: { token },
    include: {
      workspace: { select: { name: true, slug: true } },
      invitedBy: { select: { name: true, email: true } },
    },
  });

  if (!invite || invite.acceptedAt || invite.expiresAt < new Date()) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
        <Card className="w-full max-w-md text-center">
          <CardHeader>
            <CardTitle>Invalid or expired invite</CardTitle>
            <CardDescription>
              This invitation link is no longer valid. Ask your workspace admin for a new one.
            </CardDescription>
            <div className="pt-4">
              <Button asChild>
                <Link href="/">Go to dashboard</Link>
              </Button>
            </div>
          </CardHeader>
        </Card>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <AcceptInviteCard
        token={token}
        workspaceName={invite.workspace.name}
        inviterName={invite.invitedBy.name || invite.invitedBy.email}
        role={invite.role}
        inviteEmail={invite.email}
        currentUserEmail={session.user.email}
      />
    </main>
  );
}
