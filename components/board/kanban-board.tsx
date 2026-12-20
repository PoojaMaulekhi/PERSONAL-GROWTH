"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragOverlay,
  DragStartEvent,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  horizontalListSortingStrategy,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import {
  CalendarDays,
  Download,
  FileJson,
  FileSpreadsheet,
  Kanban,
  List,
  Loader2,
  Plus,
  Settings2,
} from "lucide-react";
import { toast } from "sonner";
import {
  createColumnAction,
  deleteColumnAction,
  reorderColumnsAction,
  updateColumnAction,
} from "@/actions/column";
import { deleteProjectAction, updateProjectAction } from "@/actions/project";
import { createTaskAction, moveTaskAction } from "@/actions/task";
import {
  BoardColumn as BoardColumnType,
  BoardLabel,
  BoardSprint,
  BoardTask,
  BoardUser,
  ColumnCategoryValue,
  ESTIMATE_POINTS,
  PRIORITY_META,
  PriorityValue,
} from "@/lib/board-types";
import {
  cn,
  downloadTextFile,
  escapeCsvCell,
  getDueStatus,
  parseDateInputToIso,
} from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogFooter,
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
import { Textarea } from "@/components/ui/textarea";
import { BoardColumn } from "@/components/board/board-column";
import { CalendarView } from "@/components/board/calendar-view";
import { BoardFilters, FilterBar } from "@/components/board/filter-bar";
import { ListView } from "@/components/board/list-view";
import { SprintManagerDialog } from "@/components/board/sprint-manager-dialog";
import { TaskCard } from "@/components/board/task-card";
import { TaskDetailSheet } from "@/components/task/task-detail-sheet";

const PROJECT_COLORS = [
  "#6366f1",
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#ec4899",
  "#8b5cf6",
];

interface KanbanBoardProps {
  workspaceSlug: string;
  project: {
    id: string;
    name: string;
    key: string;
    description: string | null;
    color: string;
  };
  initialColumns: BoardColumnType[];
  sprints: BoardSprint[];
  members: BoardUser[];
  labels: BoardLabel[];
  currentUserId: string;
  currentRole: "OWNER" | "ADMIN" | "MEMBER";
}

export function KanbanBoard({
  workspaceSlug,
  project,
  initialColumns,
  sprints,
  members,
  labels,
  currentUserId,
  currentRole,
}: KanbanBoardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [columns, setColumns] = React.useState<BoardColumnType[]>(initialColumns);
  const [prevInitialColumns, setPrevInitialColumns] =
    React.useState<BoardColumnType[]>(initialColumns);
  if (prevInitialColumns !== initialColumns) {
    setPrevInitialColumns(initialColumns);
    setColumns(initialColumns);
  }

  const [viewMode, setViewMode] = React.useState<"board" | "list" | "calendar">(
    "board"
  );
  const activeSprint = React.useMemo(
    () => sprints.find((s) => s.status === "ACTIVE") ?? null,
    [sprints]
  );

  const [filters, setFilters] = React.useState<BoardFilters>({
    search: "",
    assigneeId: "ALL",
    priority: "ALL",
    labelId: "ALL",
    sprintId: "ALL",
    due: "ALL",
    sortBy: "MANUAL",
  });

  const [activeTask, setActiveTask] = React.useState<BoardTask | null>(null);
  const selectedTaskId = searchParams.get("task");

  // Quick create task modal
  const [createTaskColId, setCreateTaskColId] = React.useState<string | null>(null);
  const [newTitle, setNewTitle] = React.useState("");
  const [newDesc, setNewDesc] = React.useState("");
  const [newPriority, setNewPriority] = React.useState<PriorityValue>("MEDIUM");
  const [newAssignee, setNewAssignee] = React.useState<string>("UNASSIGNED");
  const [newEstimate, setNewEstimate] = React.useState<string>("NONE");
  const [newDueDate, setNewDueDate] = React.useState<string>("");
  const [newSprintId, setNewSprintId] = React.useState<string>("BACKLOG");
  const [newLabelIds, setNewLabelIds] = React.useState<string[]>([]);
  const [creatingTask, setCreatingTask] = React.useState(false);

  // Column create/edit modal
  const [columnModalOpen, setColumnModalOpen] = React.useState(false);
  const [editingColumn, setEditingColumn] = React.useState<BoardColumnType | null>(null);
  const [colName, setColName] = React.useState("");
  const [colCategory, setColCategory] = React.useState<ColumnCategoryValue>("TODO");
  const [savingColumn, setSavingColumn] = React.useState(false);

  // Project settings modal
  const [projectModalOpen, setProjectModalOpen] = React.useState(false);
  const [projName, setProjName] = React.useState(project.name);
  const [projDesc, setProjDesc] = React.useState(project.description ?? "");
  const [projColor, setProjColor] = React.useState(project.color);
  const [savingProject, setSavingProject] = React.useState(false);

  const snapshotRef = React.useRef<BoardColumnType[]>(initialColumns);
  const dragSourceColRef = React.useRef<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const hasActiveFilters =
    Boolean(filters.search) ||
    filters.assigneeId !== "ALL" ||
    filters.priority !== "ALL" ||
    filters.labelId !== "ALL" ||
    filters.sprintId !== "ALL" ||
    filters.due !== "ALL" ||
    filters.sortBy !== "MANUAL";

  const projectStats = React.useMemo(() => {
    let total = 0;
    let done = 0;
    let totalPoints = 0;
    let donePoints = 0;
    let overdue = 0;
    let unassigned = 0;

    for (const col of columns) {
      const isDone = col.category === "DONE";
      for (const t of col.tasks) {
        total++;
        const pts = t.estimate ?? 0;
        totalPoints += pts;
        if (isDone) {
          done++;
          donePoints += pts;
        } else {
          if (getDueStatus(t.dueDate, false) === "overdue") overdue++;
          if (!t.assigneeId) unassigned++;
        }
      }
    }

    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, totalPoints, donePoints, overdue, unassigned, pct };
  }, [columns]);

  const filteredColumns = React.useMemo(() => {
    if (!hasActiveFilters) return columns;
    const query = filters.search.trim().toLowerCase();
    return columns.map((col) => {
      const isDone = col.category === "DONE";
      const nextTasks = col.tasks.filter((task) => {
        if (query) {
          const key = `${project.key}-${task.number}`.toLowerCase();
          const labelMatch = task.labels.some((l) =>
            l.name.toLowerCase().includes(query)
          );
          const descMatch = task.description?.toLowerCase().includes(query);
          if (
            !task.title.toLowerCase().includes(query) &&
            !key.includes(query) &&
            !labelMatch &&
            !descMatch
          ) {
            return false;
          }
        }
        if (filters.assigneeId === "UNASSIGNED" && task.assigneeId) return false;
        if (
          filters.assigneeId !== "ALL" &&
          filters.assigneeId !== "UNASSIGNED" &&
          task.assigneeId !== filters.assigneeId
        ) {
          return false;
        }
        if (filters.priority !== "ALL" && task.priority !== filters.priority) {
          return false;
        }
        if (
          filters.labelId !== "ALL" &&
          !task.labels.some((l) => l.id === filters.labelId)
        ) {
          return false;
        }
        if (filters.sprintId === "BACKLOG" && task.sprintId) return false;
        if (
          filters.sprintId !== "ALL" &&
          filters.sprintId !== "BACKLOG" &&
          task.sprintId !== filters.sprintId
        ) {
          return false;
        }
        if (filters.due !== "ALL") {
          const status = getDueStatus(task.dueDate, isDone);
          if (filters.due === "UNSCHEDULED" && task.dueDate) return false;
          if (filters.due === "OVERDUE" && status !== "overdue") return false;
          if (filters.due === "TODAY" && status !== "today") return false;
          if (
            filters.due === "THIS_WEEK" &&
            status !== "today" &&
            status !== "soon"
          ) {
            return false;
          }
        }
        return true;
      });

      if (filters.sortBy !== "MANUAL") {
        nextTasks.sort((a, b) => {
          switch (filters.sortBy) {
            case "PRIORITY":
              return (
                PRIORITY_META[a.priority].rank - PRIORITY_META[b.priority].rank
              );
            case "DUE_DATE": {
              if (!a.dueDate && !b.dueDate) return 0;
              if (!a.dueDate) return 1;
              if (!b.dueDate) return -1;
              return (
                new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
              );
            }
            case "ESTIMATE":
              return (b.estimate ?? -1) - (a.estimate ?? -1);
            case "KEY":
              return a.number - b.number;
            case "UPDATED": {
              const aTime = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
              const bTime = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
              return bTime - aTime;
            }
            default:
              return 0;
          }
        });
      }

      return { ...col, tasks: nextTasks };
    });
  }, [columns, filters, hasActiveFilters, project.key]);

  const allProjectTasks = React.useMemo(
    () =>
      columns.flatMap((c) =>
        c.tasks.map((t) => ({
          id: t.id,
          number: t.number,
          title: t.title,
          columnCategory: c.category,
          columnName: c.name,
        }))
      ),
    [columns]
  );

  const totalVisibleTasks = React.useMemo(
    () => filteredColumns.reduce((sum, c) => sum + c.tasks.length, 0),
    [filteredColumns]
  );

  const selectedTask = React.useMemo(() => {
    if (!selectedTaskId) return null;
    for (const col of columns) {
      const found = col.tasks.find((t) => t.id === selectedTaskId);
      if (found) return found;
    }
    return null;
  }, [columns, selectedTaskId]);

  function openTaskDetail(taskId: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("task", taskId);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  function closeTaskDetail() {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("task");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  function findColumnByItemId(cols: BoardColumnType[], itemId: string) {
    const direct = cols.find((c) => c.id === itemId);
    if (direct) return direct;
    return cols.find((c) => c.tasks.some((t) => t.id === itemId));
  }

  function handleDragStart(event: DragStartEvent) {
    snapshotRef.current = columns;
    const data = event.active.data.current;
    if (data?.type === "task") {
      const task = data.task as BoardTask;
      setActiveTask(task);
      dragSourceColRef.current = task.columnId;
    }
  }

  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event;
    if (!over) return;

    const activeType = active.data.current?.type;
    if (activeType !== "task") return;

    const activeId = String(active.id);
    const overId = String(over.id);

    setColumns((prev) => {
      const sourceCol = findColumnByItemId(prev, activeId);
      const targetCol = findColumnByItemId(prev, overId);
      if (!sourceCol || !targetCol || sourceCol.id === targetCol.id) {
        return prev;
      }

      const movingTask = sourceCol.tasks.find((t) => t.id === activeId);
      if (!movingTask) return prev;

      const overTaskIndex = targetCol.tasks.findIndex((t) => t.id === overId);
      const insertIndex = overTaskIndex >= 0 ? overTaskIndex : targetCol.tasks.length;

      return prev.map((col) => {
        if (col.id === sourceCol.id) {
          return {
            ...col,
            tasks: col.tasks.filter((t) => t.id !== activeId),
          };
        }
        if (col.id === targetCol.id) {
          const nextTasks = [...col.tasks];
          nextTasks.splice(insertIndex, 0, {
            ...movingTask,
            columnId: targetCol.id,
          });
          return { ...col, tasks: nextTasks };
        }
        return col;
      });
    });
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setActiveTask(null);

    if (!over) {
      setColumns(snapshotRef.current);
      return;
    }

    const activeType = active.data.current?.type;
    const activeId = String(active.id);
    const overId = String(over.id);

    if (activeType === "column") {
      if (activeId === overId) return;
      const oldIndex = columns.findIndex((c) => c.id === activeId);
      const newIndex = columns.findIndex((c) => c.id === overId);
      if (oldIndex < 0 || newIndex < 0) return;

      const reordered = arrayMove(columns, oldIndex, newIndex);
      setColumns(reordered);

      const res = await reorderColumnsAction({
        projectId: project.id,
        orderedColumnIds: reordered.map((c) => c.id),
      });
      if (!res.ok) {
        setColumns(snapshotRef.current);
        toast.error(res.error);
      }
      return;
    }

    if (activeType === "task") {
      let nextColumns = columns;
      const currentCol = findColumnByItemId(columns, activeId);
      const overCol = findColumnByItemId(columns, overId);

      if (!currentCol || !overCol) {
        setColumns(snapshotRef.current);
        return;
      }

      if (currentCol.id === overCol.id && activeId !== overId) {
        const oldIndex = currentCol.tasks.findIndex((t) => t.id === activeId);
        const newIndex = currentCol.tasks.findIndex((t) => t.id === overId);
        if (oldIndex >= 0 && newIndex >= 0) {
          nextColumns = columns.map((col) =>
            col.id === currentCol.id
              ? { ...col, tasks: arrayMove(col.tasks, oldIndex, newIndex) }
              : col
          );
          setColumns(nextColumns);
        }
      }

      const sourceColId = dragSourceColRef.current ?? currentCol.id;
      const finalTargetCol = nextColumns.find((c) => c.id === currentCol.id)!;
      const finalSourceCol = nextColumns.find((c) => c.id === sourceColId);

      const res = await moveTaskAction({
        projectId: project.id,
        taskId: activeId,
        targetColumnId: finalTargetCol.id,
        targetOrderedTaskIds: finalTargetCol.tasks.map((t) => t.id),
        sourceColumnId: sourceColId,
        sourceOrderedTaskIds: finalSourceCol?.tasks.map((t) => t.id),
      });

      if (!res.ok) {
        setColumns(snapshotRef.current);
        toast.error(res.error);
      }
    }
  }

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    if (!createTaskColId) return;
    setCreatingTask(true);
    try {
      const res = await createTaskAction({
        projectId: project.id,
        columnId: createTaskColId,
        sprintId: newSprintId === "BACKLOG" ? null : newSprintId,
        title: newTitle,
        description: newDesc || undefined,
        priority: newPriority,
        estimate: newEstimate === "NONE" ? null : Number(newEstimate),
        assigneeId: newAssignee === "UNASSIGNED" ? null : newAssignee,
        dueDate: parseDateInputToIso(newDueDate),
        labelIds: newLabelIds.length > 0 ? newLabelIds : undefined,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Created ${project.key}-${res.data.number}`);
      setCreateTaskColId(null);
      setNewTitle("");
      setNewDesc("");
      setNewPriority("MEDIUM");
      setNewAssignee("UNASSIGNED");
      setNewEstimate("NONE");
      setNewDueDate("");
      setNewSprintId("BACKLOG");
      setNewLabelIds([]);
      router.refresh();
    } finally {
      setCreatingTask(false);
    }
  }

  function toggleNewLabel(labelId: string) {
    setNewLabelIds((prev) =>
      prev.includes(labelId)
        ? prev.filter((id) => id !== labelId)
        : [...prev, labelId]
    );
  }

  function openNewColumnModal() {
    setEditingColumn(null);
    setColName("");
    setColCategory("TODO");
    setColumnModalOpen(true);
  }

  function openEditColumnModal(col: BoardColumnType) {
    setEditingColumn(col);
    setColName(col.name);
    setColCategory(col.category);
    setColumnModalOpen(true);
  }

  async function handleSaveColumn(e: React.FormEvent) {
    e.preventDefault();
    setSavingColumn(true);
    try {
      const res = editingColumn
        ? await updateColumnAction({
            columnId: editingColumn.id,
            name: colName,
            category: colCategory,
          })
        : await createColumnAction({
            projectId: project.id,
            name: colName,
            category: colCategory,
          });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(editingColumn ? "Column updated" : "Column added");
      setColumnModalOpen(false);
      router.refresh();
    } finally {
      setSavingColumn(false);
    }
  }

  async function handleDeleteColumn(columnId: string) {
    const res = await deleteColumnAction(columnId);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Column removed");
    router.refresh();
  }

  async function handleUpdateProject(e: React.FormEvent) {
    e.preventDefault();
    setSavingProject(true);
    try {
      const res = await updateProjectAction({
        projectId: project.id,
        name: projName,
        description: projDesc || null,
        color: projColor,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Project updated");
      setProjectModalOpen(false);
      router.refresh();
    } finally {
      setSavingProject(false);
    }
  }

  async function handleDeleteProject() {
    if (!confirm(`Delete project "${project.name}" and all its tasks?`)) return;
    const res = await deleteProjectAction(project.id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Project deleted");
    router.push(`/${workspaceSlug}`);
    router.refresh();
  }

  function handleTaskUpdated(updated: BoardTask) {
    setColumns((prev) => {
      const without = prev.map((c) => ({
        ...c,
        tasks: c.tasks.filter((t) => t.id !== updated.id),
      }));
      return without.map((c) =>
        c.id === updated.columnId ? { ...c, tasks: [...c.tasks, updated] } : c
      );
    });
    router.refresh();
  }

  function handleTaskDeleted(taskId: string) {
    setColumns((prev) =>
      prev.map((c) => ({
        ...c,
        tasks: c.tasks.filter((t) => t.id !== taskId),
      }))
    );
    router.refresh();
  }

  const canManage = currentRole === "OWNER" || currentRole === "ADMIN";

  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;
      if (selectedTaskId || createTaskColId || columnModalOpen || projectModalOpen) {
        return;
      }

      const key = e.key.toLowerCase();
      if (key === "b") setViewMode("board");
      else if (key === "l") setViewMode("list");
      else if (key === "c") setViewMode("calendar");
      else if (key === "n" && columns[0]) {
        e.preventDefault();
        setCreateTaskColId(columns[0].id);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedTaskId, createTaskColId, columnModalOpen, projectModalOpen, columns]);

  function handleExportCsv() {
    const rows = [
      [
        "Key",
        "Title",
        "Status",
        "Priority",
        "Assignee",
        "Creator",
        "Estimate",
        "Due Date",
        "Subtasks Done",
        "Subtasks Total",
        "Comments",
        "Labels",
      ],
    ];
    for (const col of filteredColumns) {
      for (const t of col.tasks) {
        const doneSubs = t.subtasks.filter((s) => s.completed).length;
        rows.push([
          `${project.key}-${t.number}`,
          t.title,
          col.name,
          t.priority,
          t.assignee?.name || t.assignee?.email || "Unassigned",
          t.creator?.name || t.creator?.email || "",
          t.estimate !== null ? String(t.estimate) : "",
          t.dueDate ? t.dueDate.slice(0, 10) : "",
          String(doneSubs),
          String(t.subtasks.length),
          String(t.comments.length),
          t.labels.map((l) => l.name).join("; "),
        ]);
      }
    }
    const csv = rows.map((r) => r.map(escapeCsvCell).join(",")).join("\n");
    downloadTextFile(
      `${project.key.toLowerCase()}-tasks.csv`,
      csv,
      "text/csv;charset=utf-8;"
    );
    toast.success("Exported tasks to CSV");
  }

  function handleExportJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      project: {
        id: project.id,
        key: project.key,
        name: project.name,
        description: project.description,
      },
      stats: projectStats,
      columns: filteredColumns.map((col) => ({
        id: col.id,
        name: col.name,
        category: col.category,
        tasks: col.tasks.map((t) => ({
          key: `${project.key}-${t.number}`,
          title: t.title,
          description: t.description,
          priority: t.priority,
          estimate: t.estimate,
          dueDate: t.dueDate,
          assignee: t.assignee?.name || t.assignee?.email || null,
          creator: t.creator?.name || t.creator?.email || null,
          labels: t.labels.map((l) => l.name),
          subtasks: t.subtasks.map((s) => ({
            title: s.title,
            completed: s.completed,
          })),
          commentsCount: t.comments.length,
        })),
      })),
    };
    downloadTextFile(
      `${project.key.toLowerCase()}-tasks.json`,
      JSON.stringify(payload, null, 2),
      "application/json;charset=utf-8;"
    );
    toast.success("Exported project to JSON");
  }

  return (
    <div className="flex h-full flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <span
              className="animate-pulse-ring h-3 w-3 rounded-full"
              style={{ backgroundColor: project.color }}
            />
            <h1 className="text-2xl font-bold tracking-tight">{project.name}</h1>
            <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
              {project.key}
            </span>
          </div>
          {project.description && (
            <p className="mt-1 text-sm text-muted-foreground">
              {project.description}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border bg-muted/40 p-0.5">
            <Button
              type="button"
              size="sm"
              variant={viewMode === "board" ? "secondary" : "ghost"}
              className="h-7 px-2.5 text-xs"
              onClick={() => setViewMode("board")}
            >
              <Kanban className="h-3.5 w-3.5" />
              Board
            </Button>
            <Button
              type="button"
              size="sm"
              variant={viewMode === "list" ? "secondary" : "ghost"}
              className="h-7 px-2.5 text-xs"
              onClick={() => setViewMode("list")}
            >
              <List className="h-3.5 w-3.5" />
              List
            </Button>
            <Button
              type="button"
              size="sm"
              variant={viewMode === "calendar" ? "secondary" : "ghost"}
              className="h-7 px-2.5 text-xs"
              onClick={() => setViewMode("calendar")}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Calendar
            </Button>
          </div>

          <SprintManagerDialog
            projectId={project.id}
            sprints={sprints}
            columns={columns}
            canManage={canManage}
          />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label="Export project tasks"
              >
                <Download className="h-4 w-4" />
                Export
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={handleExportCsv}>
                <FileSpreadsheet className="h-4 w-4" />
                <span>Export as CSV</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleExportJson}>
                <FileJson className="h-4 w-4" />
                <span>Export as JSON</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {canManage && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setProjName(project.name);
                setProjDesc(project.description ?? "");
                setProjColor(project.color);
                setProjectModalOpen(true);
              }}
              aria-label="Project settings"
            >
              <Settings2 className="h-4 w-4" />
            </Button>
          )}

          <Button variant="outline" size="sm" onClick={openNewColumnModal}>
            <Plus className="h-4 w-4" />
            Add column
          </Button>
          {columns[0] && (
            <Button
              size="sm"
              className="transition-transform duration-150 hover:scale-[1.03] active:scale-[0.98]"
              onClick={() => setCreateTaskColId(columns[0].id)}
            >
              <Plus className="h-4 w-4" />
              New task
            </Button>
          )}
        </div>
      </div>

      {/* Active Sprint Banner */}
      {activeSprint && (
        <div className="animate-fade-down flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/40 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="animate-pulse-ring h-2 w-2 rounded-full bg-primary" />
            <span className="font-semibold text-foreground">
              Active sprint: {activeSprint.name}
            </span>
            {activeSprint.goal && (
              <span className="text-muted-foreground">· {activeSprint.goal}</span>
            )}
          </div>
          <Button
            type="button"
            variant={filters.sprintId === activeSprint.id ? "secondary" : "ghost"}
            size="sm"
            className="h-6 px-2 text-xs"
            onClick={() =>
              setFilters((prev) => ({
                ...prev,
                sprintId:
                  prev.sprintId === activeSprint.id ? "ALL" : activeSprint.id,
              }))
            }
          >
            {filters.sprintId === activeSprint.id
              ? "Show all tasks"
              : "Filter to active sprint"}
          </Button>
        </div>
      )}

      {/* Project summary strip */}
      <div className="animate-fade-up glass-surface flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border px-4 py-2.5 text-xs shadow-xs">
        <div className="flex min-w-[160px] flex-1 items-center gap-2.5">
          <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-muted">
            <div
              className="animate-bar-grow relative h-full rounded-full transition-all duration-500"
              style={{
                width: `${projectStats.pct}%`,
                backgroundColor: project.color,
              }}
            >
              <span className="animate-shimmer absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
            </div>
          </div>
          <span className="shrink-0 font-semibold">{projectStats.pct}%</span>
        </div>
        <span className="text-muted-foreground">
          <strong className="text-foreground">{projectStats.done}</strong>/
          {projectStats.total} tasks done
        </span>
        {projectStats.totalPoints > 0 && (
          <span className="text-muted-foreground">
            <strong className="text-foreground">{projectStats.donePoints}</strong>/
            {projectStats.totalPoints} pts
          </span>
        )}
        <span className="text-muted-foreground">
          <strong className="text-foreground">{projectStats.unassigned}</strong>{" "}
          unassigned
        </span>
        {projectStats.overdue > 0 && (
          <span className="font-medium text-destructive">
            {projectStats.overdue} overdue
          </span>
        )}
      </div>

      <FilterBar
        filters={filters}
        currentUserId={currentUserId}
        totalVisible={totalVisibleTasks}
        totalAll={projectStats.total}
        onChange={setFilters}
        members={members}
        labels={labels}
        sprints={sprints}
      />

      {viewMode === "list" ? (
        <div key="list" className="animate-fade-up">
          <ListView
            projectId={project.id}
            columns={filteredColumns}
            sprints={sprints}
            members={members}
            canBulkDelete={canManage}
            projectKey={project.key}
            onSelectTask={(t) => openTaskDetail(t.id)}
            onAddTask={(colId) => setCreateTaskColId(colId)}
          />
        </div>
      ) : viewMode === "calendar" ? (
        <div key="calendar" className="animate-fade-up">
          <CalendarView
            columns={filteredColumns}
            projectKey={project.key}
            onSelectTask={(t) => openTaskDetail(t.id)}
          />
        </div>
      ) : (
        <div key="board" className="animate-fade-in flex flex-1 flex-col gap-3">
          {hasActiveFilters && (
            <p className="text-xs text-muted-foreground">
              Reset filters and sorting to reorder cards and columns via drag-and-drop.
            </p>
          )}

          <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={filteredColumns.map((c) => c.id)}
              strategy={horizontalListSortingStrategy}
            >
              <div className="flex flex-1 gap-4 overflow-x-auto pb-4">
                {filteredColumns.map((column, idx) => (
                  <BoardColumn
                    key={column.id}
                    column={column}
                    columnIndex={idx}
                    projectKey={project.key}
                    canManageColumns={canManage}
                    isDragDisabled={hasActiveFilters}
                    onAddTask={(colId) => setCreateTaskColId(colId)}
                    onSelectTask={(t) => openTaskDetail(t.id)}
                    onEditColumn={openEditColumnModal}
                    onDeleteColumn={handleDeleteColumn}
                  />
                ))}
              </div>
            </SortableContext>

            <DragOverlay>
              {activeTask ? (
                <TaskCard
                  task={activeTask}
                  projectKey={project.key}
                  isDoneColumn={false}
                  isOverlay
                />
              ) : null}
            </DragOverlay>
          </DndContext>
        </div>
      )}

      {/* Quick Create Task Dialog */}
      <Dialog
        open={Boolean(createTaskColId)}
        onOpenChange={(open) => !open && setCreateTaskColId(null)}
      >
        <DialogContent>
          <form onSubmit={handleCreateTask} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Create task</DialogTitle>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label htmlFor="new-task-title">Title</Label>
              <Input
                id="new-task-title"
                placeholder="Implement OAuth callback validation"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-task-desc">Description (optional)</Label>
              <Textarea
                id="new-task-desc"
                rows={3}
                placeholder="Markdown supported..."
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Priority</Label>
                <Select
                  value={newPriority}
                  onValueChange={(v) => setNewPriority(v as PriorityValue)}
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
                <Select value={newAssignee} onValueChange={setNewAssignee}>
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
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Estimate (points)</Label>
                <Select value={newEstimate} onValueChange={setNewEstimate}>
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
                <Label htmlFor="new-task-due">Due date (optional)</Label>
                <Input
                  id="new-task-due"
                  type="date"
                  value={newDueDate}
                  onChange={(e) => setNewDueDate(e.target.value)}
                />
              </div>
            </div>
            {sprints.length > 0 && (
              <div className="space-y-1.5">
                <Label>Sprint</Label>
                <Select value={newSprintId} onValueChange={setNewSprintId}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="BACKLOG">Backlog (no sprint)</SelectItem>
                    {sprints
                      .filter((s) => s.status !== "COMPLETED")
                      .map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.name}
                          {s.status === "ACTIVE" ? " (Active)" : ""}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {labels.length > 0 && (
              <div className="space-y-1.5">
                <Label>Labels</Label>
                <div className="flex flex-wrap gap-1.5">
                  {labels.map((label) => {
                    const selected = newLabelIds.includes(label.id);
                    return (
                      <button
                        key={label.id}
                        type="button"
                        onClick={() => toggleNewLabel(label.id)}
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
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateTaskColId(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={creatingTask}>
                {creatingTask && <Loader2 className="h-4 w-4 animate-spin" />}
                Create task
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Column Create/Edit Dialog */}
      <Dialog open={columnModalOpen} onOpenChange={setColumnModalOpen}>
        <DialogContent>
          <form onSubmit={handleSaveColumn} className="space-y-4">
            <DialogHeader>
              <DialogTitle>
                {editingColumn ? "Edit column" : "Add column"}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label htmlFor="col-name">Column name</Label>
              <Input
                id="col-name"
                placeholder="In Review"
                value={colName}
                onChange={(e) => setColName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Status category (for dashboard metrics)</Label>
              <Select
                value={colCategory}
                onValueChange={(v) => setColCategory(v as ColumnCategoryValue)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODO">Todo</SelectItem>
                  <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                  <SelectItem value="DONE">Done</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setColumnModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingColumn}>
                {savingColumn && <Loader2 className="h-4 w-4 animate-spin" />}
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Project Settings Dialog */}
      <Dialog open={projectModalOpen} onOpenChange={setProjectModalOpen}>
        <DialogContent>
          <form onSubmit={handleUpdateProject} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Project Settings</DialogTitle>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label htmlFor="edit-proj-name">Project name</Label>
              <Input
                id="edit-proj-name"
                value={projName}
                onChange={(e) => setProjName(e.target.value)}
                required
                minLength={2}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-proj-desc">Description</Label>
              <Textarea
                id="edit-proj-desc"
                rows={3}
                value={projDesc}
                onChange={(e) => setProjDesc(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Color</Label>
              <div className="flex flex-wrap gap-2">
                {PROJECT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setProjColor(c)}
                    className={`h-6 w-6 rounded-full cursor-pointer ${
                      projColor === c
                        ? "ring-2 ring-ring ring-offset-2 ring-offset-background"
                        : ""
                    }`}
                    style={{ backgroundColor: c }}
                    aria-label={`Select color ${c}`}
                  />
                ))}
              </div>
            </div>
            <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleDeleteProject}
              >
                Delete project
              </Button>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setProjectModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={savingProject}>
                  {savingProject && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save changes
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <TaskDetailSheet
        key={selectedTask?.id ?? "closed"}
        task={selectedTask}
        projectKey={project.key}
        columns={columns}
        sprints={sprints}
        projectTasks={allProjectTasks}
        members={members}
        labels={labels}
        currentUserId={currentUserId}
        canDeleteAny={canManage}
        onClose={closeTaskDetail}
        onOpenTask={openTaskDetail}
        onTaskUpdated={handleTaskUpdated}
        onTaskDeleted={handleTaskDeleted}
      />
    </div>
  );
}
