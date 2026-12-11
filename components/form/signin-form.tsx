"use client";

import type React from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Eye, EyeOff } from "lucide-react";
import { getSession, signIn } from "next-auth/react";
import toast from "react-hot-toast";
import Link from "next/link";
import { Label } from "../ui/label";
import GoogleSigninButton from "../button/google-sign-in-button";
import FacebookSigninButton from "../button/facebook-sign-in-button";

const SigninForm = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrors({}); // Clear previous errors

    if (!email || !password) {
      const newErrors: Record<string, string> = {};
      if (!email) newErrors.email = "Email is required";
      if (!password) newErrors.password = "Password is required";
      setErrors(newErrors);
      return;
    }

    setLoading(true);

    const res = await signIn("credentials", {
      redirect: false,
      email,
      password,
    });

    setLoading(false);
    if (res?.error) {
      let message = String(res.error);
      if (message === "Configuration") {
        message = "Email not verified. Please check your inbox.";
      } else if (message === "CredentialsSignin" || /invalid/i.test(message)) {
        message = "Invalid email or password";
      } else if (/both fields/i.test(message)) {
        message = "Both email and password are required";
      }
      toast.error(message);
    } else {
      setErrors({});
      const successMessage =
        res && "message" in res && typeof res.message === "string"
          ? res.message
          : "Logged in successfully";
      toast.success(successMessage);
      const session = await getSession();
      const requestedCallback = new URLSearchParams(
        window.location.search
      ).get("callbackUrl");
      const safeCallback =
        requestedCallback?.startsWith("/") &&
        !requestedCallback.startsWith("//")
          ? requestedCallback
          : "/";
      const destination =
        session?.user?.role === "ADMIN"
          ? "/admin"
          : session?.user?.role === "DELIVERY"
            ? "/delivery"
            : safeCallback;
      router.push(destination);
    }
  };

  return (
    <div className="w-full space-y-7 rounded-3xl border border-[#4A3525]/10 bg-white p-6 text-[#2B211B] shadow-xl shadow-[#4A3525]/10 sm:p-10 dark:border-white/10 dark:bg-[#211B17] dark:text-[#FAF7F2]">
        <div className="mb-6 text-center">
          <h1 className="mb-2 font-cinzel text-3xl font-semibold tracking-wide text-[#4A3525] dark:text-[#F1E6D8]">
            Welcome Back
          </h1>
          <p className="text-sm text-[#6B5A4D] dark:text-[#C7B9AA]">
            Sign in to your account
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="email" className="mb-1 text-sm font-semibold text-[#4A3525] dark:text-[#F1E6D8]">
              Email <span className="text-destructive">*</span>
            </Label>
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setErrors((prev) => {
                  const next = { ...prev };
                  delete next.email;
                  return next;
                });
              }}
              className={`h-12 rounded-xl bg-white text-[#2B211B] placeholder:text-[#8A7B6F] dark:bg-[#17130F] dark:text-[#FAF7F2] dark:placeholder:text-[#9E9184] border-[#4A3525]/20 focus-visible:border-[#4A3525] focus-visible:ring-[#4A3525]/20 dark:border-white/15 dark:focus-visible:border-[#D8C7AD] dark:focus-visible:ring-[#D8C7AD]/20 ${
                errors.email
                  ? "border-destructive border-2 focus:border-destructive"
                  : ""
              }`}
            />
            <p className="text-xs text-destructive mt-1 h-4">{errors.email}</p>
          </div>

          {/* Password */}
          <div className="relative w-full space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password" className="text-sm font-semibold mb-1">
                Password <span className="text-destructive">*</span>
              </Label>
              <Link
                href="/forgot-password"
                className="text-sm font-medium text-[#4A3525] underline-offset-4 hover:underline dark:text-[#E7D7C2]"
              >
                Forgot password?
              </Link>
            </div>

            <div className="relative">
              <Input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErrors((prev) => {
                    const next = { ...prev };
                    delete next.password;
                    return next;
                  });
                }}
                className={`h-12 w-full rounded-xl border-[#4A3525]/20 bg-white pr-10 text-[#2B211B] placeholder:text-[#8A7B6F] focus-visible:border-[#4A3525] focus-visible:ring-[#4A3525]/20 dark:border-white/15 dark:bg-[#17130F] dark:text-[#FAF7F2] dark:placeholder:text-[#9E9184] dark:focus-visible:border-[#D8C7AD] dark:focus-visible:ring-[#D8C7AD]/20 ${
                  errors.password
                    ? "border-destructive border-2 focus:border-destructive"
                    : ""
                }`}
                aria-invalid={errors.password ? "true" : "false"}
                aria-describedby="password-error"
              />

              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-3 flex items-center px-2 text-[#6B5A4D] hover:text-[#4A3525] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A3525]/30 dark:text-[#C7B9AA] dark:hover:text-white"
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>

            <p
              id="password-error"
              className="text-xs text-destructive mt-1 min-h-4"
              role="alert"
            >
              {errors.password}
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#4A3525] px-4 py-3 font-sans font-semibold text-white transition-colors duration-200 hover:bg-[#3B5943] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A3525]/40 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#211B17] ${
              loading ? "opacity-70 cursor-not-allowed" : ""
            }`}
          >
            {loading ? (
              "Signing in..."
            ) : (
              <>
                Sign In <span>→</span>
              </>
            )}
          </button>
        </form>

        {/* OR divider */}
        <div className="flex items-center my-6">
          <span className="grow h-px bg-border"></span>
          <span className="px-3 text-[#7D6E61] uppercase text-[11px] font-medium tracking-[0.16em] dark:text-[#B9AA99]">
            OR CONTINUE WITH
          </span>
          <span className="grow h-px bg-border"></span>
        </div>

        {/* Social Buttons */}
        <div className="space-y-3">
          <GoogleSigninButton />
          <FacebookSigninButton />
        </div>

        <p className="text-center text-sm text-[#6B5A4D] dark:text-[#C7B9AA]">
          Don&apos;t have an account?{" "}
          <Link
            href="/register"
            className="font-semibold text-[#4A3525] underline underline-offset-4 hover:text-[#3B5943] dark:text-[#E7D7C2] dark:hover:text-white"
          >
            Create an account
          </Link>
        </p>
    </div>
  );
};

export default SigninForm;
