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
import { AlertTriangle, ChevronLeft, ChevronRight } from "lucide-react";
import { BoardColumn, BoardTask, PRIORITY_META } from "@/lib/board-types";
import { cn, getDueStatus } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface CalendarViewProps {
  columns: BoardColumn[];
  projectKey: string;
  onSelectTask: (task: BoardTask) => void;
}

export function CalendarView({
  columns,
  projectKey,
  onSelectTask,
}: CalendarViewProps) {
  const [month, setMonth] = React.useState(() => new Date());

  const allTasks = React.useMemo(
    () =>
      columns.flatMap((col) =>
        col.tasks.map((task) => ({
          task,
          columnName: col.name,
          isDone: col.category === "DONE",
        }))
      ),
    [columns]
  );

  const scheduled = allTasks.filter((item) => Boolean(item.task.dueDate));
  const unscheduled = allTasks.filter((item) => !item.task.dueDate);
  const overdueScheduled = scheduled.filter(
    (item) => getDueStatus(item.task.dueDate, item.isDone) === "overdue"
  );

  const monthStart = startOfMonth(month);
  const gridStart = startOfWeek(monthStart);
  const gridEnd = endOfWeek(endOfMonth(month));
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd });

  const dueThisMonth = scheduled.filter(
    (item) =>
      item.task.dueDate && isSameMonth(new Date(item.task.dueDate), month)
  ).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-lg font-semibold">{format(month, "MMMM yyyy")}</h2>
          <Badge variant="secondary" className="text-xs">
            {dueThisMonth} due this month
          </Badge>
          {overdueScheduled.length > 0 && (
            <Badge variant="destructive" className="text-xs">
              <AlertTriangle className="mr-1 h-3 w-3" />
              {overdueScheduled.length} overdue
            </Badge>
          )}
          <span className="text-xs text-muted-foreground">
            {unscheduled.length} unscheduled
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setMonth(new Date())}
          >
            Today
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => setMonth((m) => subMonths(m, 1))}
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => setMonth((m) => addMonths(m, 1))}
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div key={month.toISOString()} className="animate-fade-in overflow-x-auto rounded-xl border bg-card shadow-xs">
        <div className="min-w-[700px]">
          <div className="grid grid-cols-7 border-b bg-muted/40 text-center text-xs font-medium text-muted-foreground">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div key={d} className="py-2">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y">
            {days.map((day) => {
              const dayTasks = scheduled.filter(
                (item) =>
                  item.task.dueDate && isSameDay(new Date(item.task.dueDate), day)
              );
              const inMonth = isSameMonth(day, month);
              const today = isToday(day);

              return (
                <div
                  key={day.toISOString()}
                  className={cn(
                    "min-h-[112px] p-1.5 transition-colors",
                    !inMonth && "bg-muted/20 text-muted-foreground"
                  )}
                >
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-[10px] text-muted-foreground">
                      {dayTasks.length > 0 ? `${dayTasks.length}` : ""}
                    </span>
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
                    {dayTasks.map(({ task, isDone, columnName }) => {
                      const meta = PRIORITY_META[task.priority];
                      const status = getDueStatus(task.dueDate, isDone);
                      return (
                        <button
                          key={task.id}
                          type="button"
                          onClick={() => onSelectTask(task)}
                          title={`${projectKey}-${task.number}: ${task.title} (${columnName})`}
                          className={cn(
                            "flex w-full items-center gap-1.5 rounded border bg-background px-1.5 py-1 text-left text-[11px] transition-all duration-150 hover:-translate-y-px hover:border-primary/50 hover:shadow-xs cursor-pointer",
                            status === "overdue" &&
                              "border-destructive/50 bg-destructive/5 text-destructive",
                            isDone && "opacity-60 line-through"
                          )}
                        >
                          <span
                            className={cn(
                              "h-1.5 w-1.5 shrink-0 rounded-full",
                              status === "overdue" ? "bg-destructive" : meta.dotClass
                            )}
                          />
                          <span className="truncate font-medium">
                            {projectKey}-{task.number} {task.title}
                          </span>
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

      {unscheduled.length > 0 && (
        <div className="rounded-lg border bg-card p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Unscheduled Tasks ({unscheduled.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {unscheduled.map(({ task }) => {
              const meta = PRIORITY_META[task.priority];
              return (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onSelectTask(task)}
                  className="inline-flex items-center gap-1.5 rounded-md border bg-background px-2.5 py-1 text-xs hover:border-primary/50 cursor-pointer"
                >
                  <span
                    className={cn("h-1.5 w-1.5 rounded-full", meta.dotClass)}
                  />
                  <span className="font-mono text-muted-foreground">
                    {projectKey}-{task.number}
                  </span>
                  <span className="max-w-[200px] truncate font-medium">
                    {task.title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
