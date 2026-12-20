"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Code2,
  Compass,
  Layers,
  ShieldCheck,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

interface AdminNavProps {
  workspaceSlug: string;
  workspaceName: string;
  role: "OWNER" | "ADMIN";
}

export function AdminNav({ workspaceSlug, workspaceName, role }: AdminNavProps) {
  const pathname = usePathname();
  const base = `/${workspaceSlug}/admin`;

  const tabs = [
    {
      href: base,
      label: "Overview & Directory",
      icon: Compass,
      exact: true,
    },
    {
      href: `${base}/operations`,
      label: "Projects & Operations",
      icon: Layers,
      exact: false,
    },
    {
      href: `${base}/users`,
      label: "Users & Invites",
      icon: Users,
      exact: false,
    },
    {
      href: `${base}/audit`,
      label: "Audit Log",
      icon: Activity,
      exact: false,
    },
    {
      href: `${base}/code`,
      label: "Code Explorer",
      icon: Code2,
      exact: false,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="animate-fade-down relative overflow-hidden rounded-2xl border bg-gradient-to-r from-primary/10 via-violet-500/8 to-sky-500/5 p-5 shadow-xs">
        <div className="animate-aurora pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-primary/20 blur-3xl" />
        <div className="animate-aurora-slow pointer-events-none absolute -bottom-16 left-1/3 h-36 w-36 rounded-full bg-violet-500/15 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-violet-600 text-primary-foreground shadow-md shadow-primary/25">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight">
                  Admin Portal
                </h1>
                <Badge className="text-[10px]">{role}</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Control center &amp; full page directory for{" "}
                <span className="font-medium text-foreground">
                  {workspaceName}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="animate-pulse-ring h-2 w-2 rounded-full bg-emerald-500" />
            <span>RBAC Protected</span>
          </div>
        </div>
      </div>

      <nav
        aria-label="Admin Portal navigation"
        className="flex gap-1.5 overflow-x-auto border-b pb-2"
      >
        {tabs.map((tab) => {
          const active = tab.exact
            ? pathname === tab.href
            : pathname.startsWith(tab.href);
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-200 active:scale-[0.97]",
                active
                  ? "bg-gradient-to-r from-primary to-violet-600 text-primary-foreground shadow-md shadow-primary/25"
                  : "text-muted-foreground hover:-translate-y-px hover:bg-accent hover:text-foreground"
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
