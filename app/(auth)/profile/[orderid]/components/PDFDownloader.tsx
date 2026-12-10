"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Download, LoaderCircle } from "lucide-react";
import toast from "react-hot-toast";
import type { SerializableOrder } from "../types";

const PDFDownloader = ({ order }: { order: SerializableOrder }) => {
  const [isGenerating, setIsGenerating] = useState(false);

  const downloadPdf = async () => {
    if (isGenerating) return;

    setIsGenerating(true);
    try {
      const [{ pdf }, { default: OrderDetailPDF }] = await Promise.all([
        import("@react-pdf/renderer"),
        import("./OrderDetailPDF"),
      ]);
      const blob = await pdf(<OrderDetailPDF order={order} />).toBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `order-${order.orderNumber}.pdf`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      console.error("Failed to generate order PDF:", error);
      toast.error("Failed to generate PDF. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Button variant="outline" onClick={downloadPdf} disabled={isGenerating}>
      {isGenerating ? (
        <LoaderCircle className="w-4 h-4 mr-2 animate-spin" />
      ) : (
        <Download className="w-4 h-4 mr-2" />
      )}
      {isGenerating ? "Generating PDF..." : "Download as PDF"}
    </Button>
  );
};

export default PDFDownloader;
