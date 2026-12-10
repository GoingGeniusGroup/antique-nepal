"use client";

import { motion } from "framer-motion";
import { BadgeCheck, Sparkles } from "lucide-react";

const SideContent = () => {
  return (
    <div className="relative z-10 flex w-full flex-col justify-between p-8 text-white sm:p-12 xl:p-16">
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
      >
        <span className="inline-flex rounded-full border border-white/25 bg-white/10 px-4 py-2 font-inter text-xs font-semibold uppercase tracking-[0.2em] text-[#FAF7F2] backdrop-blur-sm">
          Alena Collection
        </span>

        <h2 className="mt-10 max-w-xl font-cinzel text-4xl font-medium leading-tight tracking-wide text-white xl:text-5xl">
          Elevated Everyday
          <span className="mt-2 block text-[#E7D7C2]">Wardrobe</span>
        </h2>

        <p className="mt-6 max-w-md font-inter text-base leading-7 text-white/85">
          Curated Kurthi Tops, Kurthi Sets, Cord Sets, Sweaters, and Hand Bags.
        </p>
      </motion.div>

      <div className="mt-14 flex flex-wrap gap-3 font-inter text-sm text-white/85">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/10 px-4 py-2">
          <Sparkles className="h-4 w-4 text-[#D8C7AD]" />
          Thoughtfully curated
        </span>
        <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/10 px-4 py-2">
          <BadgeCheck className="h-4 w-4 text-[#D8C7AD]" />
          Crafted with care
        </span>
      </div>
    </div>
  );
};

export default SideContent;
