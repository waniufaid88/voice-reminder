"use client";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";
import { ArrowLeft, Eye, EyeOff, User, Mail, Lock, UserPlus } from "lucide-react";

import { registerSchema, RegisterInput } from "@/lib/validations/auth";
import { registerAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  AuthBrandLogo,
  AUTH_BACK_BUTTON_CLASS,
  AUTH_INPUT_CLASS,
  AUTH_LABEL_CLASS,
} from "@/components/AuthBrandLogo";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/components/ui/form";

function RegisterForm() {
  const searchParams = useSearchParams();
  const redirectUrl = searchParams.get("redirect") || "/";
  const initialEmail = searchParams.get("email") || "";

  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const loginHref =
    redirectUrl && redirectUrl !== "/"
      ? `/login?redirect=${encodeURIComponent(redirectUrl)}`
      : "/login";

  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: initialEmail,
      password: "",
    },
  });

  async function onSubmit(values: RegisterInput) {
    setIsLoading(true);

    const formData = new FormData();
    formData.append("name", values.name);
    formData.append("email", values.email);
    formData.append("password", values.password);

    const result = await registerAction(formData);

    if (!result.success) {
      toast.error(result.error || "Failed to create account.");
      setIsLoading(false);
    } else {
      toast.success("Account created! Welcome, " + (result.user?.name || "") + "!");
      window.location.href = redirectUrl;
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-between bg-slate-50 px-6 py-10 text-zinc-900 dark:bg-[#08141c] dark:text-white transition-colors">
      {/* Top-left Back Pill Button */}
      <Link
        href={loginHref}
        className={`absolute top-4 left-4 sm:top-6 sm:left-6 z-20 ${AUTH_BACK_BUTTON_CLASS}`}
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back</span>
      </Link>

      {/* Top-right Theme Toggle */}
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20">
        <ThemeToggle />
      </div>

      {/* Register Form View matching Sign In */}
      <div className="flex w-full max-w-sm flex-1 flex-col justify-center py-6 pt-12 sm:pt-6 animate-in fade-in slide-in-from-bottom-2">
        <div className="mb-6">
          <div className="flex flex-col items-center text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#238ca3] to-[#176577] text-white shadow-[0_8px_24px_rgba(29,122,143,0.45)] ring-1 ring-white/20">
              <UserPlus className="h-7 w-7 stroke-[2]" />
            </div>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
              Create an account
            </h1>
            <p className="mt-1 text-xs text-zinc-500 dark:text-slate-400">
              Capture, organize, and listen to your thoughts seamlessly
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200/90 bg-white p-6 shadow-xl dark:border-white/[0.08] dark:bg-[#0e1f29]">
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="space-y-4"
            >
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className={AUTH_LABEL_CLASS}>
                      Full Name
                    </FormLabel>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-slate-400" />
                      <FormControl>
                        <Input
                          type="text"
                          placeholder="Enter your name"
                          autoComplete="name"
                          disabled={isLoading}
                          className={AUTH_INPUT_CLASS}
                          {...field}
                        />
                      </FormControl>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className={AUTH_LABEL_CLASS}>
                      Email Address
                    </FormLabel>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-slate-400" />
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="you@example.com"
                          autoComplete="email"
                          disabled={isLoading}
                          className={AUTH_INPUT_CLASS}
                          {...field}
                        />
                      </FormControl>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className={AUTH_LABEL_CLASS}>
                      Password
                    </FormLabel>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-slate-400" />
                      <FormControl>
                        <Input
                          type={showPassword ? "text" : "password"}
                          placeholder="At least 6 characters"
                          autoComplete="new-password"
                          disabled={isLoading}
                          className={`${AUTH_INPUT_CLASS} pr-10`}
                          {...field}
                        />
                      </FormControl>
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:text-slate-400 dark:hover:text-zinc-200 transition-colors cursor-pointer"
                        tabIndex={-1}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button
                type="submit"
                disabled={isLoading}
                className="w-full h-11 rounded-xl bg-[#1d7a8f] hover:bg-[#196b7e] text-white text-sm font-semibold shadow-lg shadow-[#1d7a8f]/20 cursor-pointer"
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <svg
                      className="h-4 w-4 animate-spin"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                      />
                    </svg>
                    Creating account...
                  </span>
                ) : (
                  "Create Account"
                )}
              </Button>
            </form>
          </Form>

          <div className="mt-6 flex items-center gap-3 text-xs text-zinc-500 dark:text-slate-400">
            <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#1d7a8f]/45" />
            <span className="shrink-0">
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-bold text-[#1d7a8f] hover:underline dark:text-[#3eb5cd]"
              >
                Sign in
              </Link>
            </span>
            <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#1d7a8f]/45" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-[#08141c]">
          <span className="text-sm text-zinc-500 dark:text-slate-400">Loading...</span>
        </div>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}
