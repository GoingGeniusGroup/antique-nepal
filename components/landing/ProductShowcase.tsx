"use client";

import { useState } from "react";
import Image from "next/image";
import { Card } from "@/components/ui/card";
import { Heart, ShoppingBag, Sparkles, Shirt } from "lucide-react";
import { motion } from "framer-motion";
import { useTheme } from "@/contexts/theme-context";
import {
  containerVariants,
  itemVariants,
  viewportConfig,
  viewportConfigHeader,
  fadeInUp,
  hoverScale,
  getThemeClass,
} from "./landing-utils";

const features = [
  {
    icon: Shirt,
    title: "Kurthi Tops",
    description: "Easy-to-style kurthi tops for everyday wear",
    image: "/images/products/kurthino7.jpg",
  },
  {
    icon: Heart,
    title: "Kurthi Set",
    description: "Coordinated kurthi sets for polished occasion looks",
    image: "/images/products/kurthaset-8.jpg",
  },
  {
    icon: Sparkles,
    title: "Cord Set",
    description: "Easy-to-style cord sets for a put-together look",
    image: "/images/products/cordset-01.jpg",
  },
  {
    icon: Shirt,
    title: "Sweater",
    description: "Comfortable sweaters for cooler days and easy layering",
    image: "/images/products/sweater1.jpg",
  },
  {
    icon: ShoppingBag,
    title: "Hand Bags",
    description: "Hand bags to finish everyday and occasion looks",
    image: "/images/products/handbag4.jpg",
  },
];

const previewFallbackImages = features.map((feature) => feature.image);
const placeholderImage = "/product_placeholder.jpeg";

export default function ProductShowcase() {
  const { theme, isReady } = useTheme();
  const [selectedFeatureIndex, setSelectedFeatureIndex] = useState(0);
  const [failedPreviewImages, setFailedPreviewImages] = useState<string[]>([]);
  const selectedFeature = features[selectedFeatureIndex] ?? features[0];
  const previewCandidates = [
    selectedFeature.image,
    ...previewFallbackImages.filter((image) => image !== selectedFeature.image),
    placeholderImage,
  ];
  const previewImage =
    previewCandidates.find((image) => !failedPreviewImages.includes(image)) ??
    placeholderImage;

  return (
    <section
      className={`py-20 ${getThemeClass(theme, isReady, "bg-gradient-paper", "bg-[#1a1a1a]")}`}
    >
      <div className="container px-4 mx-auto">
        <div className="max-w-6xl mx-auto">
          {/* Section Title */}
          <motion.div
            className="text-center mb-16"
            {...fadeInUp}
            viewport={viewportConfigHeader}
          >
            <h2
              className={`text-4xl md:text-5xl font-bold mb-4 ${getThemeClass(theme, isReady, "text-foreground", "text-white")}`}
              style={{ fontFamily: "Cinzel, serif" }}
            >
              Our Signature Collection
            </h2>
            <p
              className={`text-xl max-w-2xl mx-auto ${getThemeClass(theme, isReady, "text-muted-foreground", "text-neutral-400")}`}
            >
              Discover versatile pieces selected to make getting dressed effortless
            </p>
          </motion.div>

          {/* Image and Features */}
          <div className="grid md:grid-cols-2 gap-12 items-center justify-center mb-16">
            {/* Image Section */}
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={viewportConfig}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="w-full flex justify-center"
            >
              <div
                className={`relative aspect-[4/5] w-full max-w-md overflow-hidden rounded-3xl shadow-inner ${getThemeClass(theme, isReady, "bg-[#f3f0ed]", "bg-[#1a1a1a]")}`}
              >
                <Image
                  src={previewImage}
                  alt={`${selectedFeature.title} from Alena Collection`}
                  fill
                  className="rounded-3xl object-cover transition-transform duration-500 hover:scale-105"
                  sizes="(max-width: 448px) 100vw, 448px"
                  onError={() => {
                    if (previewImage !== placeholderImage) {
                      setFailedPreviewImages((failedImages) =>
                        failedImages.includes(previewImage)
                          ? failedImages
                          : [...failedImages, previewImage]
                      );
                    }
                  }}
                />
              </div>
            </motion.div>

            {/* Feature Cards */}
            <motion.div
              className="space-y-6 flex flex-col items-center justify-center"
              variants={containerVariants}
              initial="hidden"
              whileInView="visible"
              viewport={viewportConfig}
            >
              {features.map((feature, index) => {
                const Icon = feature.icon;
                const isSelected = selectedFeatureIndex === index;
                return (
                  <motion.button
                    key={index}
                    type="button"
                    aria-label={`Show ${feature.title} preview`}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedFeatureIndex(index)}
                    variants={itemVariants}
                    whileHover={hoverScale}
                    className="w-full max-w-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
                  >
                    <Card
                      className={`p-6 border hover:shadow-lg transition-all duration-300 ${isSelected ? "ring-2 ring-emerald-500/70" : ""} ${getThemeClass(theme, isReady, "bg-card border-border", "bg-[#1a1a1a] border-white/10 hover:border-white/20")}`}
                    >
                      <div className="flex items-center gap-4">
                        <div
                          className={`p-3 rounded-lg shrink-0 ${getThemeClass(theme, isReady, "bg-secondary", "bg-emerald-500/20")}`}
                        >
                          <Icon
                            className={`w-6 h-6 ${getThemeClass(theme, isReady, "text-secondary-foreground", "text-emerald-400")}`}
                          />
                        </div>
                        <div className="flex-1 text-center md:text-left">
                          <h3
                            className={`text-xl font-semibold mb-2 ${getThemeClass(theme, isReady, "text-foreground", "text-white")}`}
                          >
                            {feature.title}
                          </h3>
                          <p
                            className={getThemeClass(theme, isReady, "text-muted-foreground", "text-neutral-400")}
                          >
                            {feature.description}
                          </p>
                        </div>
                      </div>
                    </Card>
                  </motion.button>
                );
              })}
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
