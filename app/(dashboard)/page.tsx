import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { OnboardingWorkspace } from "@/components/settings/onboarding-workspace";

export default async function DashboardRootPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const membership = await db.member.findFirst({
    where: { userId: session.user.id },
    orderBy: { createdAt: "asc" },
    include: { workspace: { select: { slug: true } } },
  });

  if (membership) {
    redirect(`/${membership.workspace.slug}`);
  }

  return <OnboardingWorkspace userEmail={session.user.email ?? ""} />;
}
