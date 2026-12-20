import Link from "next/link";
import { ArrowLeft, Compass, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background p-6">
      <div className="bg-dot-grid pointer-events-none absolute inset-0 opacity-50" />
      <div className="animate-aurora pointer-events-none absolute -left-32 -top-32 h-[380px] w-[380px] rounded-full bg-primary/20 blur-3xl" />
      <div className="animate-aurora-slow pointer-events-none absolute -bottom-32 -right-28 h-[420px] w-[420px] rounded-full bg-violet-500/20 blur-3xl" />

      <div className="glass-surface animate-fade-up relative z-10 max-w-md space-y-5 rounded-2xl border p-8 text-center shadow-xl">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-violet-600 text-primary-foreground shadow-md shadow-primary/25">
          <Layers className="h-6 w-6" />
        </div>
        <div className="space-y-1.5">
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary">
            404 · Not Found
          </p>
          <h1 className="text-2xl font-bold tracking-tight">
            This page drifted out of orbit
          </h1>
          <p className="text-sm text-muted-foreground">
            The route you requested doesn&apos;t exist or you may not have access to it.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <Button asChild>
            <Link href="/">
              <ArrowLeft className="h-4 w-4" />
              Back to Workspace
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/login">
              <Compass className="h-4 w-4" />
              Sign In
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
