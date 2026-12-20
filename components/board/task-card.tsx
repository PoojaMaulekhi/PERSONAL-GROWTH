"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  AlignLeft,
  Ban,
  Calendar,
  CheckSquare,
  MessageSquare,
  Paperclip,
} from "lucide-react";
import { format } from "date-fns";
import { BoardTask, PRIORITY_META } from "@/lib/board-types";
import { cn, getDaysDeltaLabel, getDueStatus, getInitials } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface TaskCardProps {
  task: BoardTask;
  projectKey: string;
  isDoneColumn: boolean;
  isOverlay?: boolean;
  onSelect?: (task: BoardTask) => void;
}

export function TaskCard({
  task,
  projectKey,
  isDoneColumn,
  isOverlay = false,
  onSelect,
}: TaskCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    data: { type: "task", task },
    disabled: isOverlay,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const priority = PRIORITY_META[task.priority];
  const dueDateObj = task.dueDate ? new Date(task.dueDate) : null;
  const dueStatus = getDueStatus(task.dueDate, isDoneColumn);
  const dueDelta = getDaysDeltaLabel(task.dueDate);
  const completedSubtasks = task.subtasks.filter((s) => s.completed).length;
  const subtaskPct =
    task.subtasks.length > 0
      ? Math.round((completedSubtasks / task.subtasks.length) * 100)
      : 0;
  const hasDescription = Boolean(task.description?.trim());
  const openBlockers = task.blockedBy.filter(
    (d) => d.task.columnCategory !== "DONE"
  );

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => onSelect?.(task)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          onSelect?.(task);
        }
      }}
      className={cn(
        "group rounded-lg border bg-card p-3 text-left shadow-xs transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md hover:shadow-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-grab active:cursor-grabbing",
        dueStatus === "overdue" && "border-destructive/40",
        isDragging && "opacity-40 scale-[0.98]",
        isOverlay && "rotate-2 scale-[1.03] shadow-2xl ring-2 ring-primary/50"
      )}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-[11px] text-muted-foreground">
            {projectKey}-{task.number}
          </span>
          {openBlockers.length > 0 && !isDoneColumn && (
            <span
              className="inline-flex items-center gap-0.5 rounded bg-destructive/15 px-1.5 py-0.5 text-[9px] font-semibold text-destructive"
              title={`Blocked by ${openBlockers.map((b) => `${b.task.projectKey}-${b.task.number}`).join(", ")}`}
            >
              <Ban className="h-2.5 w-2.5" />
              Blocked
            </span>
          )}
        </div>
        {task.priority !== "NONE" && (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium",
              priority.badgeClass
            )}
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                priority.dotClass,
                task.priority === "URGENT" && !isDoneColumn && "animate-pulse"
              )}
            />
            {priority.label}
          </span>
        )}
      </div>

      <p
        className={cn(
          "line-clamp-2 text-sm font-medium leading-snug",
          isDoneColumn && "text-muted-foreground"
        )}
      >
        {task.title}
      </p>

      {task.labels.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {task.labels.map((label) => (
            <span
              key={label.id}
              className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium"
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: label.color }}
              />
              {label.name}
            </span>
          ))}
        </div>
      )}

      {task.subtasks.length > 0 && (
        <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={cn(
              "animate-bar-grow h-full rounded-full transition-all",
              subtaskPct === 100 ? "bg-emerald-500" : "bg-primary"
            )}
            style={{ width: `${subtaskPct}%` }}
          />
        </div>
      )}

      <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center gap-2">
          {dueDateObj && (
            <span
              className={cn(
                "inline-flex items-center gap-1 text-[11px]",
                dueStatus === "overdue" && "font-medium text-destructive",
                dueStatus === "today" &&
                  "font-medium text-amber-600 dark:text-amber-400"
              )}
              title={dueDelta ?? undefined}
            >
              <Calendar className="h-3 w-3" />
              {format(dueDateObj, "MMM d")}
            </span>
          )}
          {hasDescription && (
            <span title="Has description">
              <AlignLeft className="h-3 w-3" />
            </span>
          )}
          {task.subtasks.length > 0 && (
            <span
              className={cn(
                "inline-flex items-center gap-1 text-[11px]",
                completedSubtasks === task.subtasks.length &&
                  "text-emerald-600 dark:text-emerald-400"
              )}
            >
              <CheckSquare className="h-3 w-3" />
              {completedSubtasks}/{task.subtasks.length}
            </span>
          )}
          {task.comments.length > 0 && (
            <span className="inline-flex items-center gap-1 text-[11px]">
              <MessageSquare className="h-3 w-3" />
              {task.comments.length}
            </span>
          )}
          {task.attachments.length > 0 && (
            <span className="inline-flex items-center gap-1 text-[11px]">
              <Paperclip className="h-3 w-3" />
              {task.attachments.length}
            </span>
          )}
          {task.estimate !== null && (
            <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px]">
              {task.estimate}pt
            </span>
          )}
        </div>

        {task.assignee && (
          <Avatar
            className="h-5 w-5 shrink-0"
            title={task.assignee.name || task.assignee.email}
          >
            {task.assignee.image && (
              <AvatarImage
                src={task.assignee.image}
                alt={task.assignee.name || task.assignee.email}
              />
            )}
            <AvatarFallback className="text-[9px]">
              {getInitials(task.assignee.name, task.assignee.email)}
            </AvatarFallback>
          </Avatar>
        )}
      </div>
    </div>
  );
}
