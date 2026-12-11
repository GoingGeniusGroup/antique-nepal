"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import Link from "next/link";
import Image from "next/image";
import {
  Package,
  MapPin,
  Mail,
  Phone,
  Calendar,
  CheckCircle2,
  Truck,
  Clock,
  ArrowLeft,
  LoaderCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import type { SerializableOrder } from "../types";
import PDFDownloader from "./PDFDownloader";

type OrderDetailClientProps = {
  order: SerializableOrder;
};

const getStatusBadge = (status: string) => {
  switch (status) {
    case "PENDING":
      return (
        <Badge
          variant="outline"
          className="flex items-center gap-2 border-yellow-400 text-yellow-400"
        >
          <Clock className="w-3 h-3" />
          {status}
        </Badge>
      );
    case "CONFIRMED":
      return (
        <Badge
          variant="outline"
          className="flex items-center gap-2 border-blue-400 text-blue-400"
        >
          <CheckCircle2 className="w-3 h-3" />
          {status}
        </Badge>
      );
    case "SHIPPED":
      return (
        <Badge
          variant="outline"
          className="flex items-center gap-2 border-purple-400 text-purple-400"
        >
          <Truck className="w-3 h-3" />
          {status}
        </Badge>
      );
    case "DELIVERED":
      return (
        <Badge
          variant="outline"
          className="flex items-center gap-2 border-green-400 text-green-400"
        >
          <Package className="w-3 h-3" />
          {status}
        </Badge>
      );
    default:
      return <Badge variant="secondary">{status}</Badge>;
  }
};

const getStatusIcon = (status: string) => {
  switch (status) {
    case "DELIVERED":
      return <CheckCircle2 className="w-5 h-5 text-green-600" />;
    case "SHIPPED":
      return <Truck className="w-5 h-5 text-blue-600" />;
    case "PROCESSING":
      return <Clock className="w-5 h-5 text-yellow-600 dark:text-yellow-400" />;
    default:
      return <Package className="w-5 h-5 text-muted-foreground" />;
  }
};

// This component will receive the order data as props
export default function OrderDetailClient({ order }: OrderDetailClientProps) {
  const [displayOrder, setDisplayOrder] = useState(order);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  const cancelOrder = async () => {
    if (isCancelling) return;

    setIsCancelling(true);
    try {
      const response = await fetch(
        `/api/orders/${displayOrder.id}/cancel`,
        { method: "POST" }
      );
      const result: unknown = await response.json();

      if (!response.ok) {
        const message =
          typeof result === "object" &&
          result !== null &&
          "error" in result &&
          typeof result.error === "string"
            ? result.error
            : "Failed to cancel order.";
        toast.error(message);
        return;
      }

      setDisplayOrder((currentOrder) => ({
        ...currentOrder,
        status: "CANCELLED",
      }));
      setCancelDialogOpen(false);
      toast.success("Order canceled successfully.");
    } catch {
      toast.error("Failed to cancel order. Please try again.");
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <div className="min-h-screen min-w-0 bg-gradient-subtle">
      <section className="pt-32 pb-20 px-4">
        <div className="container max-w-4xl min-w-0">
          <div className="flex flex-col gap-3 mb-6 sm:flex-row sm:justify-between">
            <Button variant="ghost" asChild>
              <Link href="/profile">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Profile
              </Link>
            </Button>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <PDFDownloader order={displayOrder} />
              {displayOrder.status === "PENDING" && (
                <Button
                  variant="destructive"
                  onClick={() => setCancelDialogOpen(true)}
                >
                  Cancel Order
                </Button>
              )}
            </div>
          </div>
          <Dialog
            open={cancelDialogOpen}
            onOpenChange={(open) => {
              if (!isCancelling) setCancelDialogOpen(open);
            }}
          >
            <DialogContent showCloseButton={!isCancelling}>
              <DialogHeader>
                <DialogTitle>Cancel this order?</DialogTitle>
                <DialogDescription>
                  Confirm cancellation of order {displayOrder.orderNumber} for
                  NPR {Number(displayOrder.total).toLocaleString()}.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  variant="outline"
                  disabled={isCancelling}
                  onClick={() => setCancelDialogOpen(false)}
                >
                  Keep Order
                </Button>
                <Button
                  variant="destructive"
                  disabled={isCancelling}
                  onClick={cancelOrder}
                >
                  {isCancelling && (
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                  )}
                  {isCancelling ? "Cancelling..." : "Confirm Cancellation"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <div>
            <h2 className="font-cinzel text-2xl font-bold mb-4 break-words sm:text-3xl">
              Your Order Detail
            </h2>

            {/* Order Header */}
            <Card className="overflow-hidden border-border/50 shadow-elegant mb-6">
              <div className="h-2 bg-gradient-primary"></div>
              <CardContent className="p-4 sm:p-8">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div className="min-w-0">
                    <h1 className="text-2xl font-bold mb-3 break-words sm:text-3xl">
                      {displayOrder.orderNumber}
                    </h1>
                    <div className="flex flex-wrap items-center gap-4 mb-4">
                      <div className="flex items-center gap-2">
                        {getStatusIcon(displayOrder.status)}
                        {getStatusBadge(displayOrder.status)}
                      </div>
                      <span className="text-muted-foreground flex items-center gap-2">
                        <Calendar className="w-4 h-4" />
                        {new Date(displayOrder.createdAt).toLocaleDateString("en-US", {
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                        })}
                      </span>
                    </div>
                  </div>
                  <div className="min-w-0 text-left sm:text-right">
                    <p className="text-sm text-muted-foreground mb-2">
                      Order Total
                    </p>
                    <p className="text-3xl font-bold text-primary break-words sm:text-4xl">
                      NPR {Number(displayOrder.total).toLocaleString()}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Items Ordered */}
            <Card className="min-w-0 border-border/50 shadow-elegant mb-6">
              <CardContent className="min-w-0 p-4 sm:p-8">
                <h2 className="font-semibold text-2xl mb-6">Items Ordered</h2>
                <div className="space-y-4">
                  {displayOrder.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex min-w-0 flex-col gap-4 p-4 rounded-lg bg-accent/50 border border-border/50 hover:shadow-soft transition-all sm:flex-row sm:gap-6 sm:p-6"
                    >
                      <Image
                        src={
                          item.product.images[0]?.url ||
                          "/product_placeholder.jpeg"
                        }
                        alt={item.productName}
                        width={80}
                        height={80}
                        sizes="(min-width: 640px) 128px, 80px"
                        className="w-20 h-20 shrink-0 object-cover rounded-lg shadow-soft sm:w-32 sm:h-32"
                      />
                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold text-lg mb-3 break-words sm:text-xl">
                          {item.productName}
                        </h3>
                        <div className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-3 text-sm mb-4 sm:grid-cols-3 sm:gap-4">
                          <div className="min-w-0">
                            <span className="text-muted-foreground block mb-1">
                              Color
                            </span>
                            <span className="font-medium break-words">
                              {item.productVariant?.color || "N/A"}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <span className="text-muted-foreground block mb-1">
                              Size
                            </span>
                            <span className="font-medium break-words">
                              {item.productVariant?.size || "N/A"}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <span className="text-muted-foreground block mb-1">
                              Quantity
                            </span>
                            <span className="font-medium">{item.quantity}</span>
                          </div>
                        </div>
                        <p className="text-xl font-bold text-primary break-words sm:text-2xl">
                          NPR {Number(item.price).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <div className="grid min-w-0 md:grid-cols-2 gap-6">
              {/* Shipping Address */}
              <Card className="min-w-0 border-border/50 shadow-elegant">
                <CardContent className="p-4 sm:p-8">
                  <h2 className="font-semibold text-2xl mb-6">
                    Shipping Address
                  </h2>
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <MapPin className="w-6 h-6 text-primary" />
                    </div>
                    <div className="min-w-0 space-y-2 break-words">
                      <p className="font-semibold text-lg">
                        {displayOrder.shippingAddress.fullName}
                      </p>
                      <p className="text-muted-foreground">
                        {displayOrder.shippingAddress.addressLine1}
                      </p>
                      {displayOrder.shippingAddress.addressLine2 && (
                        <p className="text-muted-foreground">
                          {displayOrder.shippingAddress.addressLine2}
                        </p>
                      )}
                      <p className="text-muted-foreground">
                        {displayOrder.shippingAddress.city},{" "}
                        {displayOrder.shippingAddress.postalCode}
                      </p>
                      <p className="text-muted-foreground">
                        {displayOrder.shippingAddress.country}
                      </p>
                      <p className="text-muted-foreground flex items-center gap-2 pt-2">
                        <Phone className="w-4 h-4" />
                        {displayOrder.shippingAddress.phone}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Order Summary */}
              <Card className="min-w-0 border-border/50 shadow-elegant">
                <CardContent className="min-w-0 p-4 sm:p-8">
                  <h2 className="font-semibold text-2xl mb-6">Order Summary</h2>
                  <div className="space-y-4">
                    <div className="flex min-w-0 justify-between gap-2 text-lg">
                      <span className="text-muted-foreground">Subtotal</span>
                      <span className="font-semibold break-words">
                        NPR {Number(displayOrder.subtotal).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex min-w-0 justify-between gap-2 text-lg">
                      <span className="text-muted-foreground">Shipping</span>
                      <span className="font-semibold break-words">
                        NPR {Number(displayOrder.shippingCost).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex min-w-0 justify-between gap-2 text-lg">
                      <span className="text-muted-foreground">Tax</span>
                      <span className="font-semibold break-words">
                        NPR {Number(displayOrder.tax).toLocaleString()}
                      </span>
                    </div>
                    <Separator className="my-4" />
                    <div className="flex min-w-0 justify-between gap-2 text-2xl pt-2">
                      <span className="font-bold">Total</span>
                      <span className="font-bold text-primary break-words">
                        NPR {Number(displayOrder.total).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Action Buttons */}
            <div className="grid md:grid-cols-2 gap-4 mt-6">
              <Button size="lg" variant="outline" className="w-full">
                <Package className="w-5 h-5 mr-2" />
                Track Order
              </Button>
              <Button size="lg" variant="outline" className="w-full">
                <Mail className="w-5 h-5 mr-2" />
                Contact Support
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
