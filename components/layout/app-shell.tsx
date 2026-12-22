"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Code2,
  Layers,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Menu,
  PlayCircle,
  Settings,
  ShieldCheck,
  UserCog,
  Users,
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
import {
  CommandPalette,
  CommandTaskItem,
} from "@/components/layout/command-palette";
import {
  NotificationItem,
  NotificationsPopover,
} from "@/components/layout/notifications-popover";
import { FocusTimer } from "@/components/layout/focus-timer";
import { ProfileDialog } from "@/components/layout/profile-dialog";
import { ShortcutsDialog } from "@/components/layout/shortcuts-dialog";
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
    hasPassword: boolean;
  };
  currentWorkspace: WorkspaceNavItem;
  workspaces: WorkspaceNavItem[];
  projects: ProjectNavItem[];
  quickTasks: CommandTaskItem[];
  notifications: NotificationItem[];
  children: React.ReactNode;
}

export function AppShell({
  user,
  currentWorkspace,
  workspaces,
  projects,
  quickTasks,
  notifications,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [profileOpen, setProfileOpen] = React.useState(false);
  const mainRef = React.useRef<HTMLElement | null>(null);

  function handleMainMouseMove(e: React.MouseEvent<HTMLElement>) {
    const el = mainRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
    el.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
  }

  const canManage =
    currentWorkspace.role === "OWNER" || currentWorkspace.role === "ADMIN";

  const sidebarContent = (
    <div className="flex h-full flex-col gap-4 p-4">
      <div className="flex items-center justify-between">
        <Link
          href={`/${currentWorkspace.slug}`}
          className="group flex items-center gap-2 font-semibold tracking-tight"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-violet-600 text-xs font-bold text-primary-foreground shadow-sm shadow-primary/25 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-3">
            TF
          </span>
          <span className="transition-colors group-hover:text-primary">TaskFlow</span>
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

      <CommandPalette
        workspaceSlug={currentWorkspace.slug}
        isAdmin={canManage}
        projects={projects}
        tasks={quickTasks}
      />

      <nav className="flex-1 space-y-6 overflow-y-auto">
        <div className="space-y-1">
          <Link
            href={`/${currentWorkspace.slug}`}
            onClick={() => setMobileOpen(false)}
            className={cn(
              "relative flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-all duration-150",
              pathname === `/${currentWorkspace.slug}`
                ? "bg-accent text-accent-foreground shadow-xs before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-0.5 before:rounded-full before:bg-primary"
                : "text-muted-foreground hover:translate-x-0.5 hover:bg-accent/60 hover:text-foreground"
            )}
          >
            <LayoutDashboard className="h-4 w-4" />
            <span>Dashboard</span>
          </Link>
          <Link
            href={`/${currentWorkspace.slug}/tasks`}
            onClick={() => setMobileOpen(false)}
            className={cn(
              "relative flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-all duration-150",
              pathname === `/${currentWorkspace.slug}/tasks`
                ? "bg-accent text-accent-foreground shadow-xs before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-0.5 before:rounded-full before:bg-primary"
                : "text-muted-foreground hover:translate-x-0.5 hover:bg-accent/60 hover:text-foreground"
            )}
          >
            <ListTodo className="h-4 w-4" />
            <span>All Tasks</span>
          </Link>
          <Link
            href={`/${currentWorkspace.slug}/guide`}
            onClick={() => setMobileOpen(false)}
            className={cn(
              "relative flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-all duration-150",
              pathname === `/${currentWorkspace.slug}/guide`
                ? "bg-accent text-accent-foreground shadow-xs before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-0.5 before:rounded-full before:bg-primary"
                : "text-muted-foreground hover:translate-x-0.5 hover:bg-accent/60 hover:text-foreground"
            )}
          >
            <PlayCircle className="h-4 w-4 text-primary" />
            <span>Demo Video</span>
          </Link>
          <Link
            href={`/${currentWorkspace.slug}/settings`}
            onClick={() => setMobileOpen(false)}
            className={cn(
              "relative flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-all duration-150",
              pathname === `/${currentWorkspace.slug}/settings`
                ? "bg-accent text-accent-foreground shadow-xs before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-0.5 before:rounded-full before:bg-primary"
                : "text-muted-foreground hover:translate-x-0.5 hover:bg-accent/60 hover:text-foreground"
            )}
          >
            <Settings className="h-4 w-4" />
            <span>Workspace Settings</span>
          </Link>
          {canManage && (
            <div className="space-y-1 pt-2">
              <div className="px-2.5 pb-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Admin Portal
                </span>
              </div>
              {[
                {
                  href: `/${currentWorkspace.slug}/admin`,
                  label: "Overview & Directory",
                  icon: ShieldCheck,
                  exact: true,
                },
                {
                  href: `/${currentWorkspace.slug}/admin/operations`,
                  label: "Operations & Blockers",
                  icon: Layers,
                  exact: false,
                },
                {
                  href: `/${currentWorkspace.slug}/admin/users`,
                  label: "Users & Invites",
                  icon: Users,
                  exact: false,
                },
                {
                  href: `/${currentWorkspace.slug}/admin/audit`,
                  label: "Audit Log",
                  icon: Activity,
                  exact: false,
                },
                {
                  href: `/${currentWorkspace.slug}/admin/code`,
                  label: "Code Explorer",
                  icon: Code2,
                  exact: false,
                },
              ].map((item) => {
                const Icon = item.icon;
                const active = item.exact
                  ? pathname === item.href
                  : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "relative flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-all duration-150",
                      active
                        ? "bg-accent text-accent-foreground shadow-xs before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-0.5 before:rounded-full before:bg-primary"
                        : "text-muted-foreground hover:translate-x-0.5 hover:bg-accent/60 hover:text-foreground"
                    )}
                  >
                    <Icon className={cn("h-4 w-4", item.exact && "text-primary")} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          )}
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
                      "group relative flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-all duration-150",
                      active
                        ? "bg-accent text-accent-foreground shadow-xs before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-0.5 before:rounded-full before:bg-primary"
                        : "text-muted-foreground hover:translate-x-0.5 hover:bg-accent/60 hover:text-foreground"
                    )}
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full transition-transform duration-200 group-hover:scale-125"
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
              <DropdownMenuItem onClick={() => setProfileOpen(true)}>
                <UserCog className="h-4 w-4" />
                <span>Account settings</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => logoutAction()}
                className="text-destructive focus:text-destructive"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign out</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <div className="flex items-center gap-0.5">
            <FocusTimer />
            <NotificationsPopover
              workspaceSlug={currentWorkspace.slug}
              items={notifications}
            />
            <ShortcutsDialog />
            <ThemeToggle />
          </div>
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
            className="animate-fade-in fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="animate-slide-in-left relative z-10 w-64 border-r bg-background shadow-2xl">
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
              isAdmin={canManage}
              projects={projects}
              tasks={quickTasks}
            />
          </div>
          <div className="flex items-center gap-1">
            <FocusTimer />
            <NotificationsPopover
              workspaceSlug={currentWorkspace.slug}
              items={notifications}
            />
            <ThemeToggle />
          </div>
        </header>

        <main
          ref={mainRef}
          onMouseMove={handleMainMouseMove}
          className="group/main relative flex-1 overflow-x-hidden p-4 sm:p-6"
        >
          {/* Ambient aurora + interactive cursor spotlight in workspace center */}
          <div
            aria-hidden="true"
            className="bg-dot-grid pointer-events-none fixed inset-0 -z-10 opacity-45"
          />
          <div
            aria-hidden="true"
            className="animate-aurora pointer-events-none fixed -right-24 top-16 -z-10 h-80 w-80 rounded-full bg-indigo-500/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="animate-aurora-slow pointer-events-none fixed bottom-10 left-1/3 -z-10 h-80 w-80 rounded-full bg-violet-500/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 opacity-0 transition-opacity duration-500 group-hover/main:opacity-100"
            style={{
              background:
                "radial-gradient(520px circle at var(--spot-x, 50%) var(--spot-y, 30%), color-mix(in srgb, var(--primary) 9%, transparent), transparent 70%)",
            }}
          />
          <div key={pathname} className="animate-fade-up relative z-10 h-full">
            {children}
          </div>
        </main>
      </div>

      <ProfileDialog
        open={profileOpen}
        onOpenChange={setProfileOpen}
        user={user}
      />
    </div>
  );
}
