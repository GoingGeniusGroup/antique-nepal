export function getAppBaseUrl(): string {
  const configuredUrl = [
    process.env.AUTH_URL,
    process.env.NEXTAUTH_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.NEXT_PUBLIC_BASE_URL,
  ]
    .map((value) => value?.trim())
    .find((value) => value);
  const vercelUrl = process.env.VERCEL_URL?.trim();
  const appUrl =
    configuredUrl ?? (vercelUrl ? `https://${vercelUrl}` : undefined);

  if (!appUrl) {
    if (process.env.NODE_ENV !== "production") {
      return "http://localhost:3000";
    }

    throw new Error(
      "Missing AUTH_URL, NEXTAUTH_URL, NEXT_PUBLIC_APP_URL, NEXT_PUBLIC_BASE_URL, or VERCEL_URL"
    );
  }

  const normalizedUrl = /^[a-z][a-z\d+.-]*:\/\//i.test(appUrl)
    ? appUrl
    : `https://${appUrl}`;
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(normalizedUrl);
  } catch {
    throw new Error("The configured application URL is invalid");
  }

  if (
    (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") ||
    parsedUrl.username ||
    parsedUrl.password
  ) {
    throw new Error("The configured application URL must use HTTP or HTTPS");
  }

  return parsedUrl.origin;
}
