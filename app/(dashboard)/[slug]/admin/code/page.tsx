import { notFound } from "next/navigation";
import { requireWorkspaceBySlug } from "@/lib/auth-guard";
import { CodeExplorer } from "@/components/admin/code-explorer";

export default async function AdminCodePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ctx = await requireWorkspaceBySlug(slug, ["OWNER", "ADMIN"]);
  if (!ctx) {
    notFound();
  }

  return <CodeExplorer workspaceSlug={ctx.workspace.slug} />;
}
