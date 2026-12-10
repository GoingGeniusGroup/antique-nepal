"use client";

import { AuthPageLayout } from "@/components/form/auth-page-layout";
import SignupForm from "@/components/form/signup-form";

const RegisterPage = () => {
  return (
    <AuthPageLayout align="start">
      <SignupForm />
    </AuthPageLayout>
  );
};

export default RegisterPage;
