import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AdminLayoutClient } from "@/components/admin/AdminLayoutClient";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/admin/login");
  }
  if (session.user.role !== "ADMIN") {
    redirect(session.user.role === "DELIVERY" ? "/delivery" : "/");
  }

  return <AdminLayoutClient>{children}</AdminLayoutClient>;
}
