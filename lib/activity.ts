import { ActivityType, Prisma } from "@prisma/client";
import { db } from "@/lib/db";

interface LogActivityInput {
  type: ActivityType;
  workspaceId: string;
  actorId: string;
  projectId?: string;
  taskId?: string;
  metadata?: Prisma.InputJsonValue;
}

export async function logActivity(input: LogActivityInput) {
  await db.activity.create({
    data: {
      type: input.type,
      workspaceId: input.workspaceId,
      actorId: input.actorId,
      projectId: input.projectId,
      taskId: input.taskId,
      metadata: input.metadata,
    },
  });
}
