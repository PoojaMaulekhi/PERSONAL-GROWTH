"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import {
  AlignLeft,
  Ban,
  Calendar,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  MessageSquare,
  Paperclip,
  Plus,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  bulkDeleteTasksAction,
  bulkUpdateTasksAction,
} from "@/actions/task";
import {
  BoardColumn,
  BoardSprint,
  BoardTask,
  BoardUser,
  PRIORITY_META,
  PriorityValue,
} from "@/lib/board-types";
import { cn, getDaysDeltaLabel, getDueStatus, getInitials } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface ListViewProps {
  projectId: string;
  columns: BoardColumn[];
  sprints: BoardSprint[];
  members: BoardUser[];
  canBulkDelete: boolean;
  projectKey: string;
  onSelectTask: (task: BoardTask) => void;
  onAddTask: (columnId: string) => void;
}

export function ListView({
  projectId,
  columns,
  sprints,
  members,
  canBulkDelete,
  projectKey,
  onSelectTask,
  onAddTask,
}: ListViewProps) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [collapsedIds, setCollapsedIds] = React.useState<string[]>([]);
  const [busy, setBusy] = React.useState(false);

  function toggleCollapse(columnId: string) {
    setCollapsedIds((prev) =>
      prev.includes(columnId)
        ? prev.filter((id) => id !== columnId)
        : [...prev, columnId]
    );
  }

  function toggleOne(taskId: string) {
    setSelectedIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  }

  function toggleColumn(col: BoardColumn) {
    const colIds = col.tasks.map((t) => t.id);
    if (colIds.length === 0) return;
    const allSelected = colIds.every((id) => selectedIds.includes(id));
    setSelectedIds((prev) =>
      allSelected
        ? prev.filter((id) => !colIds.includes(id))
        : Array.from(new Set([...prev, ...colIds]))
    );
  }

  async function runBulkUpdate(patch: {
    columnId?: string;
    sprintId?: string | null;
    priority?: PriorityValue;
    assigneeId?: string | null;
  }) {
    if (selectedIds.length === 0) return;
    setBusy(true);
    try {
      const res = await bulkUpdateTasksAction({
        projectId,
        taskIds: selectedIds,
        ...patch,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Updated ${res.data.count} tasks`);
      setSelectedIds([]);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function runBulkDelete() {
    if (selectedIds.length === 0) return;
    if (!confirm(`Delete ${selectedIds.length} selected task(s) permanently?`)) {
      return;
    }
    setBusy(true);
    try {
      const res = await bulkDeleteTasksAction({
        projectId,
        taskIds: selectedIds,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Deleted ${res.data.count} tasks`);
      setSelectedIds([]);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {selectedIds.length > 0 && (
        <div className="animate-fade-down glass-surface sticky top-2 z-20 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/30 px-3 py-2 shadow-lg">
          <div className="flex items-center gap-2 text-sm font-medium">
            <span>{selectedIds.length} selected</span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-xs"
              onClick={() => setSelectedIds([])}
            >
              <X className="h-3.5 w-3.5" />
              Clear
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              disabled={busy}
              onValueChange={(v) => runBulkUpdate({ columnId: v })}
            >
              <SelectTrigger className="h-8 w-36 text-xs">
                <SelectValue placeholder="Move to..." />
              </SelectTrigger>
              <SelectContent>
                {columns.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              disabled={busy}
              onValueChange={(v) =>
                runBulkUpdate({ priority: v as PriorityValue })
              }
            >
              <SelectTrigger className="h-8 w-32 text-xs">
                <SelectValue placeholder="Priority..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="URGENT">Urgent</SelectItem>
                <SelectItem value="HIGH">High</SelectItem>
                <SelectItem value="MEDIUM">Medium</SelectItem>
                <SelectItem value="LOW">Low</SelectItem>
                <SelectItem value="NONE">None</SelectItem>
              </SelectContent>
            </Select>

            <Select
              disabled={busy}
              onValueChange={(v) =>
                runBulkUpdate({ assigneeId: v === "UNASSIGNED" ? null : v })
              }
            >
              <SelectTrigger className="h-8 w-36 text-xs">
                <SelectValue placeholder="Assign to..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="UNASSIGNED">Unassigned</SelectItem>
                {members.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name || m.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {sprints.length > 0 && (
              <Select
                disabled={busy}
                onValueChange={(v) =>
                  runBulkUpdate({ sprintId: v === "BACKLOG" ? null : v })
                }
              >
                <SelectTrigger className="h-8 w-36 text-xs">
                  <SelectValue placeholder="Sprint..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="BACKLOG">Backlog</SelectItem>
                  {sprints.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {canBulkDelete && (
              <Button
                type="button"
                size="sm"
                variant="destructive"
                className="h-8 text-xs"
                disabled={busy}
                onClick={runBulkDelete}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </Button>
            )}
          </div>
        </div>
      )}

      {columns.map((column) => {
        const dotColor =
          column.category === "DONE"
            ? "bg-emerald-500"
            : column.category === "IN_PROGRESS"
              ? "bg-amber-500"
              : "bg-slate-400";

        const allColSelected =
          column.tasks.length > 0 &&
          column.tasks.every((t) => selectedIds.includes(t.id));
        const isCollapsed = collapsedIds.includes(column.id);
        const totalPoints = column.tasks.reduce(
          (sum, t) => sum + (t.estimate ?? 0),
          0
        );

        return (
          <div key={column.id} className="overflow-hidden rounded-lg border bg-card">
            <div className="flex items-center justify-between border-b bg-muted/40 px-4 py-2.5">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => toggleCollapse(column.id)}
                  className="text-muted-foreground hover:text-foreground cursor-pointer"
                  aria-label={`${isCollapsed ? "Expand" : "Collapse"} ${column.name}`}
                >
                  {isCollapsed ? (
                    <ChevronRight className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
                {column.tasks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => toggleColumn(column)}
                    className="text-muted-foreground hover:text-foreground cursor-pointer"
                    aria-label={`Select all in ${column.name}`}
                  >
                    {allColSelected ? (
                      <CheckSquare className="h-4 w-4 text-primary" />
                    ) : (
                      <Square className="h-4 w-4" />
                    )}
                  </button>
                )}
                <span className={cn("h-2 w-2 rounded-full", dotColor)} />
                <span className="text-sm font-semibold">{column.name}</span>
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                  {column.tasks.length}
                </span>
                {totalPoints > 0 && (
                  <span className="rounded bg-background/80 px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                    {totalPoints}pt
                  </span>
                )}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 text-xs"
                onClick={() => onAddTask(column.id)}
              >
                <Plus className="h-3.5 w-3.5" />
                Add task
              </Button>
            </div>

            {isCollapsed ? null : column.tasks.length === 0 ? (
              <p className="px-4 py-3 text-xs text-muted-foreground">
                No tasks in {column.name}.
              </p>
            ) : (
              <div className="divide-y">
                {column.tasks.map((task) => {
                  const priority = PRIORITY_META[task.priority];
                  const dueObj = task.dueDate ? new Date(task.dueDate) : null;
                  const dueStatus = getDueStatus(
                    task.dueDate,
                    column.category === "DONE"
                  );
                  const dueDelta = getDaysDeltaLabel(task.dueDate);
                  const completedSubtasks = task.subtasks.filter(
                    (s) => s.completed
                  ).length;
                  const checked = selectedIds.includes(task.id);
                  const openBlockers = task.blockedBy.filter(
                    (d) => d.task.columnCategory !== "DONE"
                  );

                  return (
                    <div
                      key={task.id}
                      className={cn(
                        "flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-sm transition-all duration-150 hover:bg-accent/50",
                        checked && "bg-primary/5"
                      )}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <button
                          type="button"
                          onClick={() => toggleOne(task.id)}
                          className="text-muted-foreground hover:text-foreground cursor-pointer"
                          aria-label={`Select ${projectKey}-${task.number}`}
                        >
                          {checked ? (
                            <CheckSquare className="h-4 w-4 text-primary" />
                          ) : (
                            <Square className="h-4 w-4" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => onSelectTask(task)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                        >
                          <span className="w-16 shrink-0 font-mono text-xs text-muted-foreground">
                            {projectKey}-{task.number}
                          </span>
                          <span className="truncate font-medium">{task.title}</span>
                          {openBlockers.length > 0 &&
                            column.category !== "DONE" && (
                              <span
                                className="inline-flex shrink-0 items-center gap-0.5 rounded bg-destructive/15 px-1.5 py-0.5 text-[10px] font-semibold text-destructive"
                                title={`Blocked by ${openBlockers.map((b) => `${b.task.projectKey}-${b.task.number}`).join(", ")}`}
                              >
                                <Ban className="h-2.5 w-2.5" />
                                Blocked
                              </span>
                            )}
                          <div className="hidden flex-wrap gap-1 sm:flex">
                            {task.labels.map((label) => (
                              <span
                                key={label.id}
                                className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px]"
                              >
                                <span
                                  className="h-1.5 w-1.5 rounded-full"
                                  style={{ backgroundColor: label.color }}
                                />
                                {label.name}
                              </span>
                            ))}
                          </div>
                        </button>
                      </div>

                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        {task.description?.trim() && (
                          <span title="Has description">
                            <AlignLeft className="h-3.5 w-3.5" />
                          </span>
                        )}
                        {task.subtasks.length > 0 && (
                          <span
                            className={cn(
                              "inline-flex items-center gap-1",
                              completedSubtasks === task.subtasks.length &&
                                "text-emerald-600 dark:text-emerald-400"
                            )}
                          >
                            <CheckSquare className="h-3.5 w-3.5" />
                            {completedSubtasks}/{task.subtasks.length}
                          </span>
                        )}
                        {task.estimate !== null && (
                          <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">
                            {task.estimate}pt
                          </span>
                        )}
                        {task.priority !== "NONE" && (
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium",
                              priority.badgeClass
                            )}
                          >
                            {priority.label}
                          </span>
                        )}
                        {dueObj && (
                          <span
                            className={cn(
                              "inline-flex items-center gap-1",
                              dueStatus === "overdue" && "font-medium text-destructive",
                              dueStatus === "today" &&
                                "font-medium text-amber-600 dark:text-amber-400"
                            )}
                            title={dueDelta ?? undefined}
                          >
                            <Calendar className="h-3.5 w-3.5" />
                            {format(dueObj, "MMM d")}
                          </span>
                        )}
                        {task.comments.length > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <MessageSquare className="h-3.5 w-3.5" />
                            {task.comments.length}
                          </span>
                        )}
                        {task.attachments.length > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <Paperclip className="h-3.5 w-3.5" />
                            {task.attachments.length}
                          </span>
                        )}
                        {task.assignee ? (
                          <Avatar className="h-6 w-6">
                            {task.assignee.image && (
                              <AvatarImage
                                src={task.assignee.image}
                                alt={task.assignee.name || task.assignee.email}
                              />
                            )}
                            <AvatarFallback className="text-[10px]">
                              {getInitials(task.assignee.name, task.assignee.email)}
                            </AvatarFallback>
                          </Avatar>
                        ) : (
                          <span className="w-6 text-center text-[11px]">—</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
