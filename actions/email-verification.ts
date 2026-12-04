"use server";

import { verifyEmailToken } from "@/lib/email-verification";

export async function verifyEmail(token: string) {
  return verifyEmailToken(token);
}
