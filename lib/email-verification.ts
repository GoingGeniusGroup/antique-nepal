import "server-only";

import prisma from "@/lib/prisma";

export type EmailVerificationStatus =
  | "verified"
  | "already-verified"
  | "expired"
  | "invalid";

export type EmailVerificationResult = {
  success: boolean;
  status: EmailVerificationStatus;
  message: string;
};

const invalidResult: EmailVerificationResult = {
  success: false,
  status: "invalid",
  message: "This verification link is invalid or has already been used.",
};

export async function verifyEmailToken(
  token: string | null | undefined
): Promise<EmailVerificationResult> {
  if (!token || !/^[a-f\d]{64}$/i.test(token)) {
    return invalidResult;
  }

  const user = await prisma.user.findFirst({
    where: { verificationToken: token },
    select: {
      id: true,
      emailVerified: true,
      verificationExpiry: true,
    },
  });

  if (!user) {
    return invalidResult;
  }

  if (user.emailVerified) {
    await prisma.user.updateMany({
      where: { id: user.id, verificationToken: token },
      data: { verificationToken: null, verificationExpiry: null },
    });
    return {
      success: true,
      status: "already-verified",
      message: "Your email is already verified. Please sign in.",
    };
  }

  const now = new Date();
  if (!user.verificationExpiry || user.verificationExpiry < now) {
    await prisma.user.updateMany({
      where: { id: user.id, verificationToken: token },
      data: { verificationToken: null, verificationExpiry: null },
    });
    return {
      success: false,
      status: "expired",
      message: "This verification link has expired.",
    };
  }

  const result = await prisma.user.updateMany({
    where: {
      id: user.id,
      verificationToken: token,
      emailVerified: null,
      verificationExpiry: { gte: now },
    },
    data: {
      verificationToken: null,
      verificationExpiry: null,
      emailVerified: now,
      isActive: true,
    },
  });

  if (result.count === 1) {
    return {
      success: true,
      status: "verified",
      message: "Email verified successfully. You can now sign in.",
    };
  }

  const currentUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { emailVerified: true },
  });
  if (currentUser?.emailVerified) {
    return {
      success: true,
      status: "already-verified",
      message: "Your email is already verified. Please sign in.",
    };
  }

  return invalidResult;
}
