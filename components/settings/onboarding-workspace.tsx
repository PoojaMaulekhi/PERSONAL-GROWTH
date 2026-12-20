"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Layers, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createWorkspaceAction } from "@/actions/workspace";
import { logoutAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function OnboardingWorkspace({ userEmail }: { userEmail: string }) {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await createWorkspaceAction({ name });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Workspace ready!");
      router.push(`/${res.data.slug}`);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background p-4">
      <div className="bg-dot-grid pointer-events-none absolute inset-0 opacity-50" />
      <div className="animate-aurora pointer-events-none absolute -left-32 -top-32 h-[380px] w-[380px] rounded-full bg-primary/25 blur-3xl" />
      <div className="animate-aurora-slow pointer-events-none absolute -bottom-32 -right-28 h-[420px] w-[420px] rounded-full bg-violet-500/20 blur-3xl" />
      <Card className="glass-surface animate-fade-up relative z-10 w-full max-w-md shadow-xl">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-violet-600 text-primary-foreground shadow-md shadow-primary/30 transition-transform duration-300 hover:scale-105 hover:rotate-3">
            <Layers className="h-5 w-5" />
          </div>
          <CardTitle>Create your first workspace</CardTitle>
          <CardDescription>
            Signed in as <span className="font-medium text-foreground">{userEmail}</span>
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="first-workspace">Workspace name</Label>
              <Input
                id="first-workspace"
                placeholder="Acme Product Team"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
              />
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-2">
            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Create workspace
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-muted-foreground"
              onClick={() => logoutAction()}
            >
              Sign out
            </Button>
          </CardFooter>
        </form>
      </Card>
    </main>
  );
}
