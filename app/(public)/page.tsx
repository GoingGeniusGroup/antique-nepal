import { CallToAction } from "@/components/landing/CallToAction";
import { FAQ } from "@/components/landing/FAQ";
import {
  FeaturedCollection,
  FeaturedProduct,
} from "@/components/landing/featured-collection";
import Heritage from "@/components/landing/Heritage";

import { Hero } from "@/components/landing/Hero";
import ProductShowcase from "@/components/landing/ProductShowcase";
import { Stats } from "@/components/landing/Stats";
import { Sustainability } from "@/components/landing/Sustainability";

import { WhyChoose } from "@/components/landing/why-choose";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import {
  getHomepageSpotlightProducts,
} from "@/lib/get-featured-products";

export default async function Home() {
  const session = await auth();
  if (session?.user?.role === "ADMIN") redirect("/admin");
  if (session?.user?.role === "DELIVERY") redirect("/delivery");

  const featuredProducts: FeaturedProduct[] =
    await getHomepageSpotlightProducts();
  return (
    <div className="pt-16 md:pt-20">
      <Hero />
      <FeaturedCollection products={featuredProducts} />
      <ProductShowcase />
      <WhyChoose />
      <Heritage />
      <Sustainability />
      <Stats />
      <FAQ />
      <CallToAction />
    </div>
  );
}
