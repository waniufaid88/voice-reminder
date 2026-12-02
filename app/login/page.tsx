"use client";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";

import { loginSchema, LoginInput } from "@/lib/validations/auth";
import { loginAction } from "@/app/actions/auth";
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

function BrandLogo() {
  return (
    <div className="relative mx-auto flex h-24 w-28 items-center justify-center">
      {/* Main Speech Bubble with Mic */}
      <svg
        viewBox="0 0 120 104"
        className="h-24 w-28 drop-shadow-[0_10px_25px_rgba(16,181,170,0.18)]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Dark Teal Speech Bubble */}
        <path
          d="M52 14C29.9086 14 12 29.8939 12 49.5C12 59.3547 16.5293 68.2683 23.8548 74.7141L18.5 89.5L35.4241 82.0637C40.5924 83.9636 46.185 85 52 85C74.0914 85 92 69.1061 92 49.5C92 29.8939 74.0914 14 52 14Z"
          fill="#1b4357"
        />
        {/* White Microphone Icon */}
        <rect x="44" y="29" width="16" height="26" rx="8" fill="#ffffff" />
        <path
          d="M37 48C37 56.2843 43.7157 63 52 63C60.2843 63 67 56.2843 67 48"
          stroke="#ffffff"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <line
          x1="52"
          y1="63"
          x2="52"
          y2="71"
          stroke="#ffffff"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <line
          x1="43"
          y1="71"
          x2="61"
          y2="71"
          stroke="#ffffff"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        {/* Accent Teal Speech Bubble */}
        <path
          d="M90 10C78.9543 10 70 17.835 70 27.5C70 37.165 78.9543 45 90 45C92.8114 45 95.4872 44.4922 97.9158 43.5754L107.5 47.5L104.351 39.2995C107.856 36.1211 110 32.0209 110 27.5C110 17.835 101.046 10 90 10Z"
          fill="#10b5aa"
        />
      </svg>
    </div>
  );
}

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
      {/* Top-right Theme Toggle */}
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-10">
        <ThemeToggle />
      </div>

      {!showSignInForm ? (
        /* Welcome / Get Started View matching mobile login mockup */
        <div className="flex w-full max-w-sm flex-1 flex-col items-center justify-between py-6 sm:py-10 animate-in fade-in">
          <div aria-hidden="true" className="h-4" />

          {/* Centered Brand Logo, Title, and Tagline */}
          <div className="flex flex-col items-center text-center">
            <BrandLogo />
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
        <div className="flex w-full max-w-sm flex-1 flex-col justify-center py-6 animate-in fade-in slide-in-from-bottom-2">
          <div className="mb-6">
            <button
              type="button"
              onClick={() => setShowSignInForm(false)}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>

            <div className="mt-4 flex flex-col items-center text-center">
              <BrandLogo />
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
                      <FormLabel className="text-zinc-700 dark:text-slate-200">
                        Email Address
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="you@example.com"
                          autoComplete="email"
                          disabled={isLoading}
                          className="h-11 rounded-xl border-zinc-200 dark:border-slate-700/80 dark:bg-[#08141c] dark:text-white"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-zinc-700 dark:text-slate-200">
                        Password
                      </FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input
                            type={showPassword ? "text" : "password"}
                            placeholder="••••••••"
                            autoComplete="current-password"
                            disabled={isLoading}
                            className="h-11 rounded-xl border-zinc-200 pr-10 dark:border-slate-700/80 dark:bg-[#08141c] dark:text-white"
                            {...field}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 transition-colors cursor-pointer"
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
                      </FormControl>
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

            <div className="mt-5 text-center text-xs text-zinc-600 dark:text-slate-400">
              Don&apos;t have an account?{" "}
              <Link
                href={registerHref}
                className="font-semibold text-[#1d7a8f] dark:text-[#10b5aa] hover:underline"
              >
                Register
              </Link>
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
