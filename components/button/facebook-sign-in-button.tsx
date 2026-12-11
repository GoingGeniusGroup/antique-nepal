"use client";

import { signIn } from "next-auth/react";
import { Button } from "../ui/button";
import { FaFacebook } from "react-icons/fa";
import { usePathname } from "next/navigation";

const FacebookSigninButton = () => {
  const pathname = usePathname();
  
  const handleFacebookSignIn = async () => {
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
      
      await signIn("facebook", { 
        callbackUrl: callbackUrl || "/",
        redirect: true // Keep redirect true for OAuth flow
      });
    } catch (error) {
      console.error("Facebook Sign-in failed:", error);
    }
  };

  return (
    <div>
      <Button
        type="button"
        onClick={handleFacebookSignIn}
        variant="outline"
        className="h-12 w-full justify-center gap-2 border-[#4A3525]/15 bg-white font-medium text-[#4A3525] shadow-none hover:border-[#4A3525]/30 hover:bg-[#FAF7F2] dark:border-white/15 dark:bg-[#211B17] dark:text-[#FAF7F2] dark:hover:bg-[#2B241F]"
      >
        <FaFacebook className="h-5 w-5 text-[#4A3525] dark:text-[#D8C7AD]" />
        Continue with Facebook
      </Button>
    </div>
  );
};

export default FacebookSigninButton;
