export type PriorityValue = "URGENT" | "HIGH" | "MEDIUM" | "LOW" | "NONE";
export type ColumnCategoryValue = "TODO" | "IN_PROGRESS" | "DONE";
export type SprintStatusValue = "PLANNED" | "ACTIVE" | "COMPLETED";

export interface BoardSprint {
  id: string;
  name: string;
  goal: string | null;
  status: SprintStatusValue;
  startDate: string | null;
  endDate: string | null;
}

export interface TaskDependencyItem {
  id: string;
  blockerId: string;
  blockedId: string;
  task: {
    id: string;
    number: number;
    title: string;
    projectKey: string;
    columnCategory: ColumnCategoryValue;
    columnName: string;
  };
}

export interface TaskAttachmentItem {
  id: string;
  name: string;
  url: string;
  mimeType: string | null;
  size: number | null;
  createdAt: string;
  uploadedBy: BoardUser;
}

export interface BoardUser {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
}

export interface BoardLabel {
  id: string;
  name: string;
  color: string;
}

export interface TaskSubtaskItem {
  id: string;
  title: string;
  completed: boolean;
  order: number;
}

export interface TaskCommentItem {
  id: string;
  content: string;
  createdAt: string;
  author: BoardUser;
}

export interface TaskActivityItem {
  id: string;
  type: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  actor: BoardUser;
}

export interface BoardTask {
  id: string;
  number: number;
  title: string;
  description: string | null;
  priority: PriorityValue;
  order: number;
  estimate: number | null;
  dueDate: string | null;
  createdAt?: string;
  updatedAt?: string;
  columnId: string;
  sprintId: string | null;
  assigneeId: string | null;
  creatorId: string;
  creator?: BoardUser | null;
  assignee: BoardUser | null;
  labels: BoardLabel[];
  subtasks: TaskSubtaskItem[];
  comments: TaskCommentItem[];
  attachments: TaskAttachmentItem[];
  blockedBy: TaskDependencyItem[];
  blocking: TaskDependencyItem[];
  activities: TaskActivityItem[];
}

export interface BoardColumn {
  id: string;
  name: string;
  category: ColumnCategoryValue;
  order: number;
  tasks: BoardTask[];
}

export type DueFilterValue = "ALL" | "OVERDUE" | "TODAY" | "THIS_WEEK" | "UNSCHEDULED";
export type SortOptionValue =
  | "MANUAL"
  | "PRIORITY"
  | "DUE_DATE"
  | "ESTIMATE"
  | "KEY"
  | "UPDATED";

export const ESTIMATE_POINTS = [0, 1, 2, 3, 5, 8, 13] as const;

export const PRIORITY_ORDER: PriorityValue[] = [
  "URGENT",
  "HIGH",
  "MEDIUM",
  "LOW",
  "NONE",
];

export const CATEGORY_META: Record<
  ColumnCategoryValue,
  { label: string; dotClass: string; barClass: string; badgeClass: string }
> = {
  TODO: {
    label: "Todo",
    dotClass: "bg-slate-400",
    barClass: "bg-slate-400",
    badgeClass: "bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30",
  },
  IN_PROGRESS: {
    label: "In Progress",
    dotClass: "bg-amber-500",
    barClass: "bg-amber-500",
    badgeClass: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
  },
  DONE: {
    label: "Done",
    dotClass: "bg-emerald-500",
    barClass: "bg-emerald-500",
    badgeClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
  },
};

export const TASK_DESCRIPTION_TEMPLATES: Array<{
  id: string;
  label: string;
  markdown: string;
}> = [
  {
    id: "bug",
    label: "Bug Report",
    markdown: `## Summary\nBriefly describe the issue.\n\n## Steps to Reproduce\n1. \n2. \n3. \n\n## Expected vs Actual\n- **Expected:** \n- **Actual:** \n\n## Environment\n- Browser / OS: \n- Affected route: `,
  },
  {
    id: "feature",
    label: "Feature Spec",
    markdown: `## Goal\nWhat user problem does this solve?\n\n## Requirements\n- [ ] \n- [ ] \n\n## Acceptance Criteria\n- \n\n## Notes / Links\n- `,
  },
  {
    id: "checklist",
    label: "Release Checklist",
    markdown: `## Pre-launch Checks\n- [ ] TypeScript & ESLint pass\n- [ ] Manual QA across desktop & mobile\n- [ ] Verify dark mode contrast\n- [ ] Update documentation / changelog`,
  },
];

export const PRIORITY_META: Record<
  PriorityValue,
  { label: string; badgeClass: string; dotClass: string; rank: number }
> = {
  URGENT: {
    label: "Urgent",
    badgeClass: "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30",
    dotClass: "bg-red-500",
    rank: 0,
  },
  HIGH: {
    label: "High",
    badgeClass:
      "bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30",
    dotClass: "bg-orange-500",
    rank: 1,
  },
  MEDIUM: {
    label: "Medium",
    badgeClass:
      "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
    dotClass: "bg-amber-500",
    rank: 2,
  },
  LOW: {
    label: "Low",
    badgeClass: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30",
    dotClass: "bg-blue-500",
    rank: 3,
  },
  NONE: {
    label: "None",
    badgeClass: "bg-muted text-muted-foreground border-border",
    dotClass: "bg-muted-foreground/50",
    rank: 4,
  },
};
