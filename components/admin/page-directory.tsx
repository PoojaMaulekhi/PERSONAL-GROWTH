"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Code2,
  Compass,
  Download,
  Eye,
  FolderKanban,
  Globe,
  KeyRound,
  Layers,
  LayoutDashboard,
  ListTodo,
  LogIn,
  Search,
  Settings,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  PagePreviewDialog,
  PreviewTarget,
} from "@/components/admin/page-preview-dialog";

export interface DirectoryProject {
  id: string;
  name: string;
  key: string;
  color: string;
  taskCount: number;
}

export interface DirectoryWorkspace {
  slug: string;
  name: string;
  role: string;
}

interface DirectoryLink {
  id: string;
  category: string;
  title: string;
  path: string;
  sourceFile: string;
  description: string;
  badge?: string;
  color?: string;
  external?: boolean;
  isJson?: boolean;
  downloadable?: boolean;
  icon:
    | "dashboard"
    | "tasks"
    | "admin"
    | "ops"
    | "users"
    | "audit"
    | "code"
    | "settings"
    | "project"
    | "export"
    | "api"
    | "workspace"
    | "auth";
}

interface PageDirectoryProps {
  workspaceSlug: string;
  projects: DirectoryProject[];
  workspaces: DirectoryWorkspace[];
  pendingInviteCount: number;
}

function renderIcon(kind: DirectoryLink["icon"], color?: string) {
  switch (kind) {
    case "dashboard":
      return <LayoutDashboard className="h-4 w-4 text-primary" />;
    case "tasks":
      return <ListTodo className="h-4 w-4 text-indigo-500" />;
    case "admin":
      return <ShieldCheck className="h-4 w-4 text-primary" />;
    case "ops":
      return <Layers className="h-4 w-4 text-violet-500" />;
    case "users":
      return <Users className="h-4 w-4 text-sky-500" />;
    case "audit":
      return <Activity className="h-4 w-4 text-amber-500" />;
    case "code":
      return <Code2 className="h-4 w-4 text-indigo-500" />;
    case "settings":
      return <Settings className="h-4 w-4 text-muted-foreground" />;
    case "project":
      return (
        <span
          className="h-3 w-3 rounded-full"
          style={{ backgroundColor: color ?? "#6366f1" }}
        />
      );
    case "export":
      return <Download className="h-4 w-4 text-emerald-500" />;
    case "api":
      return <KeyRound className="h-4 w-4 text-orange-500" />;
    case "workspace":
      return <Globe className="h-4 w-4 text-primary" />;
    case "auth":
      return <LogIn className="h-4 w-4 text-muted-foreground" />;
    default:
      return <Compass className="h-4 w-4" />;
  }
}

export function PageDirectory({
  workspaceSlug,
  projects,
  workspaces,
  pendingInviteCount,
}: PageDirectoryProps) {
  const [query, setQuery] = React.useState("");
  const [previewTarget, setPreviewTarget] = React.useState<PreviewTarget | null>(
    null
  );

  const links = React.useMemo<DirectoryLink[]>(() => {
    const list: DirectoryLink[] = [
      {
        id: "core-dashboard",
        category: "Core Workspace",
        title: "Analytics Dashboard",
        path: `/${workspaceSlug}`,
        sourceFile: "app/(dashboard)/[slug]/page.tsx",
        description: "Interactive SVG charts, KPI metrics, velocity & workload.",
        icon: "dashboard",
      },
      {
        id: "core-all-tasks",
        category: "Core Workspace",
        title: "All Tasks Explorer",
        path: `/${workspaceSlug}/tasks`,
        sourceFile: "app/(dashboard)/[slug]/tasks/page.tsx",
        description: "Unified cross-project search, blocker filter & CSV export.",
        badge: "NEW",
        icon: "tasks",
      },
      {
        id: "core-settings",
        category: "Core Workspace",
        title: "Workspace Settings",
        path: `/${workspaceSlug}/settings`,
        sourceFile: "app/(dashboard)/[slug]/settings/page.tsx",
        description: "General config, invites, labels, webhooks & danger zone.",
        badge: pendingInviteCount > 0 ? `${pendingInviteCount} pending` : undefined,
        icon: "settings",
      },
      {
        id: "admin-home",
        category: "Admin Portal",
        title: "Admin Overview & Directory",
        path: `/${workspaceSlug}/admin`,
        sourceFile: "app/(dashboard)/[slug]/admin/page.tsx",
        description: "System health summary & complete route jump hub.",
        icon: "admin",
      },
      {
        id: "admin-ops",
        category: "Admin Portal",
        title: "Projects, Sprints & Blockers",
        path: `/${workspaceSlug}/admin/operations`,
        sourceFile: "app/(dashboard)/[slug]/admin/operations/page.tsx",
        description: "Monitor all projects, sprints, webhooks & blocked tasks.",
        icon: "ops",
      },
      {
        id: "admin-users",
        category: "Admin Portal",
        title: "Users, Roles & Invites",
        path: `/${workspaceSlug}/admin/users`,
        sourceFile: "app/(dashboard)/[slug]/admin/users/page.tsx",
        description: "Manage RBAC roles, task loads, invites & removals.",
        icon: "users",
      },
      {
        id: "admin-audit",
        category: "Admin Portal",
        title: "Audit Log Explorer",
        path: `/${workspaceSlug}/admin/audit`,
        sourceFile: "app/(dashboard)/[slug]/admin/audit/page.tsx",
        description: "Filterable security & activity timeline with CSV export.",
        icon: "audit",
      },
      {
        id: "admin-code",
        category: "Admin Portal",
        title: "Source Code Explorer",
        path: `/${workspaceSlug}/admin/code`,
        sourceFile: "app/(dashboard)/[slug]/admin/code/page.tsx",
        description: "Browse, search, copy & inspect every source file in the app.",
        badge: "IDE",
        icon: "code",
      },
    ];

    for (const p of projects) {
      list.push({
        id: `proj-${p.id}`,
        category: "Project Boards",
        title: p.name,
        path: `/${workspaceSlug}/projects/${p.id}`,
        sourceFile: "app/(dashboard)/[slug]/projects/[projectId]/page.tsx",
        description: "Kanban Board, List View, Calendar View & Sprints.",
        badge: `${p.key} · ${p.taskCount} tasks`,
        color: p.color,
        icon: "project",
      });
    }

    list.push(
      {
        id: "api-export",
        category: "API & Data",
        title: "Workspace JSON Export",
        path: `/api/workspaces/${workspaceSlug}/export`,
        sourceFile: "app/api/workspaces/[slug]/export/route.ts",
        description: "Live preview or download full workspace JSON snapshot.",
        badge: "GET JSON",
        external: true,
        isJson: true,
        downloadable: true,
        icon: "export",
      },
      {
        id: "api-session",
        category: "API & Data",
        title: "Auth.js Session Inspector",
        path: "/api/auth/session",
        sourceFile: "app/api/auth/[...nextauth]/route.ts",
        description: "Inspect active authenticated session JSON payload.",
        badge: "GET JSON",
        external: true,
        isJson: true,
        icon: "api",
      }
    );

    for (const ws of workspaces) {
      list.push({
        id: `ws-${ws.slug}`,
        category: "Workspaces",
        title: ws.name,
        path: `/${ws.slug}`,
        sourceFile: "app/(dashboard)/[slug]/page.tsx",
        description: `Switch to workspace /${ws.slug}`,
        badge: ws.role,
        icon: "workspace",
      });
    }

    list.push(
      {
        id: "auth-root",
        category: "Auth & System",
        title: "Root / Onboarding Router",
        path: "/",
        sourceFile: "app/(dashboard)/page.tsx",
        description: "Redirects to active workspace or shows onboarding.",
        icon: "workspace",
      },
      {
        id: "auth-login",
        category: "Auth & System",
        title: "Sign In Page",
        path: "/login",
        sourceFile: "app/(auth)/login/page.tsx",
        description: "Animated split-screen auth with demo sign-in & OAuth.",
        icon: "auth",
      },
      {
        id: "auth-register",
        category: "Auth & System",
        title: "Register Page",
        path: "/register",
        sourceFile: "app/(auth)/register/page.tsx",
        description: "New user account registration screen.",
        icon: "auth",
      }
    );

    return list;
  }, [workspaceSlug, projects, workspaces, pendingInviteCount]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return links;
    return links.filter(
      (l) =>
        l.title.toLowerCase().includes(q) ||
        l.path.toLowerCase().includes(q) ||
        l.category.toLowerCase().includes(q) ||
        l.description.toLowerCase().includes(q)
    );
  }, [links, query]);

  const categories = React.useMemo(() => {
    const map = new Map<string, DirectoryLink[]>();
    for (const item of filtered) {
      const arr = map.get(item.category) ?? [];
      arr.push(item);
      map.set(item.category, arr);
    }
    return Array.from(map.entries());
  }, [filtered]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            <Compass className="h-4 w-4 text-primary" />
            All Pages Directory ({filtered.length})
          </h2>
          <p className="text-xs text-muted-foreground">
            Open any route directly or click <strong>Preview</strong> for a live Desktop / Tablet / Mobile preview right here.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter pages or paths..."
            className="pl-8"
            aria-label="Filter pages"
          />
        </div>
      </div>

      {categories.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          No pages match &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <div className="space-y-6">
          {categories.map(([category, items], catIdx) => (
            <div key={category} className="space-y-2.5">
              <div className="flex items-center gap-2">
                {category === "Project Boards" ? (
                  <FolderKanban className="h-3.5 w-3.5 text-muted-foreground" />
                ) : category === "Workspaces" ? (
                  <UserPlus className="h-3.5 w-3.5 text-muted-foreground" />
                ) : null}
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {category} ({items.length})
                </h3>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((item, idx) => (
                  <div
                    key={item.id}
                    className={`card-interactive animate-fade-up stagger-${Math.min(
                      catIdx + idx + 1,
                      8
                    )} group flex flex-col justify-between rounded-xl border bg-card p-4`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted/70">
                          {renderIcon(item.icon, item.color)}
                        </div>
                        {item.badge && (
                          <Badge variant="secondary" className="text-[10px]">
                            {item.badge}
                          </Badge>
                        )}
                      </div>
                      <div>
                        <p className="font-semibold group-hover:text-primary">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 space-y-2.5">
                      <p className="truncate rounded bg-muted/50 px-2 py-1 font-mono text-[10px] text-muted-foreground">
                        {item.path}
                      </p>

                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 flex-1 px-2 text-xs"
                          onClick={() =>
                            setPreviewTarget({
                              title: item.title,
                              path: item.path,
                              isJson: item.isJson,
                              downloadable: item.downloadable,
                              sourceFile: item.sourceFile,
                              workspaceSlug,
                            })
                          }
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Preview
                        </Button>

                        <Button
                          asChild
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs"
                          title={`View source: ${item.sourceFile}`}
                        >
                          <Link
                            href={`/${workspaceSlug}/admin/code?file=${encodeURIComponent(
                              item.sourceFile
                            )}`}
                          >
                            <Code2 className="h-3.5 w-3.5" />
                            Code
                          </Link>
                        </Button>

                        {item.external ? (
                          <Button
                            asChild
                            size="sm"
                            variant="secondary"
                            className="h-7 px-2.5 text-xs"
                          >
                            <a
                              href={item.path}
                              target={item.icon === "api" ? "_blank" : undefined}
                              rel={
                                item.icon === "api"
                                  ? "noopener noreferrer"
                                  : undefined
                              }
                            >
                              {item.downloadable ? "JSON" : "Open"}
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </a>
                          </Button>
                        ) : (
                          <Button
                            asChild
                            size="sm"
                            variant="secondary"
                            className="h-7 px-2.5 text-xs"
                          >
                            <Link href={item.path}>
                              Open
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </Link>
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <PagePreviewDialog
        target={previewTarget}
        onClose={() => setPreviewTarget(null)}
      />
    </div>
  );
}
