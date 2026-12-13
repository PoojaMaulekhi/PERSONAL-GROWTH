import { getOAuthAvailability } from "@/lib/auth";
import { AuthForm } from "@/components/auth/auth-form";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { callbackUrl } = await searchParams;
  const oauth = getOAuthAvailability();

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <AuthForm mode="register" callbackUrl={callbackUrl || "/"} oauth={oauth} />
    </main>
  );
}
