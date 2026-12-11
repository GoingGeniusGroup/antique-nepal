"use client";

import { signIn } from "next-auth/react";
import { FcGoogle } from "react-icons/fc";
import { Button } from "../ui/button";
import { usePathname } from "next/navigation";

const GoogleSigninButton = () => {
  const pathname = usePathname();

  const handleGoogleSignIn = async () => {
    try {
      // Redirect to homepage after login, unless already on a different page
      const isAuthPage = pathname === "/login" || pathname === "/register";
      const requestedCallback = new URLSearchParams(
        window.location.search
      ).get("callbackUrl");
      const safeCallback =
        requestedCallback?.startsWith("/") &&
        !requestedCallback.startsWith("//")
          ? requestedCallback
          : "/";
      const callbackUrl = isAuthPage ? safeCallback : pathname;

      await signIn("google", {
        callbackUrl: callbackUrl || "/",
        redirect: true, // Keep redirect true for OAuth flow
      });
    } catch (error) {
      console.error("Google Sign-in failed:", error);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      onClick={handleGoogleSignIn}
      className="h-12 w-full justify-center gap-2 border-[#4A3525]/15 bg-white font-medium text-[#4A3525] shadow-none hover:border-[#4A3525]/30 hover:bg-[#FAF7F2] dark:border-white/15 dark:bg-[#211B17] dark:text-[#FAF7F2] dark:hover:bg-[#2B241F]"
    >
      <FcGoogle className="w-5 h-5" />
      Continue with Google
    </Button>
  );
};

export default GoogleSigninButton;
