import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export default async function DeliveryLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=%2Fdelivery");
  }
  if (session.user.role !== "DELIVERY" && session.user.role !== "ADMIN") {
    redirect("/");
  }

  return children;
}
