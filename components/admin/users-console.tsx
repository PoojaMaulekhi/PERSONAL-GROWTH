"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { format, formatDistanceToNow } from "date-fns";
import {
  Check,
  Copy,
  Loader2,
  Trash2,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import {
  inviteMemberAction,
  removeMemberAction,
  revokeInviteAction,
  updateMemberRoleAction,
} from "@/actions/member";
import { getInitials } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PagePreviewButton } from "@/components/admin/page-preview-dialog";

export interface AdminMemberRow {
  id: string;
  role: "OWNER" | "ADMIN" | "MEMBER";
  joinedAt: string;
  openTasks: number;
  doneTasks: number;
  comments: number;
  user: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
  };
}

export interface AdminInviteRow {
  id: string;
  email: string;
  role: "OWNER" | "ADMIN" | "MEMBER";
  token: string;
  expiresAt: string;
  acceptedAt: string | null;
  invitedByName: string;
}

interface UsersConsoleProps {
  workspaceId: string;
  currentRole: "OWNER" | "ADMIN";
  currentUserId: string;
  members: AdminMemberRow[];
  invites: AdminInviteRow[];
}

export function UsersConsole({
  workspaceId,
  currentRole,
  currentUserId,
  members,
  invites,
}: UsersConsoleProps) {
  const router = useRouter();
  const isOwner = currentRole === "OWNER";
  const [search, setSearch] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState<"ADMIN" | "MEMBER">("MEMBER");
  const [inviting, setInviting] = React.useState(false);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const filteredMembers = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        (m.user.name ?? "").toLowerCase().includes(q) ||
        m.user.email.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q)
    );
  }, [members, search]);

  async function handleRoleChange(
    memberId: string,
    nextRole: "OWNER" | "ADMIN" | "MEMBER"
  ) {
    const res = await updateMemberRoleAction({
      workspaceId,
      memberId,
      role: nextRole,
    });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Member role updated");
    router.refresh();
  }

  async function handleRemove(memberId: string) {
    if (!confirm("Remove this member from the workspace?")) return;
    const res = await removeMemberAction({ workspaceId, memberId });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Member removed");
    router.refresh();
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setInviting(true);
    try {
      const res = await inviteMemberAction({
        workspaceId,
        email,
        role,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setEmail("");
      if (res.data.emailSent) {
        toast.success(`Invite email sent to ${email}!`);
      } else {
        toast.warning(
          res.data.emailError
            ? `Invite link created, email failed: ${res.data.emailError}`
            : "Invite link created (copy from below to share)"
        );
      }
      router.refresh();
    } finally {
      setInviting(false);
    }
  }

  async function handleCopyInvite(token: string, id: string) {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/invite/${token}`
        : `/invite/${token}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(id);
    toast.success("Invite link copied");
    setTimeout(() => setCopiedId(null), 2000);
  }

  async function handleRevoke(inviteId: string) {
    const res = await revokeInviteAction({ workspaceId, inviteId });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Invite revoked");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <Card className="animate-fade-up">
        <CardHeader className="flex flex-wrap items-center justify-between gap-3 sm:flex-row">
          <div>
            <CardTitle>Workspace Members ({members.length})</CardTitle>
            <CardDescription>
              Audit roles, task ownership, comments, and join dates.
            </CardDescription>
          </div>
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter members..."
            className="w-full sm:w-60"
          />
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">User</th>
                  <th className="px-4 py-2.5 font-medium">Tasks</th>
                  <th className="px-4 py-2.5 font-medium">Comments</th>
                  <th className="px-4 py-2.5 font-medium">Joined</th>
                  <th className="px-4 py-2.5 text-right font-medium">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredMembers.map((m) => (
                  <tr
                    key={m.id}
                    className="transition-colors hover:bg-accent/30"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar className="h-8 w-8">
                          {m.user.image && (
                            <AvatarImage
                              src={m.user.image}
                              alt={m.user.name || m.user.email}
                            />
                          )}
                          <AvatarFallback className="text-[10px]">
                            {getInitials(m.user.name, m.user.email)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate font-medium">
                            {m.user.name || m.user.email}
                            {m.user.id === currentUserId && (
                              <span className="ml-1.5 text-xs text-muted-foreground">
                                (you)
                              </span>
                            )}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {m.user.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <Badge variant="secondary">
                        {m.openTasks} open · {m.doneTasks} done
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {m.comments}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {format(new Date(m.joinedAt), "MMM d, yyyy")}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        {m.user.id !== currentUserId ? (
                          <>
                            <Select
                              value={m.role}
                              onValueChange={(v) =>
                                handleRoleChange(
                                  m.id,
                                  v as "OWNER" | "ADMIN" | "MEMBER"
                                )
                              }
                              disabled={m.role === "OWNER" && !isOwner}
                            >
                              <SelectTrigger className="h-8 w-28 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {isOwner && (
                                  <SelectItem value="OWNER">Owner</SelectItem>
                                )}
                                <SelectItem value="ADMIN">Admin</SelectItem>
                                <SelectItem value="MEMBER">Member</SelectItem>
                              </SelectContent>
                            </Select>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              disabled={m.role === "OWNER" && !isOwner}
                              onClick={() => handleRemove(m.id)}
                              aria-label="Remove member"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </>
                        ) : (
                          <Badge>{m.role}</Badge>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card className="animate-fade-up stagger-2">
        <CardHeader>
          <CardTitle>Invites Manager ({invites.length})</CardTitle>
          <CardDescription>
            Issue 7-day token invite links or audit pending/expired invites.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleInvite} className="flex flex-col gap-2.5 sm:flex-row">
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teammate@company.com"
              required
              className="flex-1"
            />
            <Select
              value={role}
              onValueChange={(v) => setRole(v as "ADMIN" | "MEMBER")}
            >
              <SelectTrigger className="w-full sm:w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="MEMBER">Member</SelectItem>
                <SelectItem value="ADMIN">Admin</SelectItem>
              </SelectContent>
            </Select>
            <Button type="submit" disabled={inviting}>
              {inviting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              Create invite
            </Button>
          </form>

          {invites.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No invite records yet.
            </p>
          ) : (
            <div className="divide-y rounded-lg border">
              {invites.map((inv) => {
                const isExpired =
                  !inv.acceptedAt && new Date(inv.expiresAt) <= new Date();
                return (
                  <div
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{inv.email}</span>
                        <Badge variant="outline" className="text-[10px]">
                          {inv.role}
                        </Badge>
                        <Badge
                          variant={
                            inv.acceptedAt
                              ? "secondary"
                              : isExpired
                                ? "destructive"
                                : "default"
                          }
                          className="text-[10px]"
                        >
                          {inv.acceptedAt
                            ? "Accepted"
                            : isExpired
                              ? "Expired"
                              : "Pending"}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Invited by {inv.invitedByName} ·{" "}
                        {inv.acceptedAt
                          ? `Joined ${formatDistanceToNow(new Date(inv.acceptedAt), { addSuffix: true })}`
                          : `Expires ${formatDistanceToNow(new Date(inv.expiresAt), { addSuffix: true })}`}
                      </p>
                    </div>
                    {!inv.acceptedAt && (
                      <div className="flex items-center gap-1.5">
                        {!isExpired && (
                          <>
                            <PagePreviewButton
                              title={`Invite Preview · ${inv.email}`}
                              path={`/invite/${inv.token}`}
                              size="sm"
                              variant="outline"
                              className="h-8 text-xs"
                            />
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => handleCopyInvite(inv.token, inv.id)}
                            >
                              {copiedId === inv.id ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              Copy URL
                            </Button>
                          </>
                        )}
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => handleRevoke(inv.id)}
                          aria-label="Revoke invite"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
