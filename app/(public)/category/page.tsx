import Image from "next/image";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowRight } from "lucide-react";
import { orderCategories } from "@/data/category-options";
import { getActiveStorefrontCategories } from "@/lib/storefront-categories";
interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  image?: string | null;
  color?: string;
  count?: number;
}

// 🗂️ Dictionary-style data with slugs
const pageData = {
  hero: {
    title: "Our Collections",
    subtitle:
      "Explore Kurthi Tops, Kurthi Sets, Cord Sets, Ladies Coats, Sweaters, and Hand Bags at Alena Collection.",
  },
  whyChoose: [
    {
      icon: "✦",
      title: "Versatile Styles",
      description: "Easy-to-style pieces for your everyday wardrobe",
      bgColor: "bg-primary/10",
    },
    {
      icon: "✋",
      title: "Thoughtful Details",
      description: "Modern silhouettes with a polished finish",
      bgColor: "bg-secondary/20",
    },
    {
      icon: "✨",
      title: "For Every Occasion",
      description: "Discover looks for workdays, weekends, and occasions",
      bgColor: "bg-terracotta/20",
    },
  ],
};

const CategoriesPage = async () => {
  const categories: Category[] = await getActiveStorefrontCategories();
  const orderedCategories = orderCategories(categories);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Hero Section */}
      <section className="relative pt-32 pb-20 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-neutral-50 via-white to-emerald-50/40 dark:from-neutral-950 dark:via-neutral-900 dark:to-emerald-950/20"
        />
        <div className="container px-4 relative z-10 mx-auto text-center max-w-3xl space-y-6">
          <h1 className="font-serif text-5xl md:text-6xl lg:text-7xl text-foreground tracking-tight">
            {pageData.hero.title}
          </h1>
          <p className="text-xl text-muted-foreground leading-relaxed">
            {pageData.hero.subtitle}
          </p>
        </div>
      </section>

      {/* Categories Grid */}
      <section className="py-20 relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-neutral-50 via-white to-emerald-50/40 dark:from-neutral-950 dark:via-neutral-900 dark:to-emerald-950/20"
        />
        <div className="container px-4 relative z-10 mx-auto max-w-6xl grid grid-cols-1 md:grid-cols-2 gap-8">
          {orderedCategories.map((category) => (
            <Link
              key={category.slug}
              href={`/category/${category.slug}`} // Use slug for dynamic routing
              className="group block"
            >
              <Card className="overflow-hidden border-2 hover:border-primary transition-all duration-300 hover:shadow-elegant h-full">
                <div className="relative h-80 overflow-hidden">
                  <div className="relative h-80 overflow-hidden">
                    <Image
                      src={category.image ?? "/product_placeholder.jpeg"}
                      alt={category.name}
                      fill // fill the parent div
                      sizes="(max-width: 768px) 100vw, 50vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-110"
                    />
                  </div>
                  <div className="absolute inset-0 bg-gradient-to-t from-background via-background/50 to-transparent opacity-80 group-hover:opacity-70 transition-opacity" />
                  <div
                    className={`absolute top-4 right-4 ${category.color} backdrop-blur-sm px-4 py-2 rounded-full`}
                  >
                    <span className="font-serif text-sm font-semibold text-foreground">
                      {category.count} Products
                    </span>
                  </div>
                </div>
                <CardContent className="p-8 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif text-3xl text-foreground group-hover:text-primary transition-colors">
                      {category.name}
                    </h3>
                    <ArrowRight className="w-6 h-6 text-primary transform group-hover:translate-x-2 transition-transform" />
                  </div>
                  <p className="text-muted-foreground leading-relaxed">
                    {category.description}
                  </p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {/* Why Choose Section */}
      <section className="py-20 bg-muted/30">
        <div className="container px-4 mx-auto max-w-4xl text-center space-y-12">
          <h2 className="font-serif text-4xl md:text-5xl text-foreground">
            Why Choose Our Collections
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {pageData.whyChoose.map((item, idx) => (
              <div key={idx} className="space-y-4">
                <div
                  className={`w-16 h-16 rounded-full ${item.bgColor} flex items-center justify-center mx-auto`}
                >
                  <span className="text-2xl">{item.icon}</span>
                </div>
                <h3 className="font-serif text-xl text-foreground">
                  {item.title}
                </h3>
                <p className="text-muted-foreground">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default CategoriesPage;
