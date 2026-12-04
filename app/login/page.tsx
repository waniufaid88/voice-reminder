"use client";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";
import { ArrowLeft, Eye, EyeOff, Lock, Mail } from "lucide-react";

import { loginSchema, LoginInput } from "@/lib/validations/auth";
import { loginAction } from "@/app/actions/auth";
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

function LoginForm() {
  const searchParams = useSearchParams();
  const redirectUrl = searchParams.get("redirect") || "/";
  const initialEmail = searchParams.get("email") || "";

  // Show welcome screen first unless an email prefill was passed (e.g. from password reset)
  const [showSignInForm, setShowSignInForm] = useState(Boolean(initialEmail));
  const [isLoading, setIsLoading] = useState(false);
  const [hasLoginError, setHasLoginError] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const registerHref =
    redirectUrl && redirectUrl !== "/"
      ? `/register?redirect=${encodeURIComponent(redirectUrl)}`
      : "/register";

  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: initialEmail,
      password: "",
    },
  });

  async function onSubmit(values: LoginInput) {
    setIsLoading(true);

    const formData = new FormData();
    formData.append("email", values.email);
    formData.append("password", values.password);

    const result = await loginAction(formData);

    if (!result.success) {
      setHasLoginError(true);
      toast.error(result.error || "Failed to log in.");
      setIsLoading(false);
    } else {
      setHasLoginError(false);
      toast.success("Welcome back, " + (result.user?.name || "User") + "!");
      window.location.href = redirectUrl;
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-between bg-slate-50 px-6 py-10 text-zinc-900 dark:bg-[#08141c] dark:text-white transition-colors">
      {/* Top-left Back Pill Button when viewing the Sign In form */}
      {showSignInForm && (
        <button
          type="button"
          onClick={() => setShowSignInForm(false)}
          disabled={isLoading}
          className={`absolute top-4 left-4 sm:top-6 sm:left-6 z-20 ${AUTH_BACK_BUTTON_CLASS}`}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back</span>
        </button>
      )}

      {/* Top-right Theme Toggle */}
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20">
        <ThemeToggle />
      </div>

      {!showSignInForm ? (
        /* Welcome / Get Started View matching mobile login mockup */
        <div className="flex w-full max-w-sm flex-1 flex-col items-center justify-between py-6 sm:py-10 animate-in fade-in">
          <div aria-hidden="true" className="h-4" />

          {/* Centered Brand Logo, Title, and Tagline */}
          <div className="flex flex-col items-center text-center">
            <AuthBrandLogo />
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
              Voicereminder
            </h1>
            <p className="mt-1.5 text-sm font-medium text-zinc-500 dark:text-slate-400">
              Your Voice. Organized.
            </p>
          </div>

          {/* Bottom Get Started Section */}
          <div className="w-full space-y-3.5 pb-2">
            <p className="text-center text-base font-medium text-zinc-700 dark:text-slate-200">
              Get Started
            </p>

            <Button
              type="button"
              onClick={() => setShowSignInForm(true)}
              className="h-12 w-full rounded-xl bg-[#1d7a8f] hover:bg-[#196b7e] text-white text-sm font-semibold shadow-lg shadow-[#1d7a8f]/20 cursor-pointer transition-all active:scale-[0.99]"
            >
              Sign In
            </Button>

            <Link
              href={registerHref}
              className="flex h-12 w-full items-center justify-center rounded-xl border border-zinc-300 bg-transparent text-sm font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-slate-500/70 dark:text-white dark:hover:border-slate-300 dark:hover:bg-white/[0.04] transition-all active:scale-[0.99]"
            >
              Register
            </Link>
          </div>
        </div>
      ) : (
        /* Sign In Form View */
        <div className="flex w-full max-w-sm flex-1 flex-col justify-center py-6 pt-12 sm:pt-6 animate-in fade-in slide-in-from-bottom-2">
          <div className="mb-6">
            <div className="flex flex-col items-center text-center">
              <AuthBrandLogo />
              <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
                Sign In
              </h1>
              <p className="mt-1 text-xs text-zinc-500 dark:text-slate-400">
                Sign in to access your notes, reminders & lists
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
                            placeholder="••••••••"
                            autoComplete="current-password"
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
                      {hasLoginError && (
                        <div className="pt-1 text-right">
                          <Link
                            href={`/forgot-password?email=${encodeURIComponent(form.getValues("email") || "")}`}
                            className="text-xs font-semibold text-[#10b5aa] hover:underline animate-in fade-in"
                          >
                            Forgot password?
                          </Link>
                        </div>
                      )}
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
                      Signing in...
                    </span>
                  ) : (
                    "Sign In"
                  )}
                </Button>
              </form>
            </Form>

            <div className="mt-6 flex items-center gap-3 text-xs text-zinc-500 dark:text-slate-400">
              <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#1d7a8f]/45" />
              <span className="shrink-0">
                Don&apos;t have an account?{" "}
                <Link
                  href={registerHref}
                  className="font-semibold text-[#1d7a8f] dark:text-[#10b5aa] hover:underline"
                >
                  Register
                </Link>
              </span>
              <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#1d7a8f]/45" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-[#08141c]">
          <span className="text-sm text-zinc-500 dark:text-slate-400">Loading...</span>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
