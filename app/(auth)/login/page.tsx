import { getOAuthAvailability } from "@/lib/auth";
import { AuthShowcase } from "@/components/auth/auth-showcase";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { callbackUrl } = await searchParams;
  const oauth = getOAuthAvailability();

  return (
    <AuthShowcase mode="login" callbackUrl={callbackUrl || "/"} oauth={oauth} />
  );
}
