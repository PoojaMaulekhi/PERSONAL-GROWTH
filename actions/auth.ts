"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { signIn, signOut } from "@/lib/auth";
import { requireUser } from "@/lib/auth-guard";
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from "@/lib/validators";
import { ActionResult, fail, ok } from "@/lib/action-result";

export async function registerAction(
  input: unknown
): Promise<ActionResult<{ email: string }>> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid input");
  }

  const { name, email, password } = parsed.data;

  try {
    const existing = await db.user.findUnique({ where: { email } });
    if (existing) {
      return fail("An account with this email already exists.");
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await db.user.create({
      data: {
        name,
        email,
        passwordHash,
      },
    });

    await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    return ok({ email });
  } catch (error) {
    const errType = (error as { type?: string; name?: string } | null)?.type;
    const errName = (error as { name?: string } | null)?.name;
    if (
      error instanceof AuthError ||
      errType === "CredentialsSignin" ||
      errName === "CredentialsSignin" ||
      errName === "AuthError"
    ) {
      return fail("Account created, but automatic sign-in failed. Please log in.");
    }
    return fail(error);
  }
}

export async function loginAction(
  input: unknown
): Promise<ActionResult<undefined>> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid credentials");
  }

  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirect: false,
    });
    return ok();
  } catch (error) {
    const errType = (error as { type?: string } | null)?.type;
    const errName = (error as { name?: string } | null)?.name;
    if (
      error instanceof AuthError ||
      errType === "CredentialsSignin" ||
      errType === "CallbackRouteError" ||
      errName === "CredentialsSignin" ||
      errName === "AuthError"
    ) {
      return fail("Invalid email or password.");
    }
    console.error("[loginAction] unexpected error:", error);
    return fail(error);
  }
}

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}

export async function updateProfileAction(
  input: unknown
): Promise<ActionResult<{ name: string }>> {
  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid name");
  }

  try {
    const user = await requireUser();
    const updated = await db.user.update({
      where: { id: user.id },
      data: { name: parsed.data.name },
    });
    revalidatePath("/");
    return ok({ name: updated.name ?? parsed.data.name });
  } catch (error) {
    return fail(error);
  }
}

export async function changePasswordAction(
  input: unknown
): Promise<ActionResult<undefined>> {
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid password data");
  }

  try {
    const sessionUser = await requireUser();
    const user = await db.user.findUnique({
      where: { id: sessionUser.id },
      select: { id: true, passwordHash: true },
    });
    if (!user?.passwordHash) {
      return fail("Password login is not configured for this OAuth account.");
    }

    const matches = await bcrypt.compare(
      parsed.data.currentPassword,
      user.passwordHash
    );
    if (!matches) {
      return fail("Current password is incorrect.");
    }

    const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
    await db.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    return ok();
  } catch (error) {
    return fail(error);
  }
}
