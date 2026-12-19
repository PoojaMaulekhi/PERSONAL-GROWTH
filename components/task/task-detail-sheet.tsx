"use client";

import * as React from "react";
import { format } from "date-fns";
import { Check, CheckSquare, Loader2, Plus, Send, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { createCommentAction, deleteCommentAction } from "@/actions/comment";
import {
  createSubtaskAction,
  deleteSubtaskAction,
  toggleSubtaskAction,
} from "@/actions/subtask";
import { deleteTaskAction, updateTaskAction } from "@/actions/task";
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
  onTaskUpdated: (updated: BoardTask) => void;
  onTaskDeleted: (taskId: string) => void;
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
  onTaskUpdated,
  onTaskDeleted,
}: TaskDetailSheetProps) {
  const [title, setTitle] = React.useState(task?.title ?? "");
  const [description, setDescription] = React.useState(task?.description ?? "");
  const [previewDesc, setPreviewDesc] = React.useState(
    Boolean(task?.description)
  );
  const [commentText, setCommentText] = React.useState("");
  const [subtaskText, setSubtaskText] = React.useState("");
  const [addingSubtask, setAddingSubtask] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [commenting, setCommenting] = React.useState(false);

  if (!task) return null;

  const activeTask = task;
  const subtasks = activeTask.subtasks ?? [];
  const subDoneCount = subtasks.filter((s) => s.completed).length;
  const subPct =
    subtasks.length > 0 ? Math.round((subDoneCount / subtasks.length) * 100) : 0;

  async function handleAddSubtask(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = subtaskText.trim();
    if (!trimmed) return;
    setAddingSubtask(true);
    try {
      const res = await createSubtaskAction({
        taskId: activeTask.id,
        title: trimmed,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setSubtaskText("");
      onTaskUpdated({
        ...activeTask,
        subtasks: [...subtasks, res.data],
      });
    } finally {
      setAddingSubtask(false);
    }
  }

  async function handleToggleSubtask(subtaskId: string, nextCompleted: boolean) {
    const res = await toggleSubtaskAction({
      subtaskId,
      completed: nextCompleted,
    });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    onTaskUpdated({
      ...activeTask,
      subtasks: subtasks.map((s) =>
        s.id === subtaskId ? { ...s, completed: nextCompleted } : s
      ),
    });
  }

  async function handleDeleteSubtask(subtaskId: string) {
    const res = await deleteSubtaskAction({ subtaskId });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    onTaskUpdated({
      ...activeTask,
      subtasks: subtasks.filter((s) => s.id !== subtaskId),
    });
  }

  async function savePatch(patch: {
    title?: string;
    description?: string | null;
    priority?: PriorityValue;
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
          {/* Main column: Description + Comments */}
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
                  className="min-h-[100px] cursor-pointer rounded-md border bg-muted/20 p-3"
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

            {/* Subtasks checklist */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="flex items-center gap-1.5">
                  <CheckSquare className="h-3.5 w-3.5 text-primary" />
                  Checklist ({subDoneCount}/{subtasks.length})
                </Label>
                {subtasks.length > 0 && (
                  <span className="font-mono text-xs text-muted-foreground">
                    {subPct}%
                  </span>
                )}
              </div>

              {subtasks.length > 0 && (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${subPct}%` }}
                  />
                </div>
              )}

              <div className="space-y-1.5">
                {subtasks.map((sub) => (
                  <div
                    key={sub.id}
                    className="group flex items-center gap-2.5 rounded-md border bg-muted/20 px-2.5 py-2 text-sm"
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleSubtask(sub.id, !sub.completed)}
                      aria-label={
                        sub.completed ? "Mark subtask incomplete" : "Mark subtask complete"
                      }
                      className={cn(
                        "flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors",
                        sub.completed
                          ? "border-emerald-500 bg-emerald-500 text-white"
                          : "border-muted-foreground/40 hover:border-primary"
                      )}
                    >
                      {sub.completed && <Check className="h-3 w-3" />}
                    </button>
                    <span
                      className={cn(
                        "flex-1 leading-snug",
                        sub.completed && "line-through text-muted-foreground"
                      )}
                    >
                      {sub.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteSubtask(sub.id)}
                      className="text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"
                      aria-label="Delete subtask"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddSubtask} className="flex gap-2">
                <Input
                  value={subtaskText}
                  onChange={(e) => setSubtaskText(e.target.value)}
                  placeholder="Add a checklist item..."
                />
                <Button
                  type="submit"
                  size="icon"
                  variant="outline"
                  disabled={addingSubtask}
                  aria-label="Add subtask"
                >
                  {addingSubtask ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                </Button>
              </form>
            </div>

            <Separator />

            {/* Comments */}
            <div className="space-y-3">
              <Label>Comments ({activeTask.comments.length})</Label>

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
                <Button type="submit" size="icon" disabled={commenting} aria-label="Post comment">
                  {commenting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </form>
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
              <Label htmlFor="task-due-date">Due date</Label>
              <Input
                id="task-due-date"
                type="date"
                value={dueDateValue}
                onChange={(e) =>
                  savePatch({
                    dueDate: e.target.value ? new Date(e.target.value).toISOString() : null,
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
