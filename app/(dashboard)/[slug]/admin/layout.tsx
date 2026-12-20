import Link from "next/link";
import { notFound } from "next/navigation";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { requireWorkspaceBySlug } from "@/lib/auth-guard";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AdminNav } from "@/components/admin/admin-nav";

export default async function AdminLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ctx = await requireWorkspaceBySlug(slug);
  if (!ctx) {
    notFound();
  }

  const role = ctx.membership.role;
  if (role !== "OWNER" && role !== "ADMIN") {
    return (
      <div className="mx-auto flex max-w-lg items-center justify-center py-16">
        <Card className="animate-fade-up w-full text-center">
          <CardHeader className="space-y-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <CardTitle>Admin Access Required</CardTitle>
            <CardDescription>
              You are signed in as a <strong>MEMBER</strong> of{" "}
              <strong>{ctx.workspace.name}</strong>. Only workspace{" "}
              <strong>OWNER</strong> and <strong>ADMIN</strong> accounts can access the Admin Portal.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline">
              <Link href={`/${ctx.workspace.slug}`}>
                <ArrowLeft className="h-4 w-4" />
                Back to Dashboard
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <AdminNav
        workspaceSlug={ctx.workspace.slug}
        workspaceName={ctx.workspace.name}
        role={role}
      />
      {children}
    </div>
  );
}
