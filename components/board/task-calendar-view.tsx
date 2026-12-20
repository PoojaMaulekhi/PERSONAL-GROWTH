"use client";

import * as React from "react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { BoardColumn, BoardTask, PRIORITY_META } from "@/lib/board-types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface TaskCalendarViewProps {
  columns: BoardColumn[];
  projectKey: string;
  onSelectTask: (task: BoardTask) => void;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function TaskCalendarView({
  columns,
  projectKey,
  onSelectTask,
}: TaskCalendarViewProps) {
  const [currentMonth, setCurrentMonth] = React.useState<Date>(() => new Date());

  const tasksWithDates = React.useMemo(
    () =>
      columns.flatMap((col) =>
        col.tasks
          .filter((t) => Boolean(t.dueDate))
          .map((task) => ({
            task,
            date: new Date(task.dueDate!),
            isDone: col.category === "DONE",
          }))
      ),
    [columns]
  );

  const undatedCount = React.useMemo(
    () => columns.flatMap((c) => c.tasks).filter((t) => !t.dueDate).length,
    [columns]
  );

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(monthStart);
  const gridStart = startOfWeek(monthStart);
  const gridEnd = endOfWeek(monthEnd);
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card px-4 py-3">
        <div className="flex items-center gap-3">
          <h2 className="text-base font-semibold">
            {format(currentMonth, "MMMM yyyy")}
          </h2>
          {undatedCount > 0 && (
            <span className="text-xs text-muted-foreground">
              {undatedCount} task{undatedCount === 1 ? "" : "s"} without due date
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentMonth(new Date())}
          >
            Today
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => setCurrentMonth((m) => subMonths(m, 1))}
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => setCurrentMonth((m) => addMonths(m, 1))}
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="grid grid-cols-7 border-b bg-muted/40">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="px-2 py-2 text-center text-xs font-medium uppercase tracking-wider text-muted-foreground"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-y">
          {days.map((day) => {
            const inMonth = isSameMonth(day, monthStart);
            const today = isToday(day);
            const dayTasks = tasksWithDates.filter((item) =>
              isSameDay(item.date, day)
            );

            return (
              <div
                key={day.toISOString()}
                className={cn(
                  "min-h-[110px] p-2 transition-colors",
                  !inMonth && "bg-muted/20 text-muted-foreground"
                )}
              >
                <div className="mb-1.5 flex items-center justify-between">
                  <span
                    className={cn(
                      "flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium",
                      today && "bg-primary text-primary-foreground"
                    )}
                  >
                    {format(day, "d")}
                  </span>
                </div>

                <div className="space-y-1">
                  {dayTasks.map(({ task, isDone }) => {
                    const meta = PRIORITY_META[task.priority];
                    return (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => onSelectTask(task)}
                        className={cn(
                          "flex w-full items-center gap-1.5 rounded border px-1.5 py-1 text-left text-[11px] transition-colors hover:bg-accent",
                          meta.badgeClass,
                          isDone && "opacity-60 line-through"
                        )}
                      >
                        <span
                          className={cn("h-1.5 w-1.5 shrink-0 rounded-full", meta.dotClass)}
                        />
                        <span className="shrink-0 font-mono text-[10px]">
                          {projectKey}-{task.number}
                        </span>
                        <span className="truncate font-medium">{task.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
