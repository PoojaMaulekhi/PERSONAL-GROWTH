"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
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
import { CalendarDays, LayoutGrid, List, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  createColumnAction,
  deleteColumnAction,
  reorderColumnsAction,
  updateColumnAction,
} from "@/actions/column";
import { createTaskAction, moveTaskAction } from "@/actions/task";
import {
  BoardColumn as BoardColumnType,
  BoardLabel,
  BoardTask,
  BoardUser,
  ColumnCategoryValue,
  PriorityValue,
} from "@/lib/board-types";
import { Button } from "@/components/ui/button";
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
import { BoardFilters, FilterBar } from "@/components/board/filter-bar";
import { TaskCard } from "@/components/board/task-card";
import { TaskListView } from "@/components/board/task-list-view";
import { TaskCalendarView } from "@/components/board/task-calendar-view";
import { TaskDetailSheet } from "@/components/task/task-detail-sheet";
import { cn } from "@/lib/utils";

interface KanbanBoardProps {
  project: {
    id: string;
    name: string;
    key: string;
    description: string | null;
    color: string;
  };
  initialColumns: BoardColumnType[];
  members: BoardUser[];
  labels: BoardLabel[];
  currentUserId: string;
  currentRole: "OWNER" | "ADMIN" | "MEMBER";
}

export function KanbanBoard({
  project,
  initialColumns,
  members,
  labels,
  currentUserId,
  currentRole,
}: KanbanBoardProps) {
  const router = useRouter();
  const [columns, setColumns] = React.useState<BoardColumnType[]>(initialColumns);
  const [prevInitialColumns, setPrevInitialColumns] =
    React.useState<BoardColumnType[]>(initialColumns);
  if (prevInitialColumns !== initialColumns) {
    setPrevInitialColumns(initialColumns);
    setColumns(initialColumns);
  }
  const [filters, setFilters] = React.useState<BoardFilters>({
    search: "",
    assigneeId: "ALL",
    priority: "ALL",
    labelId: "ALL",
  });

  const [activeTask, setActiveTask] = React.useState<BoardTask | null>(null);
  const [selectedTaskId, setSelectedTaskId] = React.useState<string | null>(null);
  const [viewMode, setViewMode] = React.useState<"board" | "list" | "calendar">("board");

  // Quick create task modal
  const [createTaskColId, setCreateTaskColId] = React.useState<string | null>(null);
  const [newTitle, setNewTitle] = React.useState("");
  const [newDesc, setNewDesc] = React.useState("");
  const [newPriority, setNewPriority] = React.useState<PriorityValue>("MEDIUM");
  const [newAssignee, setNewAssignee] = React.useState<string>("UNASSIGNED");
  const [creatingTask, setCreatingTask] = React.useState(false);

  // Column create/edit modal
  const [columnModalOpen, setColumnModalOpen] = React.useState(false);
  const [editingColumn, setEditingColumn] = React.useState<BoardColumnType | null>(null);
  const [colName, setColName] = React.useState("");
  const [colCategory, setColCategory] = React.useState<ColumnCategoryValue>("TODO");
  const [savingColumn, setSavingColumn] = React.useState(false);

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
    filters.labelId !== "ALL";

  const filteredColumns = React.useMemo(() => {
    if (!hasActiveFilters) return columns;
    const query = filters.search.trim().toLowerCase();
    return columns.map((col) => ({
      ...col,
      tasks: col.tasks.filter((task) => {
        if (query) {
          const key = `${project.key}-${task.number}`.toLowerCase();
          if (!task.title.toLowerCase().includes(query) && !key.includes(query)) {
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
        return true;
      }),
    }));
  }, [columns, filters, hasActiveFilters, project.key]);

  const selectedTask = React.useMemo(() => {
    if (!selectedTaskId) return null;
    for (const col of columns) {
      const found = col.tasks.find((t) => t.id === selectedTaskId);
      if (found) return found;
    }
    return null;
  }, [columns, selectedTaskId]);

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
        title: newTitle,
        description: newDesc || undefined,
        priority: newPriority,
        assigneeId: newAssignee === "UNASSIGNED" ? null : newAssignee,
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
      router.refresh();
    } finally {
      setCreatingTask(false);
    }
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

  const canManageColumns = currentRole === "OWNER" || currentRole === "ADMIN";

  return (
    <div className="flex h-full flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span
              className="h-3 w-3 rounded-full"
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
          <div className="flex items-center rounded-lg border bg-muted/40 p-0.5">
            {(
              [
                { id: "board", label: "Board", icon: LayoutGrid },
                { id: "list", label: "List", icon: List },
                { id: "calendar", label: "Calendar", icon: CalendarDays },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewMode(tab.id)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                    viewMode === tab.id
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
          <Button variant="outline" size="sm" onClick={openNewColumnModal}>
            <Plus className="h-4 w-4" />
            Add column
          </Button>
          {columns[0] && (
            <Button size="sm" onClick={() => setCreateTaskColId(columns[0].id)}>
              <Plus className="h-4 w-4" />
              New task
            </Button>
          )}
        </div>
      </div>

      <FilterBar
        filters={filters}
        onChange={setFilters}
        members={members}
        labels={labels}
      />

      {hasActiveFilters && viewMode === "board" && (
        <p className="text-xs text-muted-foreground">
          Clear filters to reorder cards and columns via drag-and-drop.
        </p>
      )}

      {viewMode === "list" && (
        <TaskListView
          columns={filteredColumns}
          projectKey={project.key}
          onSelectTask={(t) => setSelectedTaskId(t.id)}
        />
      )}

      {viewMode === "calendar" && (
        <TaskCalendarView
          columns={filteredColumns}
          projectKey={project.key}
          onSelectTask={(t) => setSelectedTaskId(t.id)}
        />
      )}

      {viewMode === "board" && (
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
              {filteredColumns.map((column) => (
                <BoardColumn
                  key={column.id}
                  column={column}
                  projectKey={project.key}
                  canManageColumns={canManageColumns}
                  isDragDisabled={hasActiveFilters}
                  onAddTask={(colId) => setCreateTaskColId(colId)}
                  onSelectTask={(t) => setSelectedTaskId(t.id)}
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

      <TaskDetailSheet
        key={selectedTask?.id ?? "closed"}
        task={selectedTask}
        projectKey={project.key}
        columns={columns}
        members={members}
        labels={labels}
        currentUserId={currentUserId}
        canDeleteAny={canManageColumns}
        onClose={() => setSelectedTaskId(null)}
        onTaskUpdated={handleTaskUpdated}
        onTaskDeleted={handleTaskDeleted}
      />
    </div>
  );
}
