import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60),
  email: z.string().trim().email("Invalid email address").toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(100),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Invalid email address").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(2, "Workspace name must be at least 2 characters").max(50),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, "Slug can only contain lowercase letters, numbers, and hyphens")
    .min(2)
    .max(48)
    .optional()
    .or(z.literal("")),
});

export const updateWorkspaceSchema = z.object({
  workspaceId: z.string().cuid(),
  name: z.string().trim().min(2, "Workspace name must be at least 2 characters").max(50),
});

export const inviteMemberSchema = z.object({
  workspaceId: z.string().cuid(),
  email: z.string().trim().email("Invalid email address").toLowerCase(),
  role: z.enum(["ADMIN", "MEMBER"]),
});

export const updateMemberRoleSchema = z.object({
  workspaceId: z.string().cuid(),
  memberId: z.string().cuid(),
  role: z.enum(["OWNER", "ADMIN", "MEMBER"]),
});

export const removeMemberSchema = z.object({
  workspaceId: z.string().cuid(),
  memberId: z.string().cuid(),
});

export const createProjectSchema = z.object({
  workspaceId: z.string().cuid(),
  name: z.string().trim().min(2, "Project name must be at least 2 characters").max(60),
  key: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{2,8}$/, "Key must be 2-8 uppercase letters or numbers"),
  description: z.string().trim().max(300).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#6366f1"),
});

export const updateProjectSchema = z.object({
  projectId: z.string().cuid(),
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(300).optional().nullable(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});

export const createColumnSchema = z.object({
  projectId: z.string().cuid(),
  name: z.string().trim().min(1, "Column name is required").max(40),
  category: z.enum(["TODO", "IN_PROGRESS", "DONE"]).default("TODO"),
});

export const updateColumnSchema = z.object({
  columnId: z.string().cuid(),
  name: z.string().trim().min(1).max(40),
  category: z.enum(["TODO", "IN_PROGRESS", "DONE"]),
});

export const reorderColumnsSchema = z.object({
  projectId: z.string().cuid(),
  orderedColumnIds: z.array(z.string().cuid()).min(1),
});

export const createTaskSchema = z.object({
  projectId: z.string().cuid(),
  columnId: z.string().cuid(),
  sprintId: z.string().cuid().optional().nullable(),
  title: z.string().trim().min(1, "Task title is required").max(160),
  description: z.string().max(10000).optional(),
  priority: z.enum(["URGENT", "HIGH", "MEDIUM", "LOW", "NONE"]).default("NONE"),
  estimate: z.number().int().min(0).max(100).optional().nullable(),
  assigneeId: z.string().cuid().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  labelIds: z.array(z.string().cuid()).optional(),
});

export const updateTaskSchema = z.object({
  taskId: z.string().cuid(),
  title: z.string().trim().min(1, "Task title is required").max(160).optional(),
  description: z.string().max(10000).optional().nullable(),
  priority: z.enum(["URGENT", "HIGH", "MEDIUM", "LOW", "NONE"]).optional(),
  estimate: z.number().int().min(0).max(100).optional().nullable(),
  assigneeId: z.string().cuid().optional().nullable(),
  columnId: z.string().cuid().optional(),
  sprintId: z.string().cuid().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  labelIds: z.array(z.string().cuid()).optional(),
});

export const moveTaskSchema = z.object({
  projectId: z.string().cuid(),
  taskId: z.string().cuid(),
  targetColumnId: z.string().cuid(),
  targetOrderedTaskIds: z.array(z.string().cuid()),
  sourceColumnId: z.string().cuid().optional(),
  sourceOrderedTaskIds: z.array(z.string().cuid()).optional(),
});

export const createLabelSchema = z.object({
  workspaceId: z.string().cuid(),
  name: z.string().trim().min(1, "Label name is required").max(30),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#6366f1"),
});

export const createCommentSchema = z.object({
  taskId: z.string().cuid(),
  content: z.string().trim().min(1, "Comment cannot be empty").max(5000),
});

export const createSubtaskSchema = z.object({
  taskId: z.string().cuid(),
  title: z.string().trim().min(1, "Subtask title is required").max(160),
});

export const toggleSubtaskSchema = z.object({
  subtaskId: z.string().cuid(),
  completed: z.boolean(),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(8, "New password must be at least 8 characters").max(100),
});

export const bulkUpdateTasksSchema = z.object({
  projectId: z.string().cuid(),
  taskIds: z.array(z.string().cuid()).min(1, "Select at least one task"),
  columnId: z.string().cuid().optional(),
  sprintId: z.string().cuid().optional().nullable(),
  priority: z.enum(["URGENT", "HIGH", "MEDIUM", "LOW", "NONE"]).optional(),
  assigneeId: z.string().cuid().optional().nullable(),
});

export const bulkDeleteTasksSchema = z.object({
  projectId: z.string().cuid(),
  taskIds: z.array(z.string().cuid()).min(1, "Select at least one task"),
});

export const createSprintSchema = z.object({
  projectId: z.string().cuid(),
  name: z.string().trim().min(2, "Sprint name must be at least 2 characters").max(60),
  goal: z.string().trim().max(300).optional().nullable(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
});

export const updateSprintSchema = z.object({
  sprintId: z.string().cuid(),
  name: z.string().trim().min(2).max(60).optional(),
  goal: z.string().trim().max(300).optional().nullable(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
});

export const completeSprintSchema = z.object({
  sprintId: z.string().cuid(),
  moveUnfinishedToSprintId: z.string().cuid().optional().nullable(),
});

export const addDependencySchema = z.object({
  blockedTaskId: z.string().cuid(),
  blockerTaskId: z.string().cuid(),
});

export const addAttachmentSchema = z.object({
  taskId: z.string().cuid(),
  name: z.string().trim().min(1, "Name is required").max(120),
  url: z
    .string()
    .trim()
    .url("Must be a valid URL")
    .refine(
      (val) => val.startsWith("https://") || val.startsWith("http://"),
      "URL must start with http:// or https://"
    ),
  mimeType: z.string().trim().max(80).optional().nullable(),
  size: z.number().int().min(0).max(10_000_000_000).optional().nullable(),
});

export const WEBHOOK_EVENTS = [
  "task.created",
  "task.updated",
  "task.moved",
  "task.deleted",
  "comment.added",
  "sprint.started",
  "sprint.completed",
] as const;

export const createWebhookSchema = z.object({
  workspaceId: z.string().cuid(),
  name: z.string().trim().min(2, "Webhook name is required").max(60),
  url: z
    .string()
    .trim()
    .url("Must be a valid webhook URL")
    .refine(
      (val) => val.startsWith("https://") || val.startsWith("http://"),
      "Webhook URL must start with http:// or https://"
    ),
  events: z
    .array(z.enum(WEBHOOK_EVENTS))
    .min(1, "Select at least one event"),
});

export const toggleWebhookSchema = z.object({
  webhookId: z.string().cuid(),
  active: z.boolean(),
});
