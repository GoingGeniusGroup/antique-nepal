import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

const isPath = (pathname: string, root: string) =>
  pathname === root || pathname.startsWith(`${root}/`);

function dashboardPath(role?: string) {
  if (role === "ADMIN") return "/admin";
  if (role === "DELIVERY") return "/delivery";
  return "/";
}

export default auth((request) => {
  const { pathname, search } = request.nextUrl;
  const role = request.auth?.user?.role;
  if (isPath(pathname, "/api/admin")) {
    if (role !== "ADMIN") {
      return NextResponse.json(
        { error: role ? "Forbidden" : "Unauthorized" },
        { status: role ? 403 : 401 }
      );
    }
    return NextResponse.next();
  }

  if (isPath(pathname, "/api/delivery")) {
    if (role !== "DELIVERY" && role !== "ADMIN") {
      return NextResponse.json(
        { error: role ? "Forbidden" : "Unauthorized" },
        { status: role ? 403 : 401 }
      );
    }
    return NextResponse.next();
  }

  if (isPath(pathname, "/admin")) {
    const isLoginPage = pathname === "/admin/login";
    if (role === "ADMIN") {
      return isLoginPage
        ? NextResponse.redirect(new URL("/admin", request.url))
        : NextResponse.next();
    }
    if (role) {
      return NextResponse.redirect(
        new URL(dashboardPath(role), request.url)
      );
    }
    if (isLoginPage) return NextResponse.next();

    const loginUrl = new URL("/admin/login", request.url);
    loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (isPath(pathname, "/delivery")) {
    if (role === "DELIVERY" || role === "ADMIN") {
      return NextResponse.next();
    }
    if (role) {
      return NextResponse.redirect(new URL("/", request.url));
    }

    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/admin",
    "/admin/:path*",
    "/api/admin",
    "/api/admin/:path*",
    "/delivery",
    "/delivery/:path*",
    "/api/delivery",
    "/api/delivery/:path*",
  ],
};
