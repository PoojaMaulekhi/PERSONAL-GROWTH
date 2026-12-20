"use client";

import * as React from "react";
import Link from "next/link";
import { format, formatDistanceToNow } from "date-fns";
import {
  Code2,
  Download,
  ExternalLink,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { downloadTextFile, escapeCsvCell, getInitials } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PagePreviewButton } from "@/components/admin/page-preview-dialog";

export interface AuditRow {
  id: string;
  type: string;
  metadata: Record<string, unknown> | null;
  projectId: string | null;
  taskId: string | null;
  createdAt: string;
  actor: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
  };
}

interface AuditExplorerProps {
  workspaceSlug: string;
  items: AuditRow[];
}

function summarize(type: string, metadata: Record<string, unknown> | null): string {
  const key = typeof metadata?.key === "string" ? metadata.key : "";
  switch (type) {
    case "WORKSPACE_CREATED":
      return `Created workspace ${String(metadata?.workspaceName ?? "")}`;
    case "MEMBER_INVITED":
      return `Invited ${String(metadata?.email ?? "")} as ${String(metadata?.role ?? "MEMBER")}`;
    case "MEMBER_JOINED":
      return `Joined workspace as ${String(metadata?.role ?? "MEMBER")}`;
    case "PROJECT_CREATED":
      return `Created project ${String(metadata?.projectName ?? "")} (${String(metadata?.projectKey ?? "")})`;
    case "TASK_CREATED":
      return `Created ${key} "${String(metadata?.title ?? "")}"`;
    case "TASK_UPDATED":
      return `Updated ${key}`;
    case "TASK_MOVED":
      return `Moved ${key} from ${String(metadata?.fromColumn ?? "")} → ${String(metadata?.toColumn ?? "")}`;
    case "COMMENT_ADDED":
      return `Commented on ${key}`;
    case "SPRINT_CREATED":
      return `Created sprint "${String(metadata?.sprintName ?? "")}"`;
    case "SPRINT_STARTED":
      return `Started sprint "${String(metadata?.sprintName ?? "")}"`;
    case "SPRINT_COMPLETED":
      return `Completed sprint "${String(metadata?.sprintName ?? "")}"`;
    case "DEPENDENCY_ADDED":
      return `Linked blocker ${String(metadata?.blockerKey ?? "")} → ${key}`;
    case "ATTACHMENT_ADDED":
      return `Attached "${String(metadata?.attachmentName ?? "link")}" to ${key}`;
    default:
      return type.replace(/_/g, " ").toLowerCase();
  }
}

export function AuditExplorer({ workspaceSlug, items }: AuditExplorerProps) {
  const [search, setSearch] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState("ALL");
  const [actorFilter, setActorFilter] = React.useState("ALL");
  const [expandedId, setExpandedId] = React.useState<string | null>(null);

  const types = React.useMemo(
    () => Array.from(new Set(items.map((i) => i.type))).sort(),
    [items]
  );

  const actors = React.useMemo(() => {
    const map = new Map<string, { id: string; label: string }>();
    for (const i of items) {
      map.set(i.actor.id, {
        id: i.actor.id,
        label: i.actor.name || i.actor.email,
      });
    }
    return Array.from(map.values());
  }, [items]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (typeFilter !== "ALL" && item.type !== typeFilter) return false;
      if (actorFilter !== "ALL" && item.actor.id !== actorFilter) return false;
      if (q) {
        const hay = `${item.type} ${item.actor.name ?? ""} ${item.actor.email} ${summarize(
          item.type,
          item.metadata
        )} ${JSON.stringify(item.metadata ?? {})}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, search, typeFilter, actorFilter]);

  function exportCsv() {
    const rows = [["Timestamp", "Type", "Actor", "Email", "Summary", "Metadata"]];
    for (const item of filtered) {
      rows.push([
        item.createdAt,
        item.type,
        item.actor.name || "",
        item.actor.email,
        summarize(item.type, item.metadata),
        JSON.stringify(item.metadata ?? {}),
      ]);
    }
    const csv = rows.map((r) => r.map(escapeCsvCell).join(",")).join("\n");
    downloadTextFile(
      `${workspaceSlug}-audit-log.csv`,
      csv,
      "text/csv;charset=utf-8;"
    );
    toast.success(`Exported ${filtered.length} audit entries`);
  }

  return (
    <Card className="animate-fade-up">
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">
            Audit Log ({filtered.length} of {items.length})
          </CardTitle>
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search event, actor, task key, or JSON..."
              className="pl-8"
            />
          </div>

          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Event type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All events</SelectItem>
              {types.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={actorFilter} onValueChange={setActorFilter}>
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="Actor" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All actors</SelectItem>
              {actors.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardHeader>

      <CardContent>
        {filtered.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            No audit events match your filters.
          </p>
        ) : (
          <div className="divide-y rounded-lg border">
            {filtered.map((item) => {
              const targetHref =
                item.projectId && item.taskId
                  ? `/${workspaceSlug}/projects/${item.projectId}?task=${item.taskId}`
                  : item.projectId
                    ? `/${workspaceSlug}/projects/${item.projectId}`
                    : null;
              const isExpanded = expandedId === item.id;

              return (
                <div
                  key={item.id}
                  className="p-3 text-sm transition-colors hover:bg-accent/30"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <Avatar className="mt-0.5 h-7 w-7">
                        {item.actor.image && (
                          <AvatarImage
                            src={item.actor.image}
                            alt={item.actor.name || item.actor.email}
                          />
                        )}
                        <AvatarFallback className="text-[10px]">
                          {getInitials(item.actor.name, item.actor.email)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">
                            {item.actor.name || item.actor.email}
                          </span>
                          <Badge
                            variant="secondary"
                            className="font-mono text-[10px]"
                          >
                            {item.type}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {summarize(item.type, item.metadata)}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                      <span title={format(new Date(item.createdAt), "PPpp")}>
                        {formatDistanceToNow(new Date(item.createdAt), {
                          addSuffix: true,
                        })}
                      </span>
                      {targetHref && (
                        <>
                          <PagePreviewButton
                            title={summarize(item.type, item.metadata)}
                            path={targetHref}
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                          />
                          <Button asChild variant="ghost" size="icon" className="h-7 w-7">
                            <Link href={targetHref} title="Open linked page">
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Link>
                          </Button>
                        </>
                      )}
                      {item.metadata && (
                        <Button
                          type="button"
                          variant={isExpanded ? "secondary" : "ghost"}
                          size="icon"
                          className="h-7 w-7"
                          onClick={() =>
                            setExpandedId(isExpanded ? null : item.id)
                          }
                          aria-label="Toggle raw JSON"
                        >
                          <Code2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>

                  {isExpanded && item.metadata && (
                    <pre className="animate-fade-down mt-2 overflow-x-auto rounded-md bg-muted p-2.5 font-mono text-[11px]">
                      {JSON.stringify(item.metadata, null, 2)}
                    </pre>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
