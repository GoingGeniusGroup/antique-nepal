"use client";

import React from "react";
import { PDFDownloadLink } from "@react-pdf/renderer";
import OrderDetailPDF from "./OrderDetailPDF";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import type { SerializableOrder } from "../types";

const PDFDownloader = ({ order }: { order: SerializableOrder }) => (
  <PDFDownloadLink
    document={<OrderDetailPDF order={order} />}
    fileName={`order-${order.orderNumber}.pdf`}
  >
    {({ loading, error }) =>
      loading ? (
        <Button variant="outline" disabled>
          <Download className="w-4 h-4 mr-2" />
          Generating PDF...
        </Button>
      ) : (
        <Button variant="outline">
          <Download className="w-4 h-4 mr-2" />
          Download as PDF
        </Button>
      )
    }
  </PDFDownloadLink>
);

export default PDFDownloader;
