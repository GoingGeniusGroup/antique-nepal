import { getActiveStorefrontCategories } from "@/lib/storefront-categories";

export async function GET() {
  try {
    const formatted = await getActiveStorefrontCategories();

    return new Response(JSON.stringify(formatted), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error(error);
    return new Response(
      JSON.stringify({ message: "Failed to fetch categories" }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}
