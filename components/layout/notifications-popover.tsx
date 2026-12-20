"use client";

import * as React from "react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { AlertTriangle, Bell, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export interface NotificationItem {
  id: string;
  kind: "overdue" | "assigned";
  title: string;
  taskKey: string;
  projectId: string;
  taskId: string;
  timestamp: string;
}

interface NotificationsPopoverProps {
  workspaceSlug: string;
  items: NotificationItem[];
}

export function NotificationsPopover({
  workspaceSlug,
  items,
}: NotificationsPopoverProps) {
  const [open, setOpen] = React.useState(false);

  const overdueItems = items.filter((i) => i.kind === "overdue");
  const assignedItems = items.filter((i) => i.kind === "assigned");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" />
          {items.length > 0 && (
            <span
              className={
                overdueItems.length > 0
                  ? "animate-pulse-ring-danger absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-semibold text-destructive-foreground"
                  : "absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-semibold text-primary-foreground"
              }
            >
              {items.length > 9 ? "9+" : items.length}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-3 py-2.5">
          <span className="text-sm font-semibold">Inbox</span>
          <span className="text-xs text-muted-foreground">
            {overdueItems.length > 0
              ? `${overdueItems.length} overdue · ${items.length} total`
              : `${items.length} open`}
          </span>
        </div>
        <div className="max-h-80 overflow-y-auto">
          {items.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-muted-foreground">
              You&apos;re all caught up!
            </p>
          ) : (
            <div className="divide-y">
              {overdueItems.length > 0 && (
                <div>
                  <p className="bg-destructive/5 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-destructive">
                    Overdue ({overdueItems.length})
                  </p>
                  <div className="divide-y">
                    {overdueItems.map((item) => (
                      <Link
                        key={item.id}
                        href={`/${workspaceSlug}/projects/${item.projectId}?task=${item.taskId}`}
                        onClick={() => setOpen(false)}
                        className="flex items-start gap-2.5 px-3 py-2.5 text-xs hover:bg-accent/50"
                      >
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">
                            <span className="mr-1 font-mono text-muted-foreground">
                              {item.taskKey}
                            </span>
                            {item.title}
                          </p>
                          <p className="text-[11px] text-destructive">
                            Due{" "}
                            {formatDistanceToNow(new Date(item.timestamp), {
                              addSuffix: true,
                            })}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {assignedItems.length > 0 && (
                <div>
                  <p className="bg-muted/40 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Assigned to you ({assignedItems.length})
                  </p>
                  <div className="divide-y">
                    {assignedItems.map((item) => (
                      <Link
                        key={item.id}
                        href={`/${workspaceSlug}/projects/${item.projectId}?task=${item.taskId}`}
                        onClick={() => setOpen(false)}
                        className="flex items-start gap-2.5 px-3 py-2.5 text-xs hover:bg-accent/50"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">
                            <span className="mr-1 font-mono text-muted-foreground">
                              {item.taskKey}
                            </span>
                            {item.title}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            Updated{" "}
                            {formatDistanceToNow(new Date(item.timestamp), {
                              addSuffix: true,
                            })}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
