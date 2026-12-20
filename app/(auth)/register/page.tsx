import { getOAuthAvailability } from "@/lib/auth";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { callbackUrl } = await searchParams;
  const oauth = getOAuthAvailability();

  return (
    <AuthShell>
      <AuthForm mode="register" callbackUrl={callbackUrl || "/"} oauth={oauth} />
    </AuthShell>
  );
}
