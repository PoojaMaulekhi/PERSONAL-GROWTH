"use client";

import * as React from "react";
import { format, formatDistanceToNow } from "date-fns";
import {
  Check,
  CheckSquare,
  Copy,
  Link2,
  Loader2,
  Plus,
  Send,
  Square,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { createCommentAction, deleteCommentAction } from "@/actions/comment";
import {
  createSubtaskAction,
  deleteSubtaskAction,
  toggleSubtaskAction,
} from "@/actions/subtask";
import {
  deleteTaskAction,
  duplicateTaskAction,
  updateTaskAction,
} from "@/actions/task";
import {
  BoardColumn,
  BoardLabel,
  BoardTask,
  BoardUser,
  PriorityValue,
} from "@/lib/board-types";
import { cn, getInitials } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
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
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { MarkdownRenderer } from "@/components/task/markdown-renderer";

interface TaskDetailSheetProps {
  task: BoardTask | null;
  projectKey: string;
  columns: BoardColumn[];
  members: BoardUser[];
  labels: BoardLabel[];
  currentUserId: string;
  canDeleteAny: boolean;
  onClose: () => void;
  onOpenTask: (taskId: string) => void;
  onTaskUpdated: (updated: BoardTask) => void;
  onTaskDeleted: (taskId: string) => void;
}

const ESTIMATE_POINTS = [0, 1, 2, 3, 5, 8, 13];

function formatTaskActivity(
  type: string,
  metadata: Record<string, unknown> | null
) {
  switch (type) {
    case "TASK_CREATED":
      return "created this task";
    case "TASK_UPDATED":
      return "updated task details";
    case "TASK_MOVED":
      return `moved from ${String(metadata?.fromColumn ?? "")} to ${String(metadata?.toColumn ?? "")}`;
    case "COMMENT_ADDED":
      return "added a comment";
    default:
      return "updated this task";
  }
}

export function TaskDetailSheet({
  task,
  projectKey,
  columns,
  members,
  labels,
  currentUserId,
  canDeleteAny,
  onClose,
  onOpenTask,
  onTaskUpdated,
  onTaskDeleted,
}: TaskDetailSheetProps) {
  const [title, setTitle] = React.useState(task?.title ?? "");
  const [description, setDescription] = React.useState(task?.description ?? "");
  const [previewDesc, setPreviewDesc] = React.useState(
    Boolean(task?.description)
  );
  const [subtaskTitle, setSubtaskTitle] = React.useState("");
  const [addingSubtask, setAddingSubtask] = React.useState(false);
  const [commentText, setCommentText] = React.useState("");
  const [activeTab, setActiveTab] = React.useState<"comments" | "activity">(
    "comments"
  );
  const [copiedLink, setCopiedLink] = React.useState(false);
  const [duplicating, setDuplicating] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [commenting, setCommenting] = React.useState(false);

  if (!task) return null;

  const activeTask = task;
  const completedSubtasks = activeTask.subtasks.filter((s) => s.completed).length;
  const subtaskPct =
    activeTask.subtasks.length > 0
      ? Math.round((completedSubtasks / activeTask.subtasks.length) * 100)
      : 0;

  async function savePatch(patch: {
    title?: string;
    description?: string | null;
    priority?: PriorityValue;
    estimate?: number | null;
    assigneeId?: string | null;
    columnId?: string;
    dueDate?: string | null;
    labelIds?: string[];
  }) {
    setSaving(true);
    try {
      const res = await updateTaskAction({ taskId: activeTask.id, ...patch });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      const nextAssignee =
        patch.assigneeId === undefined
          ? activeTask.assignee
          : patch.assigneeId
            ? members.find((m) => m.id === patch.assigneeId) ?? null
            : null;

      const nextLabels =
        patch.labelIds === undefined
          ? activeTask.labels
          : labels.filter((l) => patch.labelIds!.includes(l.id));

      onTaskUpdated({
        ...activeTask,
        title: patch.title ?? activeTask.title,
        description:
          patch.description === undefined ? activeTask.description : patch.description,
        priority: patch.priority ?? activeTask.priority,
        estimate:
          patch.estimate === undefined ? activeTask.estimate : patch.estimate,
        assigneeId:
          patch.assigneeId === undefined ? activeTask.assigneeId : patch.assigneeId,
        assignee: nextAssignee,
        columnId: patch.columnId ?? activeTask.columnId,
        dueDate: patch.dueDate === undefined ? activeTask.dueDate : patch.dueDate,
        labels: nextLabels,
      });
      toast.success("Task updated");
    } finally {
      setSaving(false);
    }
  }

  function toggleLabel(labelId: string) {
    const exists = activeTask.labels.some((l) => l.id === labelId);
    const nextIds = exists
      ? activeTask.labels.filter((l) => l.id !== labelId).map((l) => l.id)
      : [...activeTask.labels.map((l) => l.id), labelId];
    savePatch({ labelIds: nextIds });
  }

  async function handleAddSubtask(e: React.FormEvent) {
    e.preventDefault();
    if (!subtaskTitle.trim()) return;
    setAddingSubtask(true);
    try {
      const res = await createSubtaskAction({
        taskId: activeTask.id,
        title: subtaskTitle,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setSubtaskTitle("");
      onTaskUpdated({
        ...activeTask,
        subtasks: [...activeTask.subtasks, res.data],
      });
    } finally {
      setAddingSubtask(false);
    }
  }

  async function handleToggleSubtask(subtaskId: string, nextCompleted: boolean) {
    const prevSubtasks = activeTask.subtasks;
    onTaskUpdated({
      ...activeTask,
      subtasks: activeTask.subtasks.map((s) =>
        s.id === subtaskId ? { ...s, completed: nextCompleted } : s
      ),
    });

    const res = await toggleSubtaskAction({
      subtaskId,
      completed: nextCompleted,
    });
    if (!res.ok) {
      onTaskUpdated({ ...activeTask, subtasks: prevSubtasks });
      toast.error(res.error);
    }
  }

  async function handleDeleteSubtask(subtaskId: string) {
    const res = await deleteSubtaskAction(subtaskId);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    onTaskUpdated({
      ...activeTask,
      subtasks: activeTask.subtasks.filter((s) => s.id !== subtaskId),
    });
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    if (!commentText.trim()) return;
    setCommenting(true);
    try {
      const res = await createCommentAction({
        taskId: activeTask.id,
        content: commentText,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setCommentText("");
      onTaskUpdated({
        ...activeTask,
        comments: [...activeTask.comments, res.data],
      });
    } finally {
      setCommenting(false);
    }
  }

  async function handleDeleteComment(commentId: string) {
    const res = await deleteCommentAction(commentId);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    onTaskUpdated({
      ...activeTask,
      comments: activeTask.comments.filter((c) => c.id !== commentId),
    });
  }

  async function handleDeleteTask() {
    if (!confirm("Delete this task permanently?")) return;
    const res = await deleteTaskAction(activeTask.id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Task deleted");
    onTaskDeleted(activeTask.id);
    onClose();
  }

  async function handleCopyLink() {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("task", activeTask.id);
    await navigator.clipboard.writeText(url.toString());
    setCopiedLink(true);
    toast.success("Task link copied");
    setTimeout(() => setCopiedLink(false), 2000);
  }

  async function handleDuplicateTask() {
    setDuplicating(true);
    try {
      const res = await duplicateTaskAction(activeTask.id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Duplicated as ${projectKey}-${res.data.number}`);
      onTaskUpdated(activeTask);
      onOpenTask(res.data.id);
    } finally {
      setDuplicating(false);
    }
  }

  const canDeleteTask = canDeleteAny || activeTask.creatorId === currentUserId;
  const dueDateValue = activeTask.dueDate
    ? activeTask.dueDate.slice(0, 10)
    : "";

  return (
    <Dialog open={Boolean(task)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader className="space-y-2 pr-6">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs text-muted-foreground">
              {projectKey}-{activeTask.number}
            </span>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleCopyLink}
              >
                {copiedLink ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Link2 className="h-3.5 w-3.5" />
                )}
                Copy link
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={duplicating}
                onClick={handleDuplicateTask}
              >
                {duplicating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                Duplicate
              </Button>
              {canDeleteTask && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={handleDeleteTask}
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </Button>
              )}
            </div>
          </div>
          <DialogTitle className="sr-only">
            {projectKey}-{activeTask.number} {activeTask.title}
          </DialogTitle>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => {
              if (title.trim() && title.trim() !== activeTask.title) {
                savePatch({ title: title.trim() });
              }
            }}
            className="text-lg font-semibold"
            aria-label="Task title"
          />
        </DialogHeader>

        <div className="grid gap-6 md:grid-cols-3">
          {/* Main column: Description, Subtasks, Comments & Activity */}
          <div className="space-y-5 md:col-span-2">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Description (Markdown)</Label>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant={previewDesc ? "ghost" : "secondary"}
                    onClick={() => setPreviewDesc(false)}
                  >
                    Edit
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={previewDesc ? "secondary" : "ghost"}
                    onClick={() => setPreviewDesc(true)}
                  >
                    Preview
                  </Button>
                </div>
              </div>

              {previewDesc ? (
                <div
                  onClick={() => setPreviewDesc(false)}
                  className="min-h-[90px] cursor-pointer rounded-md border bg-muted/20 p-3"
                >
                  {description.trim() ? (
                    <MarkdownRenderer content={description} />
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Click to add a markdown description...
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={5}
                    placeholder="Supports **bold**, lists, `code`, and links..."
                  />
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={saving}
                      onClick={() => {
                        savePatch({ description });
                        setPreviewDesc(true);
                      }}
                    >
                      {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Save description
                    </Button>
                  </div>
                </div>
              )}
            </div>

            <Separator />

            {/* Subtasks Checklist */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>
                  Subtasks ({completedSubtasks}/{activeTask.subtasks.length})
                </Label>
                {activeTask.subtasks.length > 0 && (
                  <span className="text-xs text-muted-foreground">
                    {subtaskPct}%
                  </span>
                )}
              </div>

              {activeTask.subtasks.length > 0 && (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-primary transition-all"
                    style={{ width: `${subtaskPct}%` }}
                  />
                </div>
              )}

              <div className="space-y-1.5">
                {activeTask.subtasks.map((subtask) => (
                  <div
                    key={subtask.id}
                    className="group flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-sm"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        handleToggleSubtask(subtask.id, !subtask.completed)
                      }
                      className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                    >
                      {subtask.completed ? (
                        <CheckSquare className="h-4 w-4 shrink-0 text-primary" />
                      ) : (
                        <Square className="h-4 w-4 shrink-0 text-muted-foreground" />
                      )}
                      <span
                        className={cn(
                          "truncate",
                          subtask.completed && "text-muted-foreground line-through"
                        )}
                      >
                        {subtask.title}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSubtask(subtask.id)}
                      className="opacity-0 group-hover:opacity-100 text-xs text-muted-foreground hover:text-destructive cursor-pointer"
                      aria-label={`Delete subtask ${subtask.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddSubtask} className="flex gap-2">
                <Input
                  value={subtaskTitle}
                  onChange={(e) => setSubtaskTitle(e.target.value)}
                  placeholder="Add a subtask..."
                  className="h-8 text-sm"
                />
                <Button
                  type="submit"
                  size="sm"
                  variant="outline"
                  disabled={addingSubtask}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </Button>
              </form>
            </div>

            <Separator />

            {/* Comments & Activity Tabs */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 border-b pb-2">
                <Button
                  type="button"
                  size="sm"
                  variant={activeTab === "comments" ? "secondary" : "ghost"}
                  onClick={() => setActiveTab("comments")}
                >
                  Comments ({activeTask.comments.length})
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={activeTab === "activity" ? "secondary" : "ghost"}
                  onClick={() => setActiveTab("activity")}
                >
                  Activity ({activeTask.activities.length})
                </Button>
              </div>

              {activeTab === "comments" ? (
                <>
                  <div className="space-y-3">
                    {activeTask.comments.map((comment) => (
                      <div key={comment.id} className="rounded-md border p-3 text-sm">
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Avatar className="h-6 w-6">
                              {comment.author.image && (
                                <AvatarImage
                                  src={comment.author.image}
                                  alt={comment.author.name || comment.author.email}
                                />
                              )}
                              <AvatarFallback className="text-[10px]">
                                {getInitials(comment.author.name, comment.author.email)}
                              </AvatarFallback>
                            </Avatar>
                            <span className="font-medium">
                              {comment.author.name || comment.author.email}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {format(new Date(comment.createdAt), "MMM d, h:mm a")}
                            </span>
                          </div>
                          {(comment.author.id === currentUserId || canDeleteAny) && (
                            <button
                              type="button"
                              onClick={() => handleDeleteComment(comment.id)}
                              className="text-xs text-muted-foreground hover:text-destructive cursor-pointer"
                              aria-label="Delete comment"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                        <MarkdownRenderer content={comment.content} />
                      </div>
                    ))}
                  </div>

                  <form onSubmit={handleAddComment} className="flex gap-2">
                    <Input
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Write a comment..."
                    />
                    <Button
                      type="submit"
                      size="icon"
                      disabled={commenting}
                      aria-label="Post comment"
                    >
                      {commenting ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                    </Button>
                  </form>
                </>
              ) : (
                <div className="space-y-2.5">
                  {activeTask.activities.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No recorded activity yet.
                    </p>
                  ) : (
                    activeTask.activities.map((item) => (
                      <div key={item.id} className="flex items-start gap-2.5 text-xs">
                        <Avatar className="h-5 w-5">
                          {item.actor.image && (
                            <AvatarImage
                              src={item.actor.image}
                              alt={item.actor.name || item.actor.email}
                            />
                          )}
                          <AvatarFallback className="text-[9px]">
                            {getInitials(item.actor.name, item.actor.email)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p>
                            <span className="font-medium">
                              {item.actor.name || item.actor.email}
                            </span>{" "}
                            {formatTaskActivity(item.type, item.metadata)}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {formatDistanceToNow(new Date(item.createdAt), {
                              addSuffix: true,
                            })}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Sidebar metadata */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={activeTask.columnId}
                onValueChange={(v) => savePatch({ columnId: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {columns.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select
                value={activeTask.priority}
                onValueChange={(v) => savePatch({ priority: v as PriorityValue })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="URGENT">Urgent</SelectItem>
                  <SelectItem value="HIGH">High</SelectItem>
                  <SelectItem value="MEDIUM">Medium</SelectItem>
                  <SelectItem value="LOW">Low</SelectItem>
                  <SelectItem value="NONE">None</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Assignee</Label>
              <Select
                value={activeTask.assigneeId ?? "UNASSIGNED"}
                onValueChange={(v) =>
                  savePatch({ assigneeId: v === "UNASSIGNED" ? null : v })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="UNASSIGNED">Unassigned</SelectItem>
                  {members.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name || m.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Estimate (points)</Label>
              <Select
                value={
                  activeTask.estimate === null ? "NONE" : String(activeTask.estimate)
                }
                onValueChange={(v) =>
                  savePatch({ estimate: v === "NONE" ? null : Number(v) })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">Unestimated</SelectItem>
                  {ESTIMATE_POINTS.map((pt) => (
                    <SelectItem key={pt} value={String(pt)}>
                      {pt} {pt === 1 ? "point" : "points"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-due-date">Due date</Label>
              <Input
                id="task-due-date"
                type="date"
                value={dueDateValue}
                onChange={(e) =>
                  savePatch({
                    dueDate: e.target.value
                      ? new Date(e.target.value).toISOString()
                      : null,
                  })
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label>Labels</Label>
              <div className="flex flex-wrap gap-1.5">
                {labels.map((label) => {
                  const selected = activeTask.labels.some((l) => l.id === label.id);
                  return (
                    <button
                      key={label.id}
                      type="button"
                      onClick={() => toggleLabel(label.id)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                        selected
                          ? "border-primary bg-primary/10 text-foreground"
                          : "text-muted-foreground hover:bg-accent"
                      )}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: label.color }}
                      />
                      {label.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
