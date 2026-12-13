import bcrypt from "bcryptjs";
import { PrismaClient, Priority } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("Password123!", 12);

  const alex = await prisma.user.upsert({
    where: { email: "alex@taskflow.dev" },
    update: {},
    create: {
      name: "Alex Rivera",
      email: "alex@taskflow.dev",
      passwordHash,
    },
  });

  const maya = await prisma.user.upsert({
    where: { email: "maya@taskflow.dev" },
    update: {},
    create: {
      name: "Maya Chen",
      email: "maya@taskflow.dev",
      passwordHash,
    },
  });

  const workspace = await prisma.workspace.upsert({
    where: { slug: "acme-product" },
    update: {},
    create: {
      name: "Acme Product",
      slug: "acme-product",
      members: {
        create: [
          { userId: alex.id, role: "OWNER" },
          { userId: maya.id, role: "ADMIN" },
        ],
      },
      labels: {
        createMany: {
          data: [
            { name: "Bug", color: "#ef4444" },
            { name: "Feature", color: "#6366f1" },
            { name: "Improvement", color: "#10b981" },
            { name: "Docs", color: "#f59e0b" },
          ],
        },
      },
    },
  });

  const existingProject = await prisma.project.findUnique({
    where: { workspaceId_key: { workspaceId: workspace.id, key: "CORE" } },
  });

  if (existingProject) {
    console.log("Seed data already exists.");
    return;
  }

  const labels = await prisma.label.findMany({
    where: { workspaceId: workspace.id },
  });
  const labelByName = new Map(labels.map((l) => [l.name, l.id]));

  const coreProject = await prisma.project.create({
    data: {
      workspaceId: workspace.id,
      name: "Core Platform",
      key: "CORE",
      description: "Authentication, multi-tenant workspaces, and Kanban engine.",
      color: "#6366f1",
    },
  });

  const [todoCol, inProgressCol, doneCol] = await Promise.all([
    prisma.column.create({
      data: { projectId: coreProject.id, name: "Todo", category: "TODO", order: 0 },
    }),
    prisma.column.create({
      data: {
        projectId: coreProject.id,
        name: "In Progress",
        category: "IN_PROGRESS",
        order: 1,
      },
    }),
    prisma.column.create({
      data: { projectId: coreProject.id, name: "Done", category: "DONE", order: 2 },
    }),
  ]);

  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const seedTasks: Array<{
    number: number;
    title: string;
    description: string;
    priority: Priority;
    estimate: number | null;
    columnId: string;
    order: number;
    assigneeId: string | null;
    dueDate: Date | null;
    labelNames: string[];
    subtasks?: Array<{ title: string; completed: boolean }>;
  }> = [
    {
      number: 1,
      title: "Add keyboard accessibility to Kanban cards",
      description:
        "Ensure `KeyboardSensor` works smoothly with `sortableKeyboardCoordinates` across columns.\n\n- Space to pick up\n- Arrow keys to move\n- Enter to open details",
      priority: "HIGH",
      estimate: 3,
      columnId: todoCol.id,
      order: 0,
      assigneeId: maya.id,
      dueDate: nextWeek,
      labelNames: ["Improvement"],
      subtasks: [
        { title: "Wire KeyboardSensor in DndContext", completed: true },
        { title: "Verify Enter opens task detail sheet", completed: false },
      ],
    },
    {
      number: 2,
      title: "Fix timezone offset on overdue badge",
      description: "Compare due dates cleanly against the user's current date.",
      priority: "URGENT",
      estimate: 2,
      columnId: todoCol.id,
      order: 1,
      assigneeId: alex.id,
      dueDate: yesterday,
      labelNames: ["Bug"],
    },
    {
      number: 3,
      title: "Implement token-based workspace invites",
      description:
        "Admins can generate expiring 7-day invite links and assign `ADMIN` or `MEMBER` roles.",
      priority: "MEDIUM",
      estimate: 5,
      columnId: inProgressCol.id,
      order: 0,
      assigneeId: alex.id,
      dueDate: nextWeek,
      labelNames: ["Feature"],
      subtasks: [
        { title: "Create Invite schema & token generator", completed: true },
        { title: "Validate invite email on acceptance", completed: true },
        { title: "Add invite copy/revoke controls", completed: false },
      ],
    },
    {
      number: 4,
      title: "Configure Auth.js v5 with OAuth & Credentials",
      description: "Google, GitHub, and email/password authentication backed by Prisma.",
      priority: "HIGH",
      estimate: 5,
      columnId: doneCol.id,
      order: 0,
      assigneeId: maya.id,
      dueDate: null,
      labelNames: ["Feature", "Docs"],
    },
  ];

  for (const t of seedTasks) {
    const created = await prisma.task.create({
      data: {
        projectId: coreProject.id,
        columnId: t.columnId,
        creatorId: alex.id,
        assigneeId: t.assigneeId,
        number: t.number,
        title: t.title,
        description: t.description,
        priority: t.priority,
        estimate: t.estimate,
        order: t.order,
        dueDate: t.dueDate,
        subtasks: t.subtasks?.length
          ? {
              createMany: {
                data: t.subtasks.map((s, idx) => ({
                  title: s.title,
                  completed: s.completed,
                  order: idx,
                })),
              },
            }
          : undefined,
        labels: {
          connect: t.labelNames
            .map((name) => labelByName.get(name))
            .filter((id): id is string => Boolean(id))
            .map((id) => ({ id })),
        },
      },
    });

    if (t.number === 3) {
      await prisma.comment.create({
        data: {
          taskId: created.id,
          authorId: maya.id,
          content: "Verified invite link revocation and email validation on accept.",
        },
      });
    }
  }

  await prisma.activity.createMany({
    data: [
      {
        type: "WORKSPACE_CREATED",
        workspaceId: workspace.id,
        actorId: alex.id,
        metadata: { workspaceName: workspace.name },
      },
      {
        type: "PROJECT_CREATED",
        workspaceId: workspace.id,
        projectId: coreProject.id,
        actorId: alex.id,
        metadata: { projectName: coreProject.name, projectKey: coreProject.key },
      },
      {
        type: "TASK_CREATED",
        workspaceId: workspace.id,
        projectId: coreProject.id,
        actorId: maya.id,
        metadata: { key: "CORE-1", title: "Add keyboard accessibility to Kanban cards" },
      },
    ],
  });

  console.log("Seed completed! Demo login: alex@taskflow.dev / Password123!");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
