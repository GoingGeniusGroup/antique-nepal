"use client";

import { ReactNode, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { AdminSidebar } from "@/components/admin/sidebar";

export function AdminLayoutClient({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const adminRoutes = [
      "/admin",
      "/admin/users",
      "/admin/orders",
      "/admin/coupons",
      "/admin/categories",
      "/admin/products",
      "/admin/settings",
      "/admin/reviews",
    ];
    const timeoutId = setTimeout(() => {
      adminRoutes.forEach((route) => router.prefetch(route));
    }, 100);
    return () => clearTimeout(timeoutId);
  }, [router]);

  return (
    <div className="min-h-dvh w-full bg-background dark:!bg-slate-900">
      <div className="flex h-full">
        <AdminSidebar
          collapsed={collapsed}
          onToggle={() => setCollapsed((value) => !value)}
        />
        <motion.main
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.15, ease: "easeOut" }}
          className="relative min-w-0 flex-1 bg-gradient-to-b from-background to-muted/20 dark:!bg-gradient-to-b dark:!from-slate-900 dark:!to-slate-800"
        >
          <div className="px-3 pb-6 pt-4 sm:px-4 sm:pb-10 sm:pt-8 md:px-8">
            {children}
          </div>
        </motion.main>
      </div>
    </div>
  );
}
