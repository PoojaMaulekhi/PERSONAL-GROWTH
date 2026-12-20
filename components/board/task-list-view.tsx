"use client";

import * as React from "react";
import { format, isPast, isToday } from "date-fns";
import { CheckSquare, MessageSquare } from "lucide-react";
import {
  BoardColumn,
  BoardTask,
  PRIORITY_META,
} from "@/lib/board-types";
import { cn, getInitials } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

interface TaskListViewProps {
  columns: BoardColumn[];
  projectKey: string;
  onSelectTask: (task: BoardTask) => void;
}

export function TaskListView({
  columns,
  projectKey,
  onSelectTask,
}: TaskListViewProps) {
  const rows = React.useMemo(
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

  if (rows.length === 0) {
    return (
      <div className="rounded-xl border bg-card p-10 text-center text-sm text-muted-foreground">
        No tasks match the current filters.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-muted/40 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Key</th>
              <th className="px-4 py-3">Task</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Priority</th>
              <th className="px-4 py-3">Progress</th>
              <th className="px-4 py-3">Assignee</th>
              <th className="px-4 py-3">Due Date</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map(({ task, columnName, isDone }) => {
              const priority = PRIORITY_META[task.priority];
              const subDone = task.subtasks.filter((s) => s.completed).length;
              const subTotal = task.subtasks.length;
              const overdue =
                task.dueDate &&
                !isDone &&
                isPast(new Date(task.dueDate)) &&
                !isToday(new Date(task.dueDate));

              return (
                <tr
                  key={task.id}
                  onClick={() => onSelectTask(task)}
                  className="cursor-pointer transition-colors hover:bg-accent/40"
                >
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-muted-foreground">
                    {projectKey}-{task.number}
                  </td>
                  <td className="px-4 py-3">
                    <div className="min-w-[200px] space-y-1">
                      <p
                        className={cn(
                          "font-medium leading-snug",
                          isDone && "line-through text-muted-foreground"
                        )}
                      >
                        {task.title}
                      </p>
                      {task.labels.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {task.labels.map((label) => (
                            <span
                              key={label.id}
                              className="inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px]"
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
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <Badge variant="secondary" className="text-[11px]">
                      {columnName}
                    </Badge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <Badge
                      variant="outline"
                      className={cn("text-[11px]", priority.badgeClass)}
                    >
                      {priority.label}
                    </Badge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                    <div className="flex items-center gap-3">
                      {subTotal > 0 && (
                        <span className="inline-flex items-center gap-1 font-mono">
                          <CheckSquare className="h-3.5 w-3.5" />
                          {subDone}/{subTotal}
                        </span>
                      )}
                      {task.comments.length > 0 && (
                        <span className="inline-flex items-center gap-1 font-mono">
                          <MessageSquare className="h-3.5 w-3.5" />
                          {task.comments.length}
                        </span>
                      )}
                      {subTotal === 0 && task.comments.length === 0 && (
                        <span>—</span>
                      )}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {task.assignee ? (
                      <div className="flex items-center gap-2">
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
                        <span className="text-xs">
                          {task.assignee.name || task.assignee.email}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">Unassigned</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs">
                    {task.dueDate ? (
                      <span
                        className={cn(
                          "font-medium",
                          overdue ? "text-destructive" : "text-muted-foreground"
                        )}
                      >
                        {format(new Date(task.dueDate), "MMM d, yyyy")}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
