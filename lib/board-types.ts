export type PriorityValue = "URGENT" | "HIGH" | "MEDIUM" | "LOW" | "NONE";
export type ColumnCategoryValue = "TODO" | "IN_PROGRESS" | "DONE";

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
  columnId: string;
  assigneeId: string | null;
  creatorId: string;
  assignee: BoardUser | null;
  labels: BoardLabel[];
  subtasks: TaskSubtaskItem[];
  comments: TaskCommentItem[];
  activities: TaskActivityItem[];
}

export interface BoardColumn {
  id: string;
  name: string;
  category: ColumnCategoryValue;
  order: number;
  tasks: BoardTask[];
}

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
