import { NextResponse } from "next/server";
import { requireWorkspaceBySlug } from "@/lib/auth-guard";
import { db } from "@/lib/db";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const ctx = await requireWorkspaceBySlug(slug);
    if (!ctx) {
      return NextResponse.json(
        { error: "Workspace not found or access denied." },
        { status: 404 }
      );
    }

    const [members, labels, projects, activities] = await Promise.all([
      db.member.findMany({
        where: { workspaceId: ctx.workspace.id },
        select: {
          role: true,
          createdAt: true,
          user: {
            select: { id: true, name: true, email: true },
          },
        },
        orderBy: { createdAt: "asc" },
      }),
      db.label.findMany({
        where: { workspaceId: ctx.workspace.id },
        select: { id: true, name: true, color: true, createdAt: true },
        orderBy: { name: "asc" },
      }),
      db.project.findMany({
        where: { workspaceId: ctx.workspace.id },
        orderBy: { createdAt: "asc" },
        include: {
          sprints: {
            orderBy: { createdAt: "asc" },
            select: {
              id: true,
              name: true,
              goal: true,
              status: true,
              startDate: true,
              endDate: true,
            },
          },
          columns: {
            orderBy: { order: "asc" },
            include: {
              tasks: {
                orderBy: { order: "asc" },
                include: {
                  assignee: { select: { id: true, name: true, email: true } },
                  creator: { select: { id: true, name: true, email: true } },
                  labels: { select: { id: true, name: true, color: true } },
                  subtasks: {
                    orderBy: { order: "asc" },
                    select: {
                      id: true,
                      title: true,
                      completed: true,
                      order: true,
                      createdAt: true,
                    },
                  },
                  attachments: {
                    orderBy: { createdAt: "asc" },
                    select: {
                      id: true,
                      name: true,
                      url: true,
                      mimeType: true,
                      size: true,
                      createdAt: true,
                    },
                  },
                  blockedBy: {
                    select: { blockerId: true },
                  },
                  comments: {
                    orderBy: { createdAt: "asc" },
                    select: {
                      id: true,
                      content: true,
                      createdAt: true,
                      author: { select: { id: true, name: true, email: true } },
                    },
                  },
                },
              },
            },
          },
        },
      }),
      db.activity.findMany({
        where: { workspaceId: ctx.workspace.id },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          type: true,
          metadata: true,
          createdAt: true,
          projectId: true,
          taskId: true,
          actor: { select: { id: true, name: true, email: true } },
        },
      }),
    ]);

    const payload = {
      exportedAt: new Date().toISOString(),
      schemaVersion: 1,
      workspace: {
        id: ctx.workspace.id,
        name: ctx.workspace.name,
        slug: ctx.workspace.slug,
        createdAt: ctx.workspace.createdAt,
        updatedAt: ctx.workspace.updatedAt,
      },
      summary: {
        memberCount: members.length,
        labelCount: labels.length,
        projectCount: projects.length,
        taskCount: projects.reduce(
          (sum, p) => sum + p.columns.reduce((cs, c) => cs + c.tasks.length, 0),
          0
        ),
        activityCount: activities.length,
      },
      members,
      labels,
      projects,
      activities,
    };

    const safeSlug = ctx.workspace.slug.replace(/[^a-z0-9-]/gi, "-");
    const dateStamp = new Date().toISOString().slice(0, 10);

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeSlug}-export-${dateStamp}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Export failed";
    const status = message.startsWith("Unauthorized") ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
