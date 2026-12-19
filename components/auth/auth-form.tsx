"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { toast } from "sonner";
import { Loader2, Layers, Eye, EyeOff } from "lucide-react";
import { loginAction, registerAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface AuthFormProps {
  mode: "login" | "register";
  callbackUrl?: string;
  oauth: {
    google: boolean;
    github: boolean;
  };
}

export function AuthForm({ mode, callbackUrl = "/", oauth }: AuthFormProps) {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  const isRegister = mode === "register";
  const hasOAuth = oauth.google || oauth.github;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = isRegister
        ? await registerAction({ name, email, password })
        : await loginAction({ email, password });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      toast.success(isRegister ? "Account created!" : "Welcome back!");
      router.push(callbackUrl);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  async function handleOAuth(provider: "google" | "github") {
    setLoading(true);
    await signIn(provider, { callbackUrl });
  }

  return (
    <Card className="w-full max-w-md border-border/70">
      <CardHeader className="space-y-2 text-center">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Layers className="h-5 w-5" />
        </div>
        <CardTitle className="text-xl">
          {isRegister ? "Create your TaskFlow account" : "Sign in to TaskFlow"}
        </CardTitle>
        <CardDescription>
          {isRegister
            ? "Start managing projects and sprints in seconds."
            : "Enter your credentials to access your workspaces."}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {hasOAuth && (
          <>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {oauth.google && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={loading}
                  onClick={() => handleOAuth("google")}
                >
                  Continue with Google
                </Button>
              )}
              {oauth.github && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={loading}
                  onClick={() => handleOAuth("github")}
                >
                  Continue with GitHub
                </Button>
              )}
            </div>
            <div className="relative flex items-center text-xs uppercase text-muted-foreground">
              <span className="w-full border-t" />
              <span className="bg-card px-2">or</span>
              <span className="w-full border-t" />
            </div>
          </>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {isRegister && (
            <div className="space-y-1.5">
              <Label htmlFor="name">Full Name</Label>
              <Input
                id="name"
                placeholder="Alex Rivera"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="alex@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={isRegister ? 8 : 1}
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {isRegister ? "Create account" : "Sign in"}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="justify-center text-sm text-muted-foreground">
        {isRegister ? (
          <span>
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-primary hover:underline">
              Sign in
            </Link>
          </span>
        ) : (
          <span>
            Don&apos;t have an account?{" "}
            <Link href="/register" className="font-medium text-primary hover:underline">
              Create one
            </Link>
          </span>
        )}
      </CardFooter>
    </Card>
  );
}
