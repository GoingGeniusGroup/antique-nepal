import { NextResponse } from "next/server";
import type { Role } from "@prisma/client";
import { auth } from "@/lib/auth";

type DeliveryAuthResult =
  | { userId: string; role: Role; response: null }
  | { userId: null; role: null; response: NextResponse };

export async function requireDeliveryApi(): Promise<DeliveryAuthResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return {
      userId: null,
      role: null,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const role = session.user.role;
  if (role !== "DELIVERY" && role !== "ADMIN") {
    return {
      userId: null,
      role: null,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }

  return { userId: session.user.id, role, response: null };
}
