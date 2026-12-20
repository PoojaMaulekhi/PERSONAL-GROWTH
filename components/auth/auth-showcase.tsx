"use client";

import * as React from "react";
import { CheckCircle2, Command, GitBranch, Layers, Sparkles } from "lucide-react";
import { AuthForm } from "@/components/auth/auth-form";

interface AuthShowcaseProps {
  mode: "login" | "register";
  callbackUrl?: string;
  oauth: {
    google: boolean;
    github: boolean;
  };
}

export function AuthShowcase({ mode, callbackUrl, oauth }: AuthShowcaseProps) {
  const containerRef = React.useRef<HTMLElement | null>(null);

  function handleMouseMove(e: React.MouseEvent<HTMLElement>) {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
    el.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
  }

  return (
    <main
      ref={containerRef}
      onMouseMove={handleMouseMove}
      className="group/hero relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-10"
    >
      {/* Animated aurora orbs, dot grid, and cursor-following spotlight */}
      <div
        aria-hidden="true"
        className="animate-aurora pointer-events-none absolute -left-32 -top-32 h-[26rem] w-[26rem] rounded-full bg-indigo-500/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="animate-aurora-slow pointer-events-none absolute -bottom-32 -right-32 h-[30rem] w-[30rem] rounded-full bg-violet-500/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="bg-dot-grid pointer-events-none absolute inset-0"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover/hero:opacity-100"
        style={{
          background:
            "radial-gradient(640px circle at var(--spot-x, 50%) var(--spot-y, 40%), color-mix(in srgb, var(--primary) 13%, transparent), transparent 70%)",
        }}
      />

      <div className="relative z-10 mx-auto grid w-full max-w-5xl items-center gap-8 lg:grid-cols-12 lg:gap-10">
        {/* Compact animated header on mobile/tablet */}
        <div className="animate-fade-up text-center lg:hidden">
          <div className="glass-surface mx-auto mb-3 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse-ring" />
            <span>TaskFlow · Linear-lite SaaS</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">
            Ship projects faster,{" "}
            <span className="animate-gradient-text bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-500 bg-clip-text text-transparent">
              without the clutter.
            </span>
          </h1>
        </div>

        {/* Left: Animated SaaS Hero & Floating Kanban Preview */}
        <section className="hidden space-y-6 lg:col-span-7 lg:block">
          <div className="animate-fade-up glass-surface relative inline-flex items-center gap-2 overflow-hidden rounded-full border px-3 py-1 text-xs font-medium">
            <span className="animate-shimmer pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-primary/15 to-transparent" />
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse-ring" />
            <span className="relative">TaskFlow Workspace · Linear-lite SaaS</span>
          </div>

          <div className="animate-fade-up stagger-2 space-y-3">
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
              Ship projects faster,{" "}
              <span className="animate-gradient-text bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-500 bg-clip-text text-transparent">
                without the clutter.
              </span>
            </h1>
            <p className="max-w-lg text-base text-muted-foreground">
              Multi-tenant workspaces, accessible Kanban &amp; Calendar views,
              subtask checklists, and instant{" "}
              <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-xs">
                ⌘K
              </kbd>{" "}
              navigation.
            </p>
          </div>

          {/* Floating animated Kanban preview cards */}
          <div className="animate-fade-up stagger-4 relative grid grid-cols-3 gap-3 pt-2">
            <div className="animate-float card-interactive glass-surface rounded-xl border p-3.5 shadow-sm">
              <div className="mb-2 flex items-center justify-between text-[11px] text-muted-foreground">
                <span className="font-mono">CORE-12</span>
                <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                  In Progress
                </span>
              </div>
              <p className="text-xs font-semibold leading-snug">
                Keyboard-first Kanban drag &amp; drop
              </p>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div className="animate-bar-grow relative h-full w-2/3 rounded-full bg-indigo-500">
                  <span className="animate-shimmer absolute inset-0 bg-gradient-to-r from-transparent via-white/35 to-transparent" />
                </div>
              </div>
            </div>

            <div className="animate-float-delayed card-interactive glass-surface rounded-xl border p-3.5 shadow-sm">
              <div className="mb-2 flex items-center justify-between text-[11px] text-muted-foreground">
                <span className="font-mono">CORE-14</span>
                <span className="rounded bg-red-500/15 px-1.5 py-0.5 text-[10px] font-medium text-red-600 dark:text-red-400">
                  Urgent
                </span>
              </div>
              <p className="text-xs font-semibold leading-snug">
                RBAC roles &amp; 7-day invite tokens
              </p>
              <div className="mt-3 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                <span>3/4 subtasks</span>
              </div>
            </div>

            <div className="animate-float-slow card-interactive glass-surface rounded-xl border p-3.5 shadow-sm">
              <div className="mb-2 flex items-center justify-between text-[11px] text-muted-foreground">
                <span className="font-mono">CORE-18</span>
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                  Done
                </span>
              </div>
              <p className="text-xs font-semibold leading-snug">
                Calendar, List &amp; CSV export
              </p>
              <div className="mt-3 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
                <span>5 story pts</span>
              </div>
            </div>
          </div>

          <div className="animate-fade-up stagger-6 flex flex-wrap gap-3 pt-1 text-xs text-muted-foreground">
            <span className="glass-surface card-interactive inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1">
              <Command className="h-3.5 w-3.5 text-primary" />
              Command Palette
            </span>
            <span className="glass-surface card-interactive inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1">
              <Layers className="h-3.5 w-3.5 text-primary" />
              Board · List · Calendar
            </span>
            <span className="glass-surface card-interactive inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1">
              <GitBranch className="h-3.5 w-3.5 text-primary" />
              Prisma + NextAuth v5
            </span>
          </div>
        </section>

        {/* Right: Auth Card with subtle breathing glow */}
        <section className="animate-fade-up stagger-3 flex justify-center lg:col-span-5">
          <div className="w-full max-w-md rounded-xl animate-glow-breathe">
            <AuthForm mode={mode} callbackUrl={callbackUrl} oauth={oauth} />
          </div>
        </section>
      </div>
    </main>
  );
}
