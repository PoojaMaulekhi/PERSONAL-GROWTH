"use client";

import { ArrowUpDown, Search, UserCheck, X } from "lucide-react";
import {
  BoardLabel,
  BoardSprint,
  BoardUser,
  DueFilterValue,
  PriorityValue,
  SortOptionValue,
} from "@/lib/board-types";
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
  sprintId: string;
  due: DueFilterValue;
  sortBy: SortOptionValue;
}

interface FilterBarProps {
  filters: BoardFilters;
  currentUserId: string;
  totalVisible: number;
  totalAll: number;
  onChange: (next: BoardFilters) => void;
  members: BoardUser[];
  labels: BoardLabel[];
  sprints: BoardSprint[];
}

export function FilterBar({
  filters,
  currentUserId,
  totalVisible,
  totalAll,
  onChange,
  members,
  labels,
  sprints,
}: FilterBarProps) {
  const isMyTasks = filters.assigneeId === currentUserId;
  const hasFilters =
    Boolean(filters.search) ||
    filters.assigneeId !== "ALL" ||
    filters.priority !== "ALL" ||
    filters.labelId !== "ALL" ||
    filters.sprintId !== "ALL" ||
    filters.due !== "ALL" ||
    filters.sortBy !== "MANUAL";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          value={filters.search}
          onChange={(e) => onChange({ ...filters, search: e.target.value })}
          placeholder="Search title, key, label..."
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
        <SelectTrigger className="w-[140px]" aria-label="Filter by assignee">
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
        <SelectTrigger className="w-[130px]" aria-label="Filter by priority">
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
        <SelectTrigger className="w-[130px]" aria-label="Filter by label">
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

      {sprints.length > 0 && (
        <Select
          value={filters.sprintId}
          onValueChange={(v) => onChange({ ...filters, sprintId: v })}
        >
          <SelectTrigger className="w-[140px]" aria-label="Filter by sprint">
            <SelectValue placeholder="Sprint" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All sprints</SelectItem>
            <SelectItem value="BACKLOG">Backlog</SelectItem>
            {sprints.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.name}
                {s.status === "ACTIVE" ? " ●" : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      <Select
        value={filters.due}
        onValueChange={(v) =>
          onChange({ ...filters, due: v as DueFilterValue })
        }
      >
        <SelectTrigger className="w-[130px]" aria-label="Filter by due date">
          <SelectValue placeholder="Due date" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">Any due date</SelectItem>
          <SelectItem value="OVERDUE">Overdue</SelectItem>
          <SelectItem value="TODAY">Due today</SelectItem>
          <SelectItem value="THIS_WEEK">Due this week</SelectItem>
          <SelectItem value="UNSCHEDULED">Unscheduled</SelectItem>
        </SelectContent>
      </Select>

      <Select
        value={filters.sortBy}
        onValueChange={(v) =>
          onChange({ ...filters, sortBy: v as SortOptionValue })
        }
      >
        <SelectTrigger className="w-[145px]" aria-label="Sort tasks">
          <ArrowUpDown className="mr-1 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <SelectValue placeholder="Sort" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="MANUAL">Manual order</SelectItem>
          <SelectItem value="PRIORITY">Priority</SelectItem>
          <SelectItem value="DUE_DATE">Due date</SelectItem>
          <SelectItem value="ESTIMATE">Estimate (high)</SelectItem>
          <SelectItem value="KEY">Task key</SelectItem>
          <SelectItem value="UPDATED">Recently updated</SelectItem>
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
              sprintId: "ALL",
              due: "ALL",
              sortBy: "MANUAL",
            })
          }
        >
          <X className="h-4 w-4" />
          Reset
        </Button>
      )}

      {totalVisible !== totalAll && (
        <span className="ml-auto text-xs text-muted-foreground">
          Showing {totalVisible} of {totalAll}
        </span>
      )}
    </div>
  );
}
