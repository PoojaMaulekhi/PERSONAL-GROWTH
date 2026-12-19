"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CheckSquare,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  X,
} from "lucide-react";
import { logoutAction } from "@/actions/auth";
import { cn, getInitials } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { CommandPalette, PaletteTask } from "@/components/layout/command-palette";
import { Badge } from "@/components/ui/badge";
import {
  WorkspaceNavItem,
  WorkspaceSwitcher,
} from "@/components/layout/workspace-switcher";
import { CreateProjectDialog } from "@/components/settings/project-dialog";

export interface ProjectNavItem {
  id: string;
  name: string;
  key: string;
  color: string;
}

interface AppShellProps {
  user: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
  };
  currentWorkspace: WorkspaceNavItem;
  workspaces: WorkspaceNavItem[];
  projects: ProjectNavItem[];
  paletteTasks: PaletteTask[];
  children: React.ReactNode;
}

export function AppShell({
  user,
  currentWorkspace,
  workspaces,
  projects,
  paletteTasks,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const canManage =
    currentWorkspace.role === "OWNER" || currentWorkspace.role === "ADMIN";

  const sidebarContent = (
    <div className="flex h-full flex-col gap-4 p-4">
      <div className="flex items-center justify-between">
        <Link
          href={`/${currentWorkspace.slug}`}
          className="flex items-center gap-2 font-semibold tracking-tight"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground">
            TF
          </span>
          <span>TaskFlow</span>
        </Link>
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close sidebar"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <WorkspaceSwitcher
        currentWorkspace={currentWorkspace}
        workspaces={workspaces}
      />

      <nav className="flex-1 space-y-6 overflow-y-auto">
        <div className="space-y-1">
          <Link
            href={`/${currentWorkspace.slug}`}
            onClick={() => setMobileOpen(false)}
            className={cn(
              "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors",
              pathname === `/${currentWorkspace.slug}`
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
            )}
          >
            <LayoutDashboard className="h-4 w-4" />
            <span>Dashboard</span>
          </Link>
          <Link
            href={`/${currentWorkspace.slug}/my-tasks`}
            onClick={() => setMobileOpen(false)}
            className={cn(
              "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors",
              pathname === `/${currentWorkspace.slug}/my-tasks`
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
            )}
          >
            <CheckSquare className="h-4 w-4" />
            <span>My Tasks</span>
          </Link>
          <Link
            href={`/${currentWorkspace.slug}/analytics`}
            onClick={() => setMobileOpen(false)}
            className={cn(
              "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors",
              pathname === `/${currentWorkspace.slug}/analytics`
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
            )}
          >
            <BarChart3 className="h-4 w-4" />
            <span>Analytics</span>
          </Link>
          <Link
            href={`/${currentWorkspace.slug}/settings`}
            onClick={() => setMobileOpen(false)}
            className={cn(
              "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors",
              pathname === `/${currentWorkspace.slug}/settings`
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
            )}
          >
            <Settings className="h-4 w-4" />
            <span>Workspace Settings</span>
          </Link>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between px-2.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Projects
            </span>
            {canManage && (
              <CreateProjectDialog
                workspaceId={currentWorkspace.id}
                workspaceSlug={currentWorkspace.slug}
              />
            )}
          </div>

          {projects.length === 0 ? (
            <p className="px-2.5 text-xs text-muted-foreground">
              No projects yet.
            </p>
          ) : (
            <div className="space-y-1">
              {projects.map((project) => {
                const href = `/${currentWorkspace.slug}/projects/${project.id}`;
                const active = pathname.startsWith(href);
                return (
                  <Link
                    key={project.id}
                    href={href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-accent text-accent-foreground"
                        : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                    )}
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: project.color }}
                    />
                    <span className="truncate">{project.name}</span>
                    <span className="ml-auto font-mono text-[10px] text-muted-foreground">
                      {project.key}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </nav>

      <div className="border-t pt-3">
        <div className="flex items-center justify-between gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md p-1.5 text-left hover:bg-accent cursor-pointer"
              >
                <Avatar className="h-7 w-7">
                  {user.image && <AvatarImage src={user.image} alt={user.name || user.email} />}
                  <AvatarFallback>{getInitials(user.name, user.email)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium">
                    {user.name || "User"}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {user.email}
                  </p>
                </div>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              <DropdownMenuLabel>
                Signed in as {user.name || user.email}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => logoutAction()}
                className="text-destructive focus:text-destructive"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign out</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <ThemeToggle />
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r bg-card/40 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-background shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between gap-3 border-b bg-card/30 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex flex-1 items-center gap-3 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <CommandPalette
              workspaceSlug={currentWorkspace.slug}
              projects={projects}
              tasks={paletteTasks}
            />
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <Badge variant="outline" className="hidden sm:inline-flex font-mono text-[10px]">
              {currentWorkspace.role}
            </Badge>
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 overflow-x-hidden p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
