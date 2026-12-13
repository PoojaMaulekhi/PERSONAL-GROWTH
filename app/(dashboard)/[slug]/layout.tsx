import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { AppShell } from "@/components/layout/app-shell";

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const memberships = await db.member.findMany({
    where: { userId: session.user.id },
    include: {
      workspace: {
        select: { id: true, name: true, slug: true },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  const current = memberships.find((m) => m.workspace.slug === slug);
  if (!current) {
    notFound();
  }

  const [user, projects, tasks] = await Promise.all([
    db.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, name: true, email: true, image: true, passwordHash: true },
    }),
    db.project.findMany({
      where: { workspaceId: current.workspace.id },
      select: { id: true, name: true, key: true, color: true },
      orderBy: { createdAt: "asc" },
    }),
    db.task.findMany({
      where: { project: { workspaceId: current.workspace.id } },
      select: {
        id: true,
        number: true,
        title: true,
        priority: true,
        dueDate: true,
        assigneeId: true,
        updatedAt: true,
        project: { select: { id: true, key: true } },
        column: { select: { name: true, category: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 80,
    }),
  ]);

  if (!user) {
    redirect("/login");
  }

  const workspaces = memberships.map((m) => ({
    id: m.workspace.id,
    name: m.workspace.name,
    slug: m.workspace.slug,
    role: m.role,
  }));

  const quickTasks = tasks.map((t) => ({
    id: t.id,
    number: t.number,
    title: t.title,
    priority: t.priority,
    projectId: t.project.id,
    projectKey: t.project.key,
    columnName: t.column.name,
  }));

  const now = new Date();
  const notifications = tasks
    .filter(
      (t) =>
        t.assigneeId === user.id &&
        t.column.category !== "DONE"
    )
    .map((t) => {
      const isOverdue = Boolean(t.dueDate && t.dueDate < now);
      return {
        id: t.id,
        kind: (isOverdue ? "overdue" : "assigned") as "overdue" | "assigned",
        title: t.title,
        taskKey: `${t.project.key}-${t.number}`,
        projectId: t.project.id,
        taskId: t.id,
        timestamp: (t.dueDate ?? t.updatedAt).toISOString(),
      };
    })
    .slice(0, 10);

  return (
    <AppShell
      user={{
        id: user.id,
        name: user.name,
        email: user.email,
        image: user.image,
        hasPassword: Boolean(user.passwordHash),
      }}
      currentWorkspace={{
        id: current.workspace.id,
        name: current.workspace.name,
        slug: current.workspace.slug,
        role: current.role,
      }}
      workspaces={workspaces}
      projects={projects}
      quickTasks={quickTasks}
      notifications={notifications}
    >
      {children}
    </AppShell>
  );
}
