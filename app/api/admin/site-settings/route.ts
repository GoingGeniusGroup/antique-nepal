import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { requireAdminApi } from "@/lib/admin-api-auth";
import prisma from "@/lib/prisma";
import { getSiteSettings } from "@/lib/site-settings";

type SettingsPayload = {
  general?: { siteName?: string; logo?: string };
  hero?: { 
    title?: string; 
    subtitle?: string; 
    description?: string;
    backgroundImage?: string;
    features?: {
      feature1?: { title?: string; description?: string; };
      feature2?: { title?: string; description?: string; };
      feature3?: { title?: string; description?: string; };
    };
  };
  banner?: { text?: string; isVisible?: boolean };
  footer?: { 
    brandName?: string;
    tagline?: string;
    description?: string;
    email?: string;
    phone?: string;
    address?: string;
    newsletterTitle?: string;
    newsletterDescription?: string;
    copyrightText?: string;
    social?: {
      facebook?: string;
      instagram?: string;
      twitter?: string;
      linkedin?: string;
    };
  };
  homepage?: {
    featuredTitle?: string;
    featuredSubtitle?: string;
    featuredDescription?: string;
    productHighlights?: {
      title?: string;
      subtitle?: string;
      featuredProductIds?: string[];
    };
  };
};

const KEYS = ["general", "hero", "banner", "footer", "homepage"] as const;

export async function GET() {
  const { response } = await requireAdminApi();
  if (response) return response;

  const settings = await getSiteSettings();
  return NextResponse.json(settings);
}

export async function PATCH(req: Request) {
  const { response } = await requireAdminApi();
  if (response) return response;

  const body = (await req.json()) as SettingsPayload;
  const ops = [] as any[];
  for (const key of KEYS) {
    if ((body as any)[key]) {
      ops.push(
        prisma.siteSetting.upsert({
          where: { key },
          update: { value: (body as any)[key] },
          create: { key, value: (body as any)[key] },
        })
      );
    }
  }
  if (ops.length === 0) return NextResponse.json({ ok: true });
  await prisma.$transaction(ops);
  revalidateTag("site-settings", { expire: 0 });
  return NextResponse.json({ ok: true });
}
