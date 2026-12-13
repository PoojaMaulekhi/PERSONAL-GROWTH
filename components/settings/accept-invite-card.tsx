"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { acceptInviteAction } from "@/actions/member";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface AcceptInviteCardProps {
  token: string;
  workspaceName: string;
  inviterName: string;
  role: string;
  inviteEmail: string;
  currentUserEmail: string;
}

export function AcceptInviteCard({
  token,
  workspaceName,
  inviterName,
  role,
  inviteEmail,
  currentUserEmail,
}: AcceptInviteCardProps) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);

  async function handleAccept() {
    setLoading(true);
    try {
      const res = await acceptInviteAction(token);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Joined ${workspaceName}!`);
      router.push(`/${res.data.slug}`);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  const emailMismatch =
    inviteEmail.toLowerCase() !== currentUserEmail.toLowerCase();

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="text-center">
        <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <UserCheck className="h-5 w-5" />
        </div>
        <CardTitle>Join {workspaceName}</CardTitle>
        <CardDescription>
          {inviterName} invited <span className="font-medium">{inviteEmail}</span> as{" "}
          <span className="font-medium">{role}</span>.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {emailMismatch && (
          <p className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
            You are signed in as {currentUserEmail}, which does not match {inviteEmail}.
          </p>
        )}
      </CardContent>
      <CardFooter>
        <Button
          className="w-full"
          disabled={loading || emailMismatch}
          onClick={handleAccept}
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          Accept invitation
        </Button>
      </CardFooter>
    </Card>
  );
}
