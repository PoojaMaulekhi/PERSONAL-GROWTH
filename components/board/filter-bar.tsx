"use client";

import { Search, UserCheck, X } from "lucide-react";
import { BoardLabel, BoardUser, PriorityValue } from "@/lib/board-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface BoardFilters {
  search: string;
  assigneeId: string;
  priority: PriorityValue | "ALL";
  labelId: string;
}

interface FilterBarProps {
  filters: BoardFilters;
  currentUserId: string;
  onChange: (next: BoardFilters) => void;
  members: BoardUser[];
  labels: BoardLabel[];
}

export function FilterBar({
  filters,
  currentUserId,
  onChange,
  members,
  labels,
}: FilterBarProps) {
  const isMyTasks = filters.assigneeId === currentUserId;
  const hasFilters =
    Boolean(filters.search) ||
    filters.assigneeId !== "ALL" ||
    filters.priority !== "ALL" ||
    filters.labelId !== "ALL";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          value={filters.search}
          onChange={(e) => onChange({ ...filters, search: e.target.value })}
          placeholder="Search tasks..."
          className="pl-8"
          aria-label="Search tasks"
        />
      </div>

      <Button
        type="button"
        size="sm"
        variant={isMyTasks ? "default" : "outline"}
        onClick={() =>
          onChange({
            ...filters,
            assigneeId: isMyTasks ? "ALL" : currentUserId,
          })
        }
      >
        <UserCheck className="h-3.5 w-3.5" />
        My tasks
      </Button>

      <Select
        value={filters.assigneeId}
        onValueChange={(v) => onChange({ ...filters, assigneeId: v })}
      >
        <SelectTrigger className="w-[150px]" aria-label="Filter by assignee">
          <SelectValue placeholder="Assignee" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">All assignees</SelectItem>
          <SelectItem value="UNASSIGNED">Unassigned</SelectItem>
          {members.map((m) => (
            <SelectItem key={m.id} value={m.id}>
              {m.name || m.email}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={filters.priority}
        onValueChange={(v) =>
          onChange({ ...filters, priority: v as PriorityValue | "ALL" })
        }
      >
        <SelectTrigger className="w-[135px]" aria-label="Filter by priority">
          <SelectValue placeholder="Priority" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">All priorities</SelectItem>
          <SelectItem value="URGENT">Urgent</SelectItem>
          <SelectItem value="HIGH">High</SelectItem>
          <SelectItem value="MEDIUM">Medium</SelectItem>
          <SelectItem value="LOW">Low</SelectItem>
          <SelectItem value="NONE">None</SelectItem>
        </SelectContent>
      </Select>

      <Select
        value={filters.labelId}
        onValueChange={(v) => onChange({ ...filters, labelId: v })}
      >
        <SelectTrigger className="w-[135px]" aria-label="Filter by label">
          <SelectValue placeholder="Label" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">All labels</SelectItem>
          {labels.map((l) => (
            <SelectItem key={l.id} value={l.id}>
              {l.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {hasFilters && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() =>
            onChange({
              search: "",
              assigneeId: "ALL",
              priority: "ALL",
              labelId: "ALL",
            })
          }
        >
          <X className="h-4 w-4" />
          Clear
        </Button>
      )}
    </div>
  );
}
