"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import {
  CheckCircle2,
  Loader2,
  Play,
  Plus,
  Repeat,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  completeSprintAction,
  createSprintAction,
  deleteSprintAction,
  startSprintAction,
} from "@/actions/sprint";
import { BoardColumn, BoardSprint } from "@/lib/board-types";
import { cn, parseDateInputToIso } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

interface SprintManagerDialogProps {
  projectId: string;
  sprints: BoardSprint[];
  columns: BoardColumn[];
  canManage: boolean;
}

export function SprintManagerDialog({
  projectId,
  sprints,
  columns,
  canManage,
}: SprintManagerDialogProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [goal, setGoal] = React.useState("");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [creating, setCreating] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [rolloverTarget, setRolloverTarget] = React.useState<string>("BACKLOG");

  function getSprintMetrics(sprintId: string) {
    let total = 0;
    let done = 0;
    let points = 0;
    let donePoints = 0;
    for (const col of columns) {
      const isDone = col.category === "DONE";
      for (const t of col.tasks) {
        if (t.sprintId === sprintId) {
          total++;
          points += t.estimate ?? 0;
          if (isDone) {
            done++;
            donePoints += t.estimate ?? 0;
          }
        }
      }
    }
    return {
      total,
      done,
      points,
      donePoints,
      pct: total > 0 ? Math.round((done / total) * 100) : 0,
    };
  }

  async function handleCreateSprint(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await createSprintAction({
        projectId,
        name,
        goal: goal || undefined,
        startDate: parseDateInputToIso(startDate),
        endDate: parseDateInputToIso(endDate),
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Sprint created");
      setName("");
      setGoal("");
      setStartDate("");
      setEndDate("");
      router.refresh();
    } finally {
      setCreating(false);
    }
  }

  async function handleStart(sprintId: string) {
    setBusyId(sprintId);
    try {
      const res = await startSprintAction(sprintId);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Sprint started");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleComplete(sprintId: string) {
    setBusyId(sprintId);
    try {
      const targetId =
        rolloverTarget === "BACKLOG" || rolloverTarget === sprintId
          ? null
          : rolloverTarget;
      const res = await completeSprintAction({
        sprintId,
        moveUnfinishedToSprintId: targetId,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        res.data.movedCount > 0
          ? `Sprint completed (${res.data.movedCount} unfinished moved)`
          : "Sprint completed"
      );
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(sprintId: string) {
    if (!confirm("Delete this sprint? Its tasks will move back to Backlog.")) {
      return;
    }
    setBusyId(sprintId);
    try {
      const res = await deleteSprintAction(sprintId);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Sprint deleted");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  const plannedSprints = sprints.filter((s) => s.status === "PLANNED");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Repeat className="h-4 w-4" />
          Sprints ({sprints.length})
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Project Sprints / Cycles</DialogTitle>
          <DialogDescription>
            Plan time-boxed cycles, track velocity, and roll unfinished tasks forward.
          </DialogDescription>
        </DialogHeader>

        {canManage && (
          <form
            onSubmit={handleCreateSprint}
            className="space-y-3 rounded-lg border bg-muted/30 p-3.5"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              New Sprint
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="sprint-name">Name</Label>
                <Input
                  id="sprint-name"
                  placeholder="Sprint 2 — Polish"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  minLength={2}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label htmlFor="sprint-start">Start</Label>
                  <Input
                    id="sprint-start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="sprint-end">End</Label>
                  <Input
                    id="sprint-end"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                </div>
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="sprint-goal">Goal (optional)</Label>
              <Textarea
                id="sprint-goal"
                rows={2}
                placeholder="Ship token invites and finish board accessibility..."
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={creating}>
                {creating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                Create sprint
              </Button>
            </div>
          </form>
        )}

        <div className="space-y-3">
          {sprints.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No sprints yet. Create your first cycle above to start planning.
            </p>
          ) : (
            sprints.map((sprint) => {
              const metrics = getSprintMetrics(sprint.id);
              const isBusy = busyId === sprint.id;
              return (
                <div
                  key={sprint.id}
                  className={cn(
                    "space-y-2.5 rounded-lg border p-3.5",
                    sprint.status === "ACTIVE" && "border-primary/50 bg-primary/5"
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{sprint.name}</span>
                        <Badge
                          variant={
                            sprint.status === "ACTIVE"
                              ? "default"
                              : sprint.status === "COMPLETED"
                                ? "secondary"
                                : "outline"
                          }
                          className="text-[10px]"
                        >
                          {sprint.status}
                        </Badge>
                      </div>
                      {(sprint.startDate || sprint.endDate) && (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {sprint.startDate
                            ? format(new Date(sprint.startDate), "MMM d")
                            : "TBD"}{" "}
                          →{" "}
                          {sprint.endDate
                            ? format(new Date(sprint.endDate), "MMM d, yyyy")
                            : "TBD"}
                        </p>
                      )}
                      {sprint.goal && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {sprint.goal}
                        </p>
                      )}
                    </div>

                    {canManage && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {sprint.status === "PLANNED" && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isBusy}
                            onClick={() => handleStart(sprint.id)}
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Play className="h-3.5 w-3.5" />
                            )}
                            Start
                          </Button>
                        )}
                        {sprint.status === "ACTIVE" && (
                          <>
                            <Select
                              value={rolloverTarget}
                              onValueChange={setRolloverTarget}
                            >
                              <SelectTrigger className="h-8 w-40 text-xs">
                                <SelectValue placeholder="Rollover target" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="BACKLOG">
                                  Move open → Backlog
                                </SelectItem>
                                {plannedSprints.map((p) => (
                                  <SelectItem key={p.id} value={p.id}>
                                    Move open → {p.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Button
                              type="button"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => handleComplete(sprint.id)}
                            >
                              {isBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              )}
                              Complete
                            </Button>
                          </>
                        )}
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          disabled={isBusy}
                          onClick={() => handleDelete(sprint.id)}
                          aria-label={`Delete ${sprint.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>
                        {metrics.done}/{metrics.total} tasks · {metrics.donePoints}/
                        {metrics.points} pts
                      </span>
                      <span className="font-medium text-foreground">
                        {metrics.pct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${metrics.pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
