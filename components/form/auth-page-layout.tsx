"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import SideContent from "@/components/form-side-content";

type AuthPageLayoutProps = {
  children: ReactNode;
  align?: "center" | "start";
};

export function AuthPageLayout({
  children,
  align = "center",
}: AuthPageLayoutProps) {
  return (
    <main className="min-h-screen bg-[#FAF7F2] pt-16 text-[#2B211B] dark:bg-[#17130F] dark:text-[#FAF7F2] sm:pt-20">
      <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-[1600px] sm:min-h-[calc(100vh-5rem)] lg:grid-cols-2">
        <aside className="relative m-5 hidden min-h-[640px] overflow-hidden rounded-[2rem] bg-[#4A3525] lg:flex">
          <Image
            src="/images/products/coat1.jpg"
            alt=""
            fill
            priority
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-[#24180F]/90 via-[#4A3525]/55 to-[#17130F]/80" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#17130F]/70 via-transparent to-transparent" />
          <SideContent />
        </aside>

        <section
          className={`flex px-4 py-8 sm:px-8 lg:px-12 xl:px-16 ${
            align === "start" ? "items-start" : "items-center"
          } justify-center`}
        >
          <div className="w-full max-w-[500px]">{children}</div>
        </section>
      </div>
    </main>
  );
}
