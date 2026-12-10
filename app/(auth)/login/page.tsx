"use client";

import SigninForm from "@/components/form/signin-form";
import { AuthPageLayout } from "@/components/form/auth-page-layout";
import { useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { useEffect } from "react";

const LoginPage = () => {
  const searchParams = useSearchParams();
  const error = searchParams.get("error");
  const verification = searchParams.get("verification");

  useEffect(() => {
    if (error) {
      let errorMessage = "An unknown login error occurred. Please try again.";
      switch (error) {
        case "OAuthAccountNotLinked":
          errorMessage =
            "This email is already linked to an account. Please sign in with the original method.";
          break;
        case "CredentialsSignin":
          errorMessage =
            "Invalid email or password. Please check your credentials and try again.";
          break;
        case "AccessDenied":
          errorMessage =
            "Access Denied. You do not have permission to sign in.";
          break;
      }
      toast.error(errorMessage);
    }
  }, [error]);

  useEffect(() => {
    switch (verification) {
      case "verified":
        toast.success("Email verified successfully. You can now sign in.");
        break;
      case "already-verified":
        toast.success("Your email is already verified. Please sign in.");
        break;
      case "expired":
        toast.error(
          "This verification link has expired. Please contact support for a new one."
        );
        break;
      case "invalid":
        toast.error(
          "This verification link is invalid or has already been used. Please sign in or contact support."
        );
        break;
      case "error":
        toast.error(
          "We could not verify your email right now. Please try again later."
        );
        break;
    }
  }, [verification]);

  return (
    <AuthPageLayout>
      <SigninForm />
    </AuthPageLayout>
  );
};

export default LoginPage;