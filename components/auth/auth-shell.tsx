import {
  CheckSquare,
  Command,
  GitBranch,
  Layers,
  Repeat,
  ShieldCheck,
  Webhook,
} from "lucide-react";

const FEATURES = [
  { icon: Repeat, label: "Sprints & Cycles" },
  { icon: GitBranch, label: "Task Blockers" },
  { icon: Webhook, label: "Signed Webhooks" },
  { icon: Command, label: "⌘K Quick Jump" },
  { icon: ShieldCheck, label: "Multi-Tenant RBAC" },
];

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background p-4 sm:p-6">
      {/* Subtle dot-grid pattern */}
      <div className="bg-dot-grid pointer-events-none absolute inset-0 opacity-50" />

      {/* Animated drifting aurora orbs */}
      <div className="animate-aurora pointer-events-none absolute -left-32 -top-32 h-[420px] w-[420px] rounded-full bg-primary/25 blur-3xl" />
      <div className="animate-aurora-slow pointer-events-none absolute -bottom-36 -right-28 h-[460px] w-[460px] rounded-full bg-violet-500/20 blur-3xl" />
      <div className="animate-aurora pointer-events-none absolute left-1/2 top-1/3 h-[280px] w-[280px] -translate-x-1/2 rounded-full bg-sky-500/15 blur-3xl" />

      <div className="relative z-10 grid w-full max-w-5xl items-center gap-10 lg:grid-cols-2 lg:gap-14">
        {/* Left Animated Product Showcase (Desktop) */}
        <section className="hidden space-y-7 lg:block">
          <div className="animate-fade-up inline-flex items-center gap-2 rounded-full border bg-card/70 px-3 py-1 text-xs font-medium text-muted-foreground shadow-xs backdrop-blur-md">
            <span className="animate-pulse-ring h-2 w-2 rounded-full bg-primary" />
            <span>Multi-tenant Project &amp; Sprint Engine</span>
          </div>

          <div className="animate-fade-up stagger-1 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-violet-600 text-primary-foreground shadow-md shadow-primary/25">
                <Layers className="h-5 w-5" />
              </span>
              <span className="text-xl font-bold tracking-tight">TaskFlow</span>
            </div>
            <h1 className="text-4xl font-bold tracking-tight leading-[1.12]">
              Ship faster with{" "}
              <span className="animate-gradient-text bg-gradient-to-r from-primary via-violet-500 to-sky-500 bg-clip-text text-transparent">
                animated clarity
              </span>
              .
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
              Accessible Kanban boards, list &amp; calendar views, sprint rollovers, dependency tracking, and HMAC-signed webhooks — built for modern product teams.
            </p>
          </div>

          {/* Floating mini Kanban preview cards */}
          <div className="relative h-56 w-full max-w-md">
            <div className="animate-float glass-surface absolute left-0 top-2 w-64 rounded-xl border p-3.5 shadow-lg">
              <div className="mb-2 flex items-center justify-between text-[11px]">
                <span className="font-mono text-muted-foreground">CORE-14</span>
                <span className="inline-flex items-center gap-1 rounded border border-orange-500/30 bg-orange-500/15 px-1.5 py-0.5 text-[10px] font-medium text-orange-600 dark:text-orange-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
                  High
                </span>
              </div>
              <p className="text-xs font-semibold">
                Ship HMAC-signed webhook delivery
              </p>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div className="animate-bar-grow h-full w-3/4 rounded-full bg-gradient-to-r from-primary to-violet-500" />
              </div>
              <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <CheckSquare className="h-3 w-3 text-emerald-500" />
                  3/4 subtasks
                </span>
                <span className="rounded bg-muted px-1.5 py-0.5 font-mono">
                  5pt
                </span>
              </div>
            </div>

            <div className="animate-float-delayed glass-surface absolute bottom-4 right-0 w-60 rounded-xl border p-3.5 shadow-lg">
              <div className="mb-2 flex items-center justify-between text-[11px]">
                <span className="flex items-center gap-1.5 font-medium text-primary">
                  <span className="animate-pulse-ring h-1.5 w-1.5 rounded-full bg-primary" />
                  Sprint 2 Active
                </span>
                <span className="font-mono text-muted-foreground">78%</span>
              </div>
              <p className="text-xs font-medium text-muted-foreground">
                14/18 tasks completed · 42 pts shipped
              </p>
              <div className="mt-2.5 flex h-2 w-full overflow-hidden rounded-full bg-muted">
                <div className="animate-bar-grow h-full w-[55%] bg-emerald-500" />
                <div className="animate-bar-grow stagger-2 h-full w-[23%] bg-amber-500" />
              </div>
            </div>

            <div className="animate-float-slow glass-surface absolute bottom-0 left-8 flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-medium shadow-md">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span>Alex moved CORE-9 to Done</span>
            </div>
          </div>

          {/* Feature pills */}
          <div className="animate-fade-up stagger-3 flex flex-wrap gap-2">
            {FEATURES.map(({ icon: Icon, label }) => (
              <span
                key={label}
                className="inline-flex items-center gap-1.5 rounded-full border bg-card/60 px-3 py-1 text-xs text-muted-foreground backdrop-blur-sm transition-colors hover:border-primary/40 hover:text-foreground"
              >
                <Icon className="h-3.5 w-3.5 text-primary" />
                {label}
              </span>
            ))}
          </div>
        </section>

        {/* Right Auth Card */}
        <div className="flex justify-center lg:justify-end">
          <div className="animate-fade-up stagger-2 w-full max-w-md">
            {children}
          </div>
        </div>
      </div>
    </main>
  );
}
