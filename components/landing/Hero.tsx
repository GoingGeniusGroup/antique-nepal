"use client";

import Image from "next/image";
import { NavigationLink } from "@/components/navigation-link";

export function Hero() {
  return (
    <section className="bg-[#FAF7F2] text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
      <div className="mx-auto grid min-h-[calc(100svh-4rem)] max-w-7xl grid-cols-1 items-center gap-10 px-4 py-12 sm:px-6 md:gap-12 lg:min-h-[calc(100svh-5rem)] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-16 lg:px-8 lg:py-16">
        <div className="flex flex-col items-start">
          <div className="mb-6 inline-flex max-w-full items-center rounded-full border border-white/80 bg-white/70 px-4 py-2 text-xs text-neutral-700 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-white/10 dark:text-neutral-200 sm:text-sm">
            Modern essentials • Considered details • Effortless style
          </div>
          <h1 className="font-cinzel text-4xl font-semibold leading-tight tracking-[0.04em] sm:text-5xl lg:text-6xl xl:text-7xl">
            ALENA COLLECTION
          </h1>
          <p className="mt-5 text-xl font-light text-neutral-700 dark:text-neutral-300 sm:text-2xl">
            Modern style, made for every day
          </p>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-neutral-600 dark:text-neutral-400 sm:text-lg">
            Explore kurthi tops, kurthi sets, cord sets, sweaters, and hand
            bags, thoughtfully curated to bring effortless polish to your
            wardrobe.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <NavigationLink
              href="/shop"
              className="inline-flex h-12 w-full items-center justify-center rounded-md bg-[#C6933A] px-6 text-base font-medium text-white transition-colors hover:bg-[#b08130] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6933A] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-neutral-950 sm:w-auto"
            >
              Shop Collection
            </NavigationLink>
            <NavigationLink
              href="/#categories"
              className="inline-flex h-12 w-full items-center justify-center rounded-md border border-[#C6933A]/40 px-6 text-base font-medium text-neutral-800 transition-colors hover:bg-[#C6933A]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6933A] focus-visible:ring-offset-2 dark:text-neutral-100 dark:focus-visible:ring-offset-neutral-950 sm:w-auto"
            >
              Explore Categories
            </NavigationLink>
          </div>
        </div>

        <div className="relative mx-auto aspect-[448/587] w-full max-w-[28rem] overflow-hidden rounded-2xl border border-[#C6933A]/20 shadow-xl">
          <Image
            src="/images/alenacollection.png"
            alt="Pink embroidered outfit from Alena Collection"
            fill
            priority
            sizes="(min-width: 1024px) 28rem, (min-width: 640px) 75vw, 100vw"
            className="object-cover object-top"
          />
        </div>
      </div>
    </section>
  );
}
