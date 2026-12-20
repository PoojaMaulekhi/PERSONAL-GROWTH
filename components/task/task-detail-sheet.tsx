"use client";

import * as React from "react";
import { format, formatDistanceToNow } from "date-fns";
import {
  Ban,
  Check,
  CheckCheck,
  CheckCircle2,
  CheckSquare,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  GitBranch,
  Link2,
  Loader2,
  Paperclip,
  Plus,
  Send,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  addAttachmentAction,
  deleteAttachmentAction,
} from "@/actions/attachment";
import { createCommentAction, deleteCommentAction } from "@/actions/comment";
import {
  addDependencyAction,
  removeDependencyAction,
} from "@/actions/dependency";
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
  BoardSprint,
  BoardTask,
  BoardUser,
  ColumnCategoryValue,
  ESTIMATE_POINTS,
  PRIORITY_META,
  PriorityValue,
  TASK_DESCRIPTION_TEMPLATES,
} from "@/lib/board-types";
import {
  cn,
  getDaysDeltaLabel,
  getDueStatus,
  getInitials,
  parseDateInputToIso,
  toDateInputValue,
} from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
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

interface ProjectTaskOption {
  id: string;
  number: number;
  title: string;
  columnCategory: ColumnCategoryValue;
  columnName: string;
}

interface TaskDetailSheetProps {
  task: BoardTask | null;
  projectKey: string;
  columns: BoardColumn[];
  sprints: BoardSprint[];
  projectTasks: ProjectTaskOption[];
  members: BoardUser[];
  labels: BoardLabel[];
  currentUserId: string;
  canDeleteAny: boolean;
  onClose: () => void;
  onOpenTask: (taskId: string) => void;
  onTaskUpdated: (updated: BoardTask) => void;
  onTaskDeleted: (taskId: string) => void;
}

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
    case "DEPENDENCY_ADDED":
      return `added blocker ${String(metadata?.blockerKey ?? "")}`;
    case "ATTACHMENT_ADDED":
      return `attached "${String(metadata?.attachmentName ?? "link")}"`;
    default:
      return "updated this task";
  }
}

export function TaskDetailSheet({
  task,
  projectKey,
  columns,
  sprints,
  projectTasks,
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
  const [blockerTaskId, setBlockerTaskId] = React.useState<string>("");
  const [addingDep, setAddingDep] = React.useState(false);
  const [attName, setAttName] = React.useState("");
  const [attUrl, setAttUrl] = React.useState("");
  const [addingAtt, setAddingAtt] = React.useState(false);
  const [commentText, setCommentText] = React.useState("");
  const [activeTab, setActiveTab] = React.useState<"comments" | "activity">(
    "comments"
  );
  const [copiedLink, setCopiedLink] = React.useState(false);
  const [copiedKey, setCopiedKey] = React.useState(false);
  const [duplicating, setDuplicating] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [commenting, setCommenting] = React.useState(false);

  if (!task) return null;

  const activeTask = task;
  const taskKey = `${projectKey}-${activeTask.number}`;
  const currentColumn = columns.find((c) => c.id === activeTask.columnId);
  const doneColumn = columns.find((c) => c.category === "DONE");
  const isDone = currentColumn?.category === "DONE";
  const dueStatus = getDueStatus(activeTask.dueDate, isDone);
  const dueDelta = getDaysDeltaLabel(activeTask.dueDate);
  const priorityMeta = PRIORITY_META[activeTask.priority];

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
    sprintId?: string | null;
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
        sprintId:
          patch.sprintId === undefined ? activeTask.sprintId : patch.sprintId,
        dueDate: patch.dueDate === undefined ? activeTask.dueDate : patch.dueDate,
        labels: nextLabels,
        updatedAt: new Date().toISOString(),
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

  async function handleToggleAllSubtasks(completed: boolean) {
    const targets = activeTask.subtasks.filter((s) => s.completed !== completed);
    if (targets.length === 0) return;

    const prevSubtasks = activeTask.subtasks;
    onTaskUpdated({
      ...activeTask,
      subtasks: activeTask.subtasks.map((s) => ({ ...s, completed })),
    });

    const results = await Promise.all(
      targets.map((s) =>
        toggleSubtaskAction({ subtaskId: s.id, completed })
      )
    );
    if (results.some((r) => !r.ok)) {
      onTaskUpdated({ ...activeTask, subtasks: prevSubtasks });
      toast.error("Failed to update some subtasks");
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

  async function handleAddBlocker() {
    if (!blockerTaskId) return;
    setAddingDep(true);
    try {
      const res = await addDependencyAction({
        blockedTaskId: activeTask.id,
        blockerTaskId,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      const target = projectTasks.find((t) => t.id === blockerTaskId);
      if (target) {
        onTaskUpdated({
          ...activeTask,
          blockedBy: [
            ...activeTask.blockedBy,
            {
              id: res.data.id,
              blockerId: target.id,
              blockedId: activeTask.id,
              task: {
                id: target.id,
                number: target.number,
                title: target.title,
                projectKey,
                columnCategory: target.columnCategory,
                columnName: target.columnName,
              },
            },
          ],
        });
      }
      setBlockerTaskId("");
      toast.success("Blocker linked");
    } finally {
      setAddingDep(false);
    }
  }

  async function handleRemoveDependency(depId: string) {
    const res = await removeDependencyAction(depId);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    onTaskUpdated({
      ...activeTask,
      blockedBy: activeTask.blockedBy.filter((d) => d.id !== depId),
      blocking: activeTask.blocking.filter((d) => d.id !== depId),
    });
    toast.success("Dependency removed");
  }

  async function handleAddAttachment(e: React.FormEvent) {
    e.preventDefault();
    if (!attName.trim() || !attUrl.trim()) return;
    setAddingAtt(true);
    try {
      const res = await addAttachmentAction({
        taskId: activeTask.id,
        name: attName.trim(),
        url: attUrl.trim(),
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      onTaskUpdated({
        ...activeTask,
        attachments: [res.data, ...activeTask.attachments],
      });
      setAttName("");
      setAttUrl("");
      toast.success("Attachment added");
    } finally {
      setAddingAtt(false);
    }
  }

  async function handleDeleteAttachment(attId: string) {
    const res = await deleteAttachmentAction(attId);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    onTaskUpdated({
      ...activeTask,
      attachments: activeTask.attachments.filter((a) => a.id !== attId),
    });
    toast.success("Attachment removed");
  }

  async function submitComment() {
    if (!commentText.trim() || commenting) return;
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

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    await submitComment();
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

  async function handleCopyKey() {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    await navigator.clipboard.writeText(taskKey);
    setCopiedKey(true);
    toast.success(`Copied ${taskKey}`);
    setTimeout(() => setCopiedKey(false), 2000);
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
      onOpenTask(res.data.id);
    } finally {
      setDuplicating(false);
    }
  }

  function applyTemplate(markdown: string) {
    if (description.trim() && !confirm("Replace current description with template?")) {
      return;
    }
    setDescription(markdown);
    setPreviewDesc(false);
  }

  const canDeleteTask = canDeleteAny || activeTask.creatorId === currentUserId;
  const dueDateValue = toDateInputValue(activeTask.dueDate);
  const creatorDisplay =
    activeTask.creator?.name || activeTask.creator?.email || "Teammate";

  return (
    <Dialog open={Boolean(task)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader className="space-y-2 pr-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyKey}
                className="inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
                title="Copy task key"
              >
                {copiedKey ? (
                  <Check className="h-3 w-3 text-emerald-500" />
                ) : null}
                {taskKey}
              </button>
              {activeTask.priority !== "NONE" && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium",
                    priorityMeta.badgeClass
                  )}
                >
                  <span
                    className={cn("h-1.5 w-1.5 rounded-full", priorityMeta.dotClass)}
                  />
                  {priorityMeta.label}
                </span>
              )}
              {dueStatus !== "none" && dueDelta && (
                <Badge
                  variant={dueStatus === "overdue" ? "destructive" : "secondary"}
                  className={cn(
                    "text-[10px]",
                    dueStatus === "today" &&
                      "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                  )}
                >
                  {dueDelta}
                </Badge>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1">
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
            {taskKey} {activeTask.title}
          </DialogTitle>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => {
              if (title.trim() && title.trim() !== activeTask.title) {
                savePatch({ title: title.trim() });
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.currentTarget.blur();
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
              <div className="flex flex-wrap items-center justify-between gap-2">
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
                  className="min-h-[90px] cursor-pointer rounded-md border bg-muted/20 p-3 transition-colors hover:border-primary/40"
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
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      <FileText className="h-3 w-3" />
                      Templates:
                    </span>
                    {TASK_DESCRIPTION_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => applyTemplate(tpl.markdown)}
                        className="rounded border bg-muted/40 px-2 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={6}
                    placeholder="Supports **bold**, lists, task checkboxes (- [ ]), tables, `code`, blockquotes, and links..."
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-muted-foreground">
                      GitHub-Flavored Markdown supported
                    </span>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setDescription(activeTask.description ?? "");
                          setPreviewDesc(true);
                        }}
                      >
                        Cancel
                      </Button>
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
                </div>
              )}
            </div>

            <Separator />

            {/* Subtasks Checklist */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label>
                  Subtasks ({completedSubtasks}/{activeTask.subtasks.length})
                </Label>
                {activeTask.subtasks.length > 0 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleToggleAllSubtasks(
                          completedSubtasks < activeTask.subtasks.length
                        )
                      }
                      className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      {completedSubtasks < activeTask.subtasks.length
                        ? "Complete all"
                        : "Uncheck all"}
                    </button>
                    <span className="text-xs font-medium text-muted-foreground">
                      {subtaskPct}%
                    </span>
                  </div>
                )}
              </div>

              {activeTask.subtasks.length > 0 && (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      "h-full transition-all",
                      subtaskPct === 100 ? "bg-emerald-500" : "bg-primary"
                    )}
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
                        <CheckSquare className="h-4 w-4 shrink-0 text-emerald-500" />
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

            {/* Dependencies / Blockers */}
            <div className="space-y-3">
              <div className="flex items-center gap-1.5">
                <GitBranch className="h-3.5 w-3.5 text-muted-foreground" />
                <Label>
                  Dependencies ({activeTask.blockedBy.length + activeTask.blocking.length})
                </Label>
              </div>

              {activeTask.blockedBy.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-destructive">
                    Blocked by
                  </p>
                  {activeTask.blockedBy.map((dep) => (
                    <div
                      key={dep.id}
                      className="flex items-center justify-between gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-2.5 py-1.5 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenTask(dep.task.id)}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left hover:underline cursor-pointer"
                      >
                        <Ban className="h-3.5 w-3.5 shrink-0 text-destructive" />
                        <span className="font-mono text-muted-foreground">
                          {dep.task.projectKey}-{dep.task.number}
                        </span>
                        <span className="truncate font-medium">
                          {dep.task.title}
                        </span>
                        <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">
                          {dep.task.columnName}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveDependency(dep.id)}
                        className="text-muted-foreground hover:text-destructive cursor-pointer"
                        aria-label="Remove blocker"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {activeTask.blocking.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Blocking
                  </p>
                  {activeTask.blocking.map((dep) => (
                    <div
                      key={dep.id}
                      className="flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenTask(dep.task.id)}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left hover:underline cursor-pointer"
                      >
                        <span className="font-mono text-muted-foreground">
                          {dep.task.projectKey}-{dep.task.number}
                        </span>
                        <span className="truncate font-medium">
                          {dep.task.title}
                        </span>
                        <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">
                          {dep.task.columnName}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveDependency(dep.id)}
                        className="text-muted-foreground hover:text-destructive cursor-pointer"
                        aria-label="Remove blocking link"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-2">
                <Select value={blockerTaskId} onValueChange={setBlockerTaskId}>
                  <SelectTrigger className="h-8 flex-1 text-xs">
                    <SelectValue placeholder="Add a blocker task..." />
                  </SelectTrigger>
                  <SelectContent>
                    {projectTasks
                      .filter(
                        (pt) =>
                          pt.id !== activeTask.id &&
                          !activeTask.blockedBy.some((b) => b.blockerId === pt.id)
                      )
                      .map((pt) => (
                        <SelectItem key={pt.id} value={pt.id}>
                          {projectKey}-{pt.number} · {pt.title}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!blockerTaskId || addingDep}
                  onClick={handleAddBlocker}
                >
                  {addingDep ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  Link
                </Button>
              </div>
            </div>

            <Separator />

            {/* Attachments & Links */}
            <div className="space-y-3">
              <div className="flex items-center gap-1.5">
                <Paperclip className="h-3.5 w-3.5 text-muted-foreground" />
                <Label>Attachments & Links ({activeTask.attachments.length})</Label>
              </div>

              {activeTask.attachments.length > 0 && (
                <div className="space-y-1.5">
                  {activeTask.attachments.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs"
                    >
                      <a
                        href={att.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-w-0 flex-1 items-center gap-2 hover:text-primary hover:underline"
                      >
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        <span className="truncate font-medium">{att.name}</span>
                        <span className="hidden truncate text-[10px] text-muted-foreground sm:inline">
                          {att.url}
                        </span>
                      </a>
                      {(att.uploadedBy.id === currentUserId || canDeleteAny) && (
                        <button
                          type="button"
                          onClick={() => handleDeleteAttachment(att.id)}
                          className="text-muted-foreground hover:text-destructive cursor-pointer"
                          aria-label={`Remove attachment ${att.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleAddAttachment} className="grid gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
                <Input
                  value={attName}
                  onChange={(e) => setAttName(e.target.value)}
                  placeholder="Label (e.g. Figma spec)"
                  className="h-8 text-xs"
                />
                <Input
                  type="url"
                  value={attUrl}
                  onChange={(e) => setAttUrl(e.target.value)}
                  placeholder="https://..."
                  className="h-8 text-xs"
                />
                <Button
                  type="submit"
                  size="sm"
                  variant="outline"
                  disabled={addingAtt || !attName.trim() || !attUrl.trim()}
                >
                  {addingAtt ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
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
                    {activeTask.comments.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        No comments yet. Start the discussion below.
                      </p>
                    ) : (
                      activeTask.comments.map((comment) => (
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
                      ))
                    )}
                  </div>

                  <form onSubmit={handleAddComment} className="space-y-2">
                    <Textarea
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      onKeyDown={(e) => {
                        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                          e.preventDefault();
                          void submitComment();
                        }
                      }}
                      rows={2}
                      placeholder="Write a comment (Markdown supported · Ctrl/⌘+Enter to send)..."
                    />
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-muted-foreground">
                        Press Ctrl+Enter / ⌘+Enter to post
                      </span>
                      <Button
                        type="submit"
                        size="sm"
                        disabled={commenting || !commentText.trim()}
                      >
                        {commenting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                        Post comment
                      </Button>
                    </div>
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
            {doneColumn && !isDone && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="w-full border-emerald-500/40 text-emerald-600 hover:bg-emerald-500/10 dark:text-emerald-400"
                disabled={saving}
                onClick={() => savePatch({ columnId: doneColumn.id })}
              >
                <CheckCircle2 className="h-4 w-4" />
                Mark as Done
              </Button>
            )}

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

            {sprints.length > 0 && (
              <div className="space-y-1.5">
                <Label>Sprint</Label>
                <Select
                  value={activeTask.sprintId ?? "BACKLOG"}
                  onValueChange={(v) =>
                    savePatch({ sprintId: v === "BACKLOG" ? null : v })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="BACKLOG">Backlog</SelectItem>
                    {sprints.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                        {s.status === "ACTIVE" ? " (Active)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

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
              <div className="flex items-center justify-between">
                <Label htmlFor="task-due-date">Due date</Label>
                {dueDateValue && (
                  <button
                    type="button"
                    onClick={() => savePatch({ dueDate: null })}
                    className="inline-flex items-center gap-0.5 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                    Clear
                  </button>
                )}
              </div>
              <Input
                id="task-due-date"
                type="date"
                value={dueDateValue}
                onChange={(e) =>
                  savePatch({
                    dueDate: parseDateInputToIso(e.target.value),
                  })
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label>Labels</Label>
              {labels.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No labels in this workspace yet.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {labels.map((label) => {
                    const selected = activeTask.labels.some(
                      (l) => l.id === label.id
                    );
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
              )}
            </div>

            <Separator />

            {/* Task Metadata Details */}
            <div className="space-y-2 rounded-md bg-muted/40 p-3 text-xs text-muted-foreground">
              <div className="flex items-center justify-between gap-2">
                <span>Created by</span>
                <span className="truncate font-medium text-foreground">
                  {creatorDisplay}
                </span>
              </div>
              {activeTask.createdAt && (
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    Created
                  </span>
                  <span
                    title={format(new Date(activeTask.createdAt), "PPpp")}
                  >
                    {formatDistanceToNow(new Date(activeTask.createdAt), {
                      addSuffix: true,
                    })}
                  </span>
                </div>
              )}
              {activeTask.updatedAt && (
                <div className="flex items-center justify-between gap-2">
                  <span>Updated</span>
                  <span
                    title={format(new Date(activeTask.updatedAt), "PPpp")}
                  >
                    {formatDistanceToNow(new Date(activeTask.updatedAt), {
                      addSuffix: true,
                    })}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span>Column</span>
                <span className="font-medium text-foreground">
                  {currentColumn?.name ?? "Unknown"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
