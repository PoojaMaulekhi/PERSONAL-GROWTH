"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  CheckSquare,
  FolderKanban,
  LayoutDashboard,
  Moon,
  Search,
  Settings,
  Sun,
  X,
} from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/utils";
import { PRIORITY_META, PriorityValue } from "@/lib/board-types";

export interface PaletteTask {
  id: string;
  key: string;
  title: string;
  projectId: string;
  projectName: string;
  priority: PriorityValue;
}

export interface PaletteProject {
  id: string;
  name: string;
  key: string;
  color: string;
}

interface CommandPaletteProps {
  workspaceSlug: string;
  projects: PaletteProject[];
  tasks: PaletteTask[];
}

export function CommandPalette({
  workspaceSlug,
  projects,
  tasks,
}: CommandPaletteProps) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  React.useEffect(() => {
    if (open) {
      setQuery("");
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const q = query.trim().toLowerCase();

  const navItems = [
    {
      id: "nav-dashboard",
      label: "Dashboard Overview",
      href: `/${workspaceSlug}`,
      icon: LayoutDashboard,
    },
    {
      id: "nav-my-tasks",
      label: "My Tasks",
      href: `/${workspaceSlug}/my-tasks`,
      icon: CheckSquare,
    },
    {
      id: "nav-analytics",
      label: "Analytics & Insights",
      href: `/${workspaceSlug}/analytics`,
      icon: BarChart3,
    },
    {
      id: "nav-settings",
      label: "Workspace Settings",
      href: `/${workspaceSlug}/settings`,
      icon: Settings,
    },
  ].filter((item) => !q || item.label.toLowerCase().includes(q));

  const matchedProjects = projects.filter(
    (p) =>
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.key.toLowerCase().includes(q)
  );

  const matchedTasks = tasks
    .filter(
      (t) =>
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.key.toLowerCase().includes(q) ||
        t.projectName.toLowerCase().includes(q)
    )
    .slice(0, 8);

  const navigate = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-9 w-full max-w-xs items-center gap-2 rounded-lg border bg-muted/40 px-3 text-sm text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground"
      >
        <Search className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">Search tasks, projects...</span>
        <kbd className="ml-auto hidden rounded border bg-background px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground sm:inline-block">
          Ctrl K
        </kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-[12vh] backdrop-blur-xs"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-xl border bg-popover shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b px-4 py-3">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type a command or search tasks & projects..."
                className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                aria-label="Close search"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[380px] overflow-y-auto p-2 space-y-3">
              {navItems.length > 0 && (
                <div>
                  <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Navigation
                  </p>
                  <div className="space-y-0.5">
                    {navItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => navigate(item.href)}
                          className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm hover:bg-accent"
                        >
                          <Icon className="h-4 w-4 text-muted-foreground" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                    {(!q || "theme dark light toggle".includes(q)) && (
                      <button
                        type="button"
                        onClick={() => {
                          setTheme(resolvedTheme === "dark" ? "light" : "dark");
                          setOpen(false);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm hover:bg-accent"
                      >
                        {resolvedTheme === "dark" ? (
                          <Sun className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Moon className="h-4 w-4 text-muted-foreground" />
                        )}
                        <span>
                          Switch to {resolvedTheme === "dark" ? "Light" : "Dark"} mode
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {matchedProjects.length > 0 && (
                <div>
                  <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Projects
                  </p>
                  <div className="space-y-0.5">
                    {matchedProjects.map((project) => (
                      <button
                        key={project.id}
                        type="button"
                        onClick={() =>
                          navigate(`/${workspaceSlug}/projects/${project.id}`)
                        }
                        className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm hover:bg-accent"
                      >
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: project.color }}
                        />
                        <FolderKanban className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="truncate">{project.name}</span>
                        <span className="ml-auto font-mono text-[11px] text-muted-foreground">
                          {project.key}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {matchedTasks.length > 0 && (
                <div>
                  <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Tasks
                  </p>
                  <div className="space-y-0.5">
                    {matchedTasks.map((task) => {
                      const meta = PRIORITY_META[task.priority];
                      return (
                        <button
                          key={task.id}
                          type="button"
                          onClick={() =>
                            navigate(`/${workspaceSlug}/projects/${task.projectId}`)
                          }
                          className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm hover:bg-accent"
                        >
                          <span
                            className={cn("h-2 w-2 shrink-0 rounded-full", meta.dotClass)}
                          />
                          <span className="shrink-0 font-mono text-xs text-muted-foreground">
                            {task.key}
                          </span>
                          <span className="truncate">{task.title}</span>
                          <span className="ml-auto shrink-0 text-[11px] text-muted-foreground">
                            {task.projectName}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {navItems.length === 0 &&
                matchedProjects.length === 0 &&
                matchedTasks.length === 0 && (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    No matching results for &ldquo;{query}&rdquo;
                  </p>
                )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
