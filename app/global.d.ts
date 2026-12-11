// global.d.ts
import { RecaptchaVerifier, ConfirmationResult } from "firebase/auth";
import type { DefaultSession } from "next-auth";
import type { Role } from "@prisma/client";

declare global {
  interface Window {
    recaptchaVerifier: RecaptchaVerifier;
    confirmationResult: ConfirmationResult;
  }
}

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role?: Role;
    } & DefaultSession["user"];
  }

  interface User {
    role?: Role;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: Role;
    isActive?: boolean;
    lastChecked?: number;
  }
}
