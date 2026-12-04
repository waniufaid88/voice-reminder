"use client";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";
import { Eye, EyeOff, User, Mail, Lock, UserPlus } from "lucide-react";

import { registerSchema, RegisterInput } from "@/lib/validations/auth";
import { registerAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/components/ui/form";

const PILL_INPUT_CLASS =
  "h-11 rounded-full border-zinc-300/90 bg-zinc-50/90 pl-11 pr-4 text-sm text-zinc-900 placeholder:text-zinc-400 focus-visible:border-[#1d7a8f] focus-visible:ring-2 focus-visible:ring-[#1d7a8f]/25 dark:border-white/[0.14] dark:bg-[#0d1c25]/85 dark:text-white dark:placeholder:text-slate-400/75 dark:focus-visible:border-[#2ba4be] dark:focus-visible:ring-[#1d7a8f]/30";

function RegisterForm() {
  const searchParams = useSearchParams();
  const redirectUrl = searchParams.get("redirect") || "/";
  const initialEmail = searchParams.get("email") || "";

  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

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
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-100 px-4 py-12 dark:bg-[#061118] sm:px-6 lg:px-8 transition-colors">
      {/* Subtle diagonal ambient teal backdrop */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-36 -right-32 h-[28rem] w-[28rem] rounded-full bg-[#1d7a8f]/15 blur-3xl dark:bg-[#1d7a8f]/20" />
        <div className="absolute -bottom-40 -left-32 h-[26rem] w-[26rem] rounded-full bg-[#1d7a8f]/12 blur-3xl dark:bg-[#0f4c5c]/30" />
        <div className="hidden dark:block absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(29,122,143,0.14),_transparent_62%)]" />
      </div>

      {/* Top-right Theme Toggle */}
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20">
        <ThemeToggle />
      </div>

      {/* Glassmorphic Card */}
      <div className="relative z-10 w-full max-w-[420px] rounded-3xl border border-zinc-200/90 bg-white/90 p-6 sm:p-8 shadow-2xl shadow-zinc-900/10 backdrop-blur-xl dark:border-[#1d7a8f]/35 dark:bg-[#091821]/85 dark:shadow-[0_24px_64px_rgba(0,0,0,0.65)]">
        {/* Top inner subtle sheen */}
        <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[#1d7a8f]/50 to-transparent" />

        {/* Header Icon + Title + Subtitle */}
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#238ca3] to-[#176577] text-white shadow-[0_8px_24px_rgba(29,122,143,0.45)] ring-1 ring-white/20">
            <UserPlus className="h-7 w-7 stroke-[2]" />
          </div>

          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
            Create an account
          </h1>
          <p className="mt-1.5 text-xs sm:text-[13px] font-medium text-zinc-500 dark:text-slate-300/80">
            Capture, organize, and listen to your thoughts seamlessly
          </p>
        </div>

        {/* Form Fields */}
        <div className="mt-7">
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="space-y-4"
            >
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-[11px] font-bold uppercase tracking-wider text-[#1d7a8f] dark:text-[#3eb5cd]">
                      Full Name
                    </FormLabel>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-slate-400" />
                      <FormControl>
                        <Input
                          type="text"
                          placeholder="Enter your name"
                          autoComplete="name"
                          disabled={isLoading}
                          className={PILL_INPUT_CLASS}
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
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-[11px] font-bold uppercase tracking-wider text-[#1d7a8f] dark:text-[#3eb5cd]">
                      Email Address
                    </FormLabel>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-slate-400" />
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="you@example.com"
                          autoComplete="email"
                          disabled={isLoading}
                          className={PILL_INPUT_CLASS}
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
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-[11px] font-bold uppercase tracking-wider text-[#1d7a8f] dark:text-[#3eb5cd]">
                      Password
                    </FormLabel>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-slate-400" />
                      <FormControl>
                        <Input
                          type={showPassword ? "text" : "password"}
                          placeholder="At least 6 characters"
                          autoComplete="new-password"
                          disabled={isLoading}
                          className={`${PILL_INPUT_CLASS} pr-11`}
                          {...field}
                        />
                      </FormControl>
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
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

              <div className="pt-2">
                <Button
                  type="submit"
                  disabled={isLoading}
                  className="h-11 w-full rounded-full bg-gradient-to-r from-[#1d7a8f] via-[#218da5] to-[#197185] hover:from-[#196b7e] hover:to-[#156071] text-sm font-bold text-white shadow-lg shadow-[#1d7a8f]/25 transition-all active:scale-[0.99] cursor-pointer"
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
              </div>
            </form>
          </Form>

          {/* Footer Divider + Sign in link */}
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
        <div className="flex min-h-screen items-center justify-center bg-slate-100 dark:bg-[#061118]">
          <span className="text-sm text-zinc-500 dark:text-slate-400">Loading...</span>
        </div>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}
