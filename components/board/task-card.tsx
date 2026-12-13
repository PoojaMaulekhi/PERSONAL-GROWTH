"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Calendar, CheckSquare, MessageSquare } from "lucide-react";
import { format, isPast, isToday } from "date-fns";
import { BoardTask, PRIORITY_META } from "@/lib/board-types";
import { cn, getInitials } from "@/lib/utils";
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
  const isOverdue =
    dueDateObj && !isDoneColumn && isPast(dueDateObj) && !isToday(dueDateObj);
  const completedSubtasks = task.subtasks.filter((s) => s.completed).length;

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
        "group rounded-lg border bg-card p-3 text-left shadow-xs transition-all hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-grab active:cursor-grabbing",
        isDragging && "opacity-40",
        isOverlay && "rotate-1 shadow-lg ring-2 ring-primary/40"
      )}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] text-muted-foreground">
          {projectKey}-{task.number}
        </span>
        {task.priority !== "NONE" && (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium",
              priority.badgeClass
            )}
          >
            <span className={cn("h-1.5 w-1.5 rounded-full", priority.dotClass)} />
            {priority.label}
          </span>
        )}
      </div>

      <p className="line-clamp-2 text-sm font-medium leading-snug">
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

      <div className="mt-3 flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <div className="flex items-center gap-2.5">
          {dueDateObj && (
            <span
              className={cn(
                "inline-flex items-center gap-1 text-[11px]",
                isOverdue && "font-medium text-destructive"
              )}
            >
              <Calendar className="h-3 w-3" />
              {format(dueDateObj, "MMM d")}
            </span>
          )}
          {task.subtasks.length > 0 && (
            <span className="inline-flex items-center gap-1 text-[11px]">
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
          {task.estimate !== null && (
            <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px]">
              {task.estimate}pt
            </span>
          )}
        </div>

        {task.assignee && (
          <Avatar className="h-5 w-5" title={task.assignee.name || task.assignee.email}>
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
