"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { changePasswordAction, updateProfileAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

interface ProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: {
    name: string | null;
    email: string;
    hasPassword: boolean;
  };
}

export function ProfileDialog({ open, onOpenChange, user }: ProfileDialogProps) {
  const router = useRouter();
  const [name, setName] = React.useState(user.name ?? "");
  const [savingName, setSavingName] = React.useState(false);

  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [savingPwd, setSavingPwd] = React.useState(false);

  async function handleSaveName(e: React.FormEvent) {
    e.preventDefault();
    setSavingName(true);
    try {
      const res = await updateProfileAction({ name });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Profile updated");
      router.refresh();
    } finally {
      setSavingName(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setSavingPwd(true);
    try {
      const res = await changePasswordAction({ currentPassword, newPassword });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Password updated");
      setCurrentPassword("");
      setNewPassword("");
    } finally {
      setSavingPwd(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Account Settings</DialogTitle>
          <DialogDescription>{user.email}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSaveName} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="profile-name">Display name</Label>
            <Input
              id="profile-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
            />
          </div>
          <Button type="submit" size="sm" disabled={savingName}>
            {savingName && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Save name
          </Button>
        </form>

        {user.hasPassword && (
          <>
            <Separator />
            <form onSubmit={handleChangePassword} className="space-y-3">
              <p className="text-sm font-medium">Change password</p>
              <div className="space-y-1.5">
                <Label htmlFor="current-pwd">Current password</Label>
                <Input
                  id="current-pwd"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new-pwd">New password</Label>
                <Input
                  id="new-pwd"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={8}
                />
              </div>
              <Button type="submit" size="sm" variant="outline" disabled={savingPwd}>
                {savingPwd && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Update password
              </Button>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
