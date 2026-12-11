import type { Prisma } from "@prisma/client";
import { unstable_cache } from "next/cache";
import prisma from "@/lib/prisma";

const KEYS = ["general", "hero", "banner", "footer", "homepage"] as const;

export const getSiteSettings = unstable_cache(
  async () => {
    const rows = await prisma.siteSetting.findMany({
      where: { key: { in: [...KEYS] } },
    });

    const data: Record<string, Prisma.JsonValue> = {};
    for (const row of rows) data[row.key] = row.value;

    return {
      general: data.general ?? {},
      hero: data.hero ?? {},
      banner: data.banner ?? {},
      footer: data.footer ?? {},
      homepage: data.homepage ?? {},
    };
  },
  ["site-settings"],
  {
    revalidate: 60,
    tags: ["site-settings"],
  }
);
