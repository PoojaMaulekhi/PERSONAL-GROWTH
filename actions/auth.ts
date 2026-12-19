"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { db } from "@/lib/db";
import { signIn, signOut } from "@/lib/auth";
import { loginSchema, registerSchema } from "@/lib/validators";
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
    if (error instanceof AuthError) {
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
    if (error instanceof AuthError) {
      if (error.type === "CredentialsSignin") {
        return fail("Invalid email or password.");
      }
      return fail(error.cause?.err?.message ?? error.message);
    }
    return fail(error);
  }
}

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}
