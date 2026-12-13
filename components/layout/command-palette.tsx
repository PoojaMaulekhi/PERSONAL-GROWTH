"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  FolderKanban,
  LayoutDashboard,
  Moon,
  Search,
  Settings,
  Sun,
  CheckCircle2,
} from "lucide-react";
import { PRIORITY_META, PriorityValue } from "@/lib/board-types";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

export interface CommandTaskItem {
  id: string;
  number: number;
  title: string;
  projectId: string;
  projectKey: string;
  columnName: string;
  priority: PriorityValue;
}

interface CommandPaletteProps {
  workspaceSlug: string;
  projects: Array<{ id: string; name: string; key: string; color: string }>;
  tasks: CommandTaskItem[];
}

interface PaletteEntry {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  onSelect: () => void;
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
  const [activeIndex, setActiveIndex] = React.useState(0);

  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const entries = React.useMemo<PaletteEntry[]>(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteEntry[] = [];

    const navItems: PaletteEntry[] = [
      {
        id: "nav-dashboard",
        group: "Navigation",
        label: "Go to Dashboard",
        hint: "Overview",
        icon: <LayoutDashboard className="h-4 w-4 text-muted-foreground" />,
        onSelect: () => router.push(`/${workspaceSlug}`),
      },
      {
        id: "nav-settings",
        group: "Navigation",
        label: "Go to Workspace Settings",
        hint: "Members & Labels",
        icon: <Settings className="h-4 w-4 text-muted-foreground" />,
        onSelect: () => router.push(`/${workspaceSlug}/settings`),
      },
      {
        id: "action-theme",
        group: "Actions",
        label: `Switch to ${resolvedTheme === "dark" ? "Light" : "Dark"} Mode`,
        icon:
          resolvedTheme === "dark" ? (
            <Sun className="h-4 w-4 text-muted-foreground" />
          ) : (
            <Moon className="h-4 w-4 text-muted-foreground" />
          ),
        onSelect: () => setTheme(resolvedTheme === "dark" ? "light" : "dark"),
      },
    ];

    for (const item of navItems) {
      if (!q || item.label.toLowerCase().includes(q)) {
        list.push(item);
      }
    }

    for (const p of projects) {
      if (
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.key.toLowerCase().includes(q)
      ) {
        list.push({
          id: `proj-${p.id}`,
          group: "Projects",
          label: p.name,
          hint: p.key,
          icon: <FolderKanban className="h-4 w-4" style={{ color: p.color }} />,
          onSelect: () => router.push(`/${workspaceSlug}/projects/${p.id}`),
        });
      }
    }

    let taskMatches = 0;
    for (const t of tasks) {
      const code = `${t.projectKey}-${t.number}`;
      if (
        !q ||
        t.title.toLowerCase().includes(q) ||
        code.toLowerCase().includes(q)
      ) {
        list.push({
          id: `task-${t.id}`,
          group: "Tasks",
          label: `${code} · ${t.title}`,
          hint: t.columnName,
          icon: (
            <CheckCircle2
              className={cn(
                "h-4 w-4",
                t.priority === "URGENT"
                  ? "text-red-500"
                  : t.priority === "HIGH"
                    ? "text-orange-500"
                    : "text-muted-foreground"
              )}
            />
          ),
          onSelect: () =>
            router.push(`/${workspaceSlug}/projects/${t.projectId}?task=${t.id}`),
        });
        taskMatches++;
        if (taskMatches >= 12) break;
      }
    }

    return list;
  }, [query, projects, tasks, workspaceSlug, resolvedTheme, setTheme, router]);

  function runEntry(entry?: PaletteEntry) {
    if (!entry) return;
    setOpen(false);
    setQuery("");
    entry.onSelect();
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (entries.length ? (prev + 1) % entries.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        entries.length ? (prev - 1 + entries.length) % entries.length : 0
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      runEntry(entries[activeIndex] ?? entries[0]);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setActiveIndex(0);
          setOpen(true);
        }}
        className="flex w-full items-center justify-between rounded-md border bg-background px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <Search className="h-3.5 w-3.5" />
          <span>Quick search...</span>
        </span>
        <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px]">
          ⌘K
        </kbd>
      </button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) {
            setQuery("");
            setActiveIndex(0);
          }
        }}
      >
        <DialogContent className="max-w-lg gap-0 overflow-hidden p-0 [&>button]:hidden">
          <DialogTitle className="sr-only">Command palette</DialogTitle>
          <div className="flex items-center border-b px-3">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Search tasks, projects, or commands..."
              className="h-11 border-0 bg-transparent shadow-none focus-visible:ring-0"
              autoFocus
            />
          </div>

          <div className="max-h-80 overflow-y-auto p-2">
            {entries.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No matching tasks or commands.
              </p>
            ) : (
              <div className="space-y-1">
                {entries.map((entry, idx) => (
                  <button
                    key={entry.id}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => runEntry(entry)}
                    className={cn(
                      "flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-2 text-left text-sm cursor-pointer",
                      idx === activeIndex
                        ? "bg-accent text-accent-foreground"
                        : "hover:bg-accent/50"
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      {entry.icon}
                      <span className="truncate">{entry.label}</span>
                    </span>
                    <span className="shrink-0 text-[11px] text-muted-foreground">
                      {entry.hint ?? entry.group}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="flex items-center justify-between border-t bg-muted/30 px-3 py-1.5 text-[11px] text-muted-foreground">
            <span>↑↓ Navigate · ↵ Open · Esc Close</span>
            <span>{PRIORITY_META.URGENT.label ? "TaskFlow" : ""}</span>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
