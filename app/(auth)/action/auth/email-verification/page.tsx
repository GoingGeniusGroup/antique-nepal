import { verifyEmailToken } from "@/lib/email-verification";
import { redirect } from "next/navigation";

export default async function EmailVerificationPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  let status: string;

  try {
    const result = await verifyEmailToken(
      typeof token === "string" ? token : null
    );
    status = result.status;
  } catch (error) {
    console.error("Email verification failed:", error);
    status = "error";
  }

  redirect(`/login?verification=${status}`);
}
