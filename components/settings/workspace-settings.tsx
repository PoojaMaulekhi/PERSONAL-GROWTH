"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Loader2,
  Plus,
  Trash2,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import {
  createLabelAction,
  deleteLabelAction,
  deleteWorkspaceAction,
  updateWorkspaceAction,
} from "@/actions/workspace";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface MemberRow {
  id: string;
  role: "OWNER" | "ADMIN" | "MEMBER";
  user: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
  };
}

interface InviteRow {
  id: string;
  email: string;
  role: "OWNER" | "ADMIN" | "MEMBER";
  token: string;
  expiresAt: string;
}

interface LabelRow {
  id: string;
  name: string;
  color: string;
}

interface WorkspaceSettingsProps {
  workspace: {
    id: string;
    name: string;
    slug: string;
  };
  currentRole: "OWNER" | "ADMIN" | "MEMBER";
  currentUserId: string;
  members: MemberRow[];
  invites: InviteRow[];
  labels: LabelRow[];
}

const LABEL_COLORS = [
  "#ef4444",
  "#f59e0b",
  "#10b981",
  "#3b82f6",
  "#6366f1",
  "#ec4899",
  "#64748b",
];

export function WorkspaceSettings({
  workspace,
  currentRole,
  currentUserId,
  members,
  invites,
  labels,
}: WorkspaceSettingsProps) {
  const router = useRouter();
  const canManage = currentRole === "OWNER" || currentRole === "ADMIN";
  const isOwner = currentRole === "OWNER";

  const [wsName, setWsName] = React.useState(workspace.name);
  const [savingWs, setSavingWs] = React.useState(false);

  const [inviteEmail, setInviteEmail] = React.useState("");
  const [inviteRole, setInviteRole] = React.useState<"ADMIN" | "MEMBER">("MEMBER");
  const [inviting, setInviting] = React.useState(false);
  const [lastInviteUrl, setLastInviteUrl] = React.useState<string | null>(null);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const [labelName, setLabelName] = React.useState("");
  const [labelColor, setLabelColor] = React.useState(LABEL_COLORS[4]);
  const [creatingLabel, setCreatingLabel] = React.useState(false);

  async function handleUpdateWorkspace(e: React.FormEvent) {
    e.preventDefault();
    setSavingWs(true);
    try {
      const res = await updateWorkspaceAction({
        workspaceId: workspace.id,
        name: wsName,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Workspace updated");
      router.refresh();
    } finally {
      setSavingWs(false);
    }
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setInviting(true);
    try {
      const res = await inviteMemberAction({
        workspaceId: workspace.id,
        email: inviteEmail,
        role: inviteRole,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setLastInviteUrl(res.data.inviteUrl);
      setInviteEmail("");
      toast.success("Invite link generated!");
      router.refresh();
    } finally {
      setInviting(false);
    }
  }

  async function copyText(text: string, id: string) {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success("Invite link copied to clipboard");
    setTimeout(() => setCopiedId(null), 2000);
  }

  async function handleRoleChange(memberId: string, role: "OWNER" | "ADMIN" | "MEMBER") {
    const res = await updateMemberRoleAction({
      workspaceId: workspace.id,
      memberId,
      role,
    });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Role updated");
    router.refresh();
  }

  async function handleRemoveMember(memberId: string) {
    const res = await removeMemberAction({
      workspaceId: workspace.id,
      memberId,
    });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Member removed");
    router.refresh();
  }

  async function handleRevokeInvite(inviteId: string) {
    const res = await revokeInviteAction({ workspaceId: workspace.id, inviteId });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Invite revoked");
    router.refresh();
  }

  async function handleCreateLabel(e: React.FormEvent) {
    e.preventDefault();
    setCreatingLabel(true);
    try {
      const res = await createLabelAction({
        workspaceId: workspace.id,
        name: labelName,
        color: labelColor,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setLabelName("");
      toast.success("Label created");
      router.refresh();
    } finally {
      setCreatingLabel(false);
    }
  }

  async function handleDeleteLabel(labelId: string) {
    const res = await deleteLabelAction({ workspaceId: workspace.id, labelId });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Label deleted");
    router.refresh();
  }

  async function handleDeleteWorkspace() {
    if (!confirm(`Delete workspace "${workspace.name}" and all its projects?`)) return;
    const res = await deleteWorkspaceAction(workspace.id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Workspace deleted");
    router.push("/");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Workspace Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage general configuration, team members, invites, and labels.
        </p>
      </div>

      {/* General */}
      <Card>
        <CardHeader>
          <CardTitle>General</CardTitle>
          <CardDescription>Workspace name and identifier ({workspace.slug})</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpdateWorkspace} className="flex flex-col gap-3 sm:flex-row">
            <Input
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              disabled={!canManage}
              required
              minLength={2}
              className="max-w-sm"
            />
            {canManage && (
              <Button type="submit" disabled={savingWs}>
                {savingWs && <Loader2 className="h-4 w-4 animate-spin" />}
                Save changes
              </Button>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Team Invites */}
      {canManage && (
        <Card>
          <CardHeader>
            <CardTitle>Invite Team Members</CardTitle>
            <CardDescription>
              Generate a token-based invite link valid for 7 days.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleInvite} className="flex flex-col gap-3 sm:flex-row">
              <Input
                type="email"
                placeholder="teammate@company.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                required
                className="flex-1"
              />
              <Select
                value={inviteRole}
                onValueChange={(v) => setInviteRole(v as "ADMIN" | "MEMBER")}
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
                Send invite
              </Button>
            </form>

            {lastInviteUrl && (
              <div className="flex items-center justify-between gap-2 rounded-md border bg-muted/40 p-3 text-xs">
                <span className="truncate font-mono">{lastInviteUrl}</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => copyText(lastInviteUrl, "latest")}
                >
                  {copiedId === "latest" ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  Copy link
                </Button>
              </div>
            )}

            {invites.length > 0 && (
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Pending invites</Label>
                <div className="divide-y rounded-md border">
                  {invites.map((inv) => {
                    const url =
                      typeof window !== "undefined"
                        ? `${window.location.origin}/invite/${inv.token}`
                        : `/invite/${inv.token}`;
                    return (
                      <div
                        key={inv.id}
                        className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
                      >
                        <div>
                          <p className="font-medium">{inv.email}</p>
                          <p className="text-xs text-muted-foreground">
                            Role: {inv.role}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => copyText(url, inv.id)}
                          >
                            {copiedId === inv.id ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            Copy
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => handleRevokeInvite(inv.id)}
                            aria-label={`Revoke invite for ${inv.email}`}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Members */}
      <Card>
        <CardHeader>
          <CardTitle>Members ({members.length})</CardTitle>
          <CardDescription>People with access to this workspace.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="divide-y rounded-md border">
            {members.map((member) => (
              <div
                key={member.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3"
              >
                <div className="flex items-center gap-3">
                  <Avatar className="h-8 w-8">
                    {member.user.image && (
                      <AvatarImage src={member.user.image} alt={member.user.name || member.user.email} />
                    )}
                    <AvatarFallback>
                      {getInitials(member.user.name, member.user.email)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm font-medium">
                      {member.user.name || member.user.email}
                      {member.user.id === currentUserId && (
                        <span className="ml-2 text-xs text-muted-foreground">(you)</span>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">{member.user.email}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {canManage && member.user.id !== currentUserId ? (
                    <>
                      <Select
                        value={member.role}
                        onValueChange={(v) =>
                          handleRoleChange(member.id, v as "OWNER" | "ADMIN" | "MEMBER")
                        }
                        disabled={member.role === "OWNER" && !isOwner}
                      >
                        <SelectTrigger className="h-8 w-28 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {isOwner && <SelectItem value="OWNER">Owner</SelectItem>}
                          <SelectItem value="ADMIN">Admin</SelectItem>
                          <SelectItem value="MEMBER">Member</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8"
                        onClick={() => handleRemoveMember(member.id)}
                        disabled={member.role === "OWNER" && !isOwner}
                        aria-label="Remove member"
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </>
                  ) : (
                    <Badge variant="secondary">{member.role}</Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Labels */}
      <Card>
        <CardHeader>
          <CardTitle>Labels</CardTitle>
          <CardDescription>Shared tags for categorizing tasks across projects.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {canManage && (
            <form onSubmit={handleCreateLabel} className="flex flex-wrap items-center gap-2">
              <Input
                placeholder="New label name..."
                value={labelName}
                onChange={(e) => setLabelName(e.target.value)}
                required
                className="w-48"
              />
              <div className="flex items-center gap-1.5">
                {LABEL_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setLabelColor(c)}
                    className={`h-6 w-6 rounded-full cursor-pointer ${
                      labelColor === c ? "ring-2 ring-ring ring-offset-2 ring-offset-background" : ""
                    }`}
                    style={{ backgroundColor: c }}
                    aria-label={`Select color ${c}`}
                  />
                ))}
              </div>
              <Button type="submit" size="sm" disabled={creatingLabel}>
                <Plus className="h-4 w-4" />
                Add label
              </Button>
            </form>
          )}

          <div className="flex flex-wrap gap-2">
            {labels.map((label) => (
              <div
                key={label.id}
                className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: label.color }}
                />
                <span>{label.name}</span>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => handleDeleteLabel(label.id)}
                    className="ml-1 text-muted-foreground hover:text-destructive cursor-pointer"
                    aria-label={`Delete ${label.name}`}
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Danger Zone */}
      {isOwner && (
        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle className="text-destructive">Danger Zone</CardTitle>
            <CardDescription>
              Permanently delete this workspace and all projects, boards, and tasks inside it.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="destructive" onClick={handleDeleteWorkspace}>
              Delete workspace
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
