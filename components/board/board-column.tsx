"use client";

import * as React from "react";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { BoardColumn as BoardColumnType, BoardTask } from "@/lib/board-types";
import { cn, getDueStatus } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TaskCard } from "@/components/board/task-card";

interface BoardColumnProps {
  column: BoardColumnType;
  columnIndex?: number;
  projectKey: string;
  canManageColumns: boolean;
  isDragDisabled: boolean;
  onAddTask: (columnId: string) => void;
  onSelectTask: (task: BoardTask) => void;
  onEditColumn: (column: BoardColumnType) => void;
  onDeleteColumn: (columnId: string) => void;
}

export function BoardColumn({
  column,
  columnIndex = 0,
  projectKey,
  canManageColumns,
  isDragDisabled,
  onAddTask,
  onSelectTask,
  onEditColumn,
  onDeleteColumn,
}: BoardColumnProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: column.id,
    data: { type: "column", column },
    disabled: isDragDisabled,
  });

  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
    animationDelay: `${Math.min(columnIndex * 70, 350)}ms`,
  };

  const categoryColor =
    column.category === "DONE"
      ? "bg-emerald-500"
      : column.category === "IN_PROGRESS"
        ? "bg-amber-500 animate-pulse-ring"
        : "bg-slate-400";

  const totalPoints = column.tasks.reduce((sum, t) => sum + (t.estimate ?? 0), 0);
  const overdueCount =
    column.category === "DONE"
      ? 0
      : column.tasks.filter((t) => getDueStatus(t.dueDate, false) === "overdue")
          .length;

  return (
    <section
      ref={setNodeRef}
      style={style}
      aria-label={column.name}
      className={cn(
        "animate-fade-up glass-surface flex h-full w-76 shrink-0 flex-col rounded-xl border p-3 transition-all duration-200 hover:border-primary/35 hover:shadow-md hover:shadow-primary/5",
        isDragging && "opacity-50 ring-2 ring-primary/30"
      )}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          {!isDragDisabled && (
            <button
              type="button"
              {...attributes}
              {...listeners}
              className="text-muted-foreground hover:text-foreground cursor-grab active:cursor-grabbing"
              aria-label={`Drag ${column.name} column`}
            >
              <GripVertical className="h-4 w-4" />
            </button>
          )}
          <span className={cn("h-2 w-2 shrink-0 rounded-full", categoryColor)} />
          <h2 className="truncate text-sm font-semibold">{column.name}</h2>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
            {column.tasks.length}
          </span>
          {totalPoints > 0 && (
            <span
              className="rounded bg-background/80 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground"
              title="Total story points in column"
            >
              {totalPoints}pt
            </span>
          )}
          {overdueCount > 0 && (
            <span
              className="rounded-full bg-destructive/15 px-1.5 py-0.5 text-[10px] font-medium text-destructive"
              title={`${overdueCount} overdue task(s)`}
            >
              {overdueCount}!
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => onAddTask(column.id)}
            aria-label={`Add task to ${column.name}`}
          >
            <Plus className="h-4 w-4" />
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                aria-label={`Column options for ${column.name}`}
              >
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onEditColumn(column)}>
                <Pencil className="h-4 w-4" />
                <span>Rename / Edit</span>
              </DropdownMenuItem>
              {canManageColumns && (
                <DropdownMenuItem
                  onClick={() => onDeleteColumn(column.id)}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Delete column</span>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <SortableContext
        items={column.tasks.map((t) => t.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="flex min-h-[120px] flex-1 flex-col gap-2.5 overflow-y-auto">
          {column.tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              projectKey={projectKey}
              isDoneColumn={column.category === "DONE"}
              onSelect={onSelectTask}
            />
          ))}
        </div>
      </SortableContext>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="mt-2.5 w-full justify-start text-xs text-muted-foreground hover:text-foreground"
        onClick={() => onAddTask(column.id)}
      >
        <Plus className="h-3.5 w-3.5" />
        Add task
      </Button>
    </section>
  );
}
