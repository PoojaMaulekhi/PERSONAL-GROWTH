"use client";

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
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" />
          {items.length > 0 && (
            <span className="absolute right-1.5 top-1.5 flex h-2 w-2 rounded-full bg-destructive" />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-3 py-2.5">
          <span className="text-sm font-semibold">Inbox</span>
          <span className="text-xs text-muted-foreground">
            {items.length} attention
          </span>
        </div>
        <div className="max-h-72 divide-y overflow-y-auto">
          {items.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-muted-foreground">
              You&apos;re all caught up!
            </p>
          ) : (
            items.map((item) => (
              <Link
                key={item.id}
                href={`/${workspaceSlug}/projects/${item.projectId}?task=${item.taskId}`}
                className="flex items-start gap-2.5 px-3 py-2.5 text-xs hover:bg-accent/50"
              >
                {item.kind === "overdue" ? (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">
                    <span className="mr-1 font-mono text-muted-foreground">
                      {item.taskKey}
                    </span>
                    {item.title}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {item.kind === "overdue" ? "Overdue" : "Assigned to you"} ·{" "}
                    {formatDistanceToNow(new Date(item.timestamp), {
                      addSuffix: true,
                    })}
                  </p>
                </div>
              </Link>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
