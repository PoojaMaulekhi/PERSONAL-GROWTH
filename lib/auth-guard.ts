import { Role } from "@prisma/client";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Unauthorized: Please sign in.");
  }
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, image: true },
  });
  if (!user) {
    throw new Error("Unauthorized: User account not found.");
  }
  return user;
}

export async function requireWorkspaceRole(
  workspaceId: string,
  allowedRoles: Role[] = ["OWNER", "ADMIN", "MEMBER"]
) {
  const user = await requireUser();
  const membership = await db.member.findUnique({
    where: {
      userId_workspaceId: {
        userId: user.id,
        workspaceId,
      },
    },
    include: {
      workspace: {
        select: { id: true, name: true, slug: true },
      },
    },
  });

  if (!membership) {
    throw new Error("Forbidden: You are not a member of this workspace.");
  }

  if (!allowedRoles.includes(membership.role)) {
    throw new Error("Forbidden: Insufficient permissions for this action.");
  }

  return { user, membership, workspace: membership.workspace };
}

export async function requireWorkspaceBySlug(
  slug: string,
  allowedRoles: Role[] = ["OWNER", "ADMIN", "MEMBER"]
) {
  const user = await requireUser();
  const workspace = await db.workspace.findUnique({
    where: { slug },
  });
  if (!workspace) {
    return null;
  }

  const membership = await db.member.findUnique({
    where: {
      userId_workspaceId: {
        userId: user.id,
        workspaceId: workspace.id,
      },
    },
  });

  if (!membership || !allowedRoles.includes(membership.role)) {
    return null;
  }

  return { user, membership, workspace };
}
