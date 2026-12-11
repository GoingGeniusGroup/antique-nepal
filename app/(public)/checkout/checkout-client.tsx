"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ShoppingBag, MapPin, CreditCard, Truck, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import Link from "next/link";
import {
  createOrder,
  getCart,
  getLatestShippingAddress,
} from "@/actions/checkout";
import { useSession } from "next-auth/react";
import { formatNpr } from "@/lib/utils";
import {
  calculateShippingTotals,
  NEPAL_ADDRESS_DATA,
  shippingAddressSchema,
  type ShippingAddressInput,
} from "@/lib/shipping";
import { syncGuestCartToServer } from "@/lib/client-cart";

interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  color: string;
  size: string;
  image: string;
}

type EsewaInitiationResponse = {
  formUrl: string;
  payload: Record<string, string>;
};

type KhaltiInitiationResponse = {
  paymentUrl: string;
};

type AppliedCoupon = {
  code: string;
  discountAmount: number;
};

const EMPTY_SHIPPING_ADDRESS: ShippingAddressInput = {
  fullName: "",
  phone: "",
  province: "",
  district: "",
  city: "",
  street: "",
  wardLandmark: "",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isEsewaInitiationResponse(
  value: unknown
): value is EsewaInitiationResponse {
  if (!isRecord(value) || typeof value.formUrl !== "string" || !isRecord(value.payload)) {
    return false;
  }

  return Object.values(value.payload).every(
    (fieldValue) => typeof fieldValue === "string"
  );
}

function isKhaltiInitiationResponse(
  value: unknown
): value is KhaltiInitiationResponse {
  return isRecord(value) && typeof value.paymentUrl === "string";
}

export default function CheckoutClient({
  showDevPaymentSimulation,
}: {
  showDevPaymentSimulation: boolean;
}) {
  const router = useRouter();
  const { data: session, status } = useSession();
  const userId = session?.user?.id;
  const [loading, setLoading] = useState(true);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [placedOrderId, setPlacedOrderId] = useState("");
  const [loadedAddressUserId, setLoadedAddressUserId] = useState<string | null>(
    null
  );
  const [shippingAddress, setShippingAddress] =
    useState<ShippingAddressInput>(EMPTY_SHIPPING_ADDRESS);
  const [addressErrors, setAddressErrors] = useState<
    Partial<Record<keyof ShippingAddressInput, string>>
  >({});
  const [paymentMethod, setPaymentMethod] = useState("Cash on Delivery");
  const [orderNote, setOrderNote] = useState("");
  const [paymentError, setPaymentError] = useState("");
  const [paymentSuccessOrderId, setPaymentSuccessOrderId] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
  const [couponError, setCouponError] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);

  // Fetch data on client side for instant page load
  useEffect(() => {
    let isCurrent = true;
    const callbackStatus = new URLSearchParams(window.location.search).get("status");
    if (callbackStatus === "failed" || callbackStatus === "error") {
      setPaymentError(
        "Your payment was not completed, and the order remains pending. Check your orders, or contact support if you were charged."
      );
    } else if (callbackStatus === "success") {
      setPaymentSuccessOrderId(
        new URLSearchParams(window.location.search).get("orderId") || ""
      );
    }

    const fetchData = async () => {
      if (status === "loading") return;
      
      if (!userId) {
        setCartItems([]);
        setShippingAddress(EMPTY_SHIPPING_ADDRESS);
        setAddressErrors({});
        setLoadedAddressUserId(null);
        router.push("/login?callbackUrl=%2Fcheckout");
        return;
      }

      setLoading(true);
      setCartItems([]);
      setShippingAddress(EMPTY_SHIPPING_ADDRESS);
      setAddressErrors({});
      setLoadedAddressUserId(null);

      try {
        await syncGuestCartToServer();
        const [cartResult, addressResult] = await Promise.all([
          getCart(),
          getLatestShippingAddress(),
        ]);
        if (!isCurrent) return;

        if (cartResult.success && cartResult.items) {
          setCartItems(cartResult.items);
          const count = cartResult.items.reduce(
            (total, item) => total + item.quantity,
            0
          );
          localStorage.setItem("cartCount", count.toString());
          window.dispatchEvent(new Event("storage"));
        } else if (!cartResult.success) {
          throw new Error(cartResult.error || "Could not load your cart.");
        }

        if (addressResult.success && addressResult.address) {
          setShippingAddress(addressResult.address);
          if (!shippingAddressSchema.safeParse(addressResult.address).success) {
            toast.error(
              "Your saved delivery address needs review before placing an order."
            );
          }
        } else if (!addressResult.success) {
          toast.error("Could not load your saved delivery address.");
        }
      } catch (error) {
        if (isCurrent) {
          console.error("Failed to fetch checkout data:", error);
          toast.error(
            error instanceof Error
              ? error.message
              : "Failed to load checkout data"
          );
        }
      } finally {
        if (isCurrent) {
          setLoadedAddressUserId(userId);
          setLoading(false);
        }
      }
    };

    fetchData();
    return () => {
      isCurrent = false;
    };
  }, [userId, status, router]);

  const subtotal = Number(
    cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2)
  );
  const shippingTotals = shippingAddress.district
    ? calculateShippingTotals(subtotal, shippingAddress.district)
    : null;
  const shipping = shippingTotals?.shippingFee ?? null;
  const total = shippingTotals?.grandTotal ?? subtotal;
  const finalTotal = Math.max(
    0,
    Number((total - (appliedCoupon?.discountAmount ?? 0)).toFixed(2))
  );

  const handleApplyCoupon = async () => {
    const code = couponInput.trim();
    if (!code) {
      setCouponError("Enter a promo code.");
      return;
    }

    setCouponLoading(true);
    setCouponError("");
    try {
      const response = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, subtotal }),
      });
      const result: unknown = await response.json();
      if (
        !response.ok ||
        !isRecord(result) ||
        result.success !== true ||
        typeof result.code !== "string" ||
        typeof result.discountAmount !== "number"
      ) {
        const message =
          isRecord(result) && typeof result.error === "string"
            ? result.error
            : "Unable to apply this promo code.";
        throw new Error(message);
      }

      setAppliedCoupon({
        code: result.code,
        discountAmount: result.discountAmount,
      });
      setCouponInput(result.code);
      toast.success("Promo code applied.");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to apply this promo code.";
      setAppliedCoupon(null);
      setCouponError(message);
    } finally {
      setCouponLoading(false);
    }
  };

  const handlePlaceOrder = async (simulateEsewa = false) => {
    const parsedAddress = shippingAddressSchema.safeParse(shippingAddress);
    if (!parsedAddress.success) {
      const nextErrors: Partial<
        Record<keyof ShippingAddressInput, string>
      > = {};
      for (const issue of parsedAddress.error.issues) {
        const field = issue.path[0];
        if (
          typeof field === "string" &&
          field in shippingAddress &&
          !nextErrors[field as keyof ShippingAddressInput]
        ) {
          nextErrors[field as keyof ShippingAddressInput] = issue.message;
        }
      }
      setAddressErrors(nextErrors);
      toast.error("Please check the delivery address fields.");
      return;
    }
    setAddressErrors({});

    if (cartItems.length === 0) {
      toast.error("Your cart is empty");
      return;
    }

    setSubmitting(true);
    setPaymentError("");
    try {
      await syncGuestCartToServer();
      const currentCart = await getCart();
      if (!currentCart.success || !currentCart.items) {
        throw new Error(currentCart.error || "Could not refresh your cart.");
      }
      setCartItems(currentCart.items);
      if (currentCart.items.length === 0) {
        localStorage.setItem("cartCount", "0");
        window.dispatchEvent(new Event("storage"));
        toast.error("Your cart is empty");
        return;
      }

      const result = await createOrder({
        shippingAddress: parsedAddress.data,
        paymentMethod,
        customerNote: orderNote || undefined,
        couponCode: appliedCoupon?.code,
      });

      if (result.success && result.order) {
        setOrderPlaced(true);
        setPlacedOrderId(result.order.id);
        setCartItems([]);
        localStorage.setItem("cartCount", "0");
        localStorage.removeItem("cartVisited");
        window.dispatchEvent(new Event("storage"));

        if (paymentMethod === "eSewa") {
          if (simulateEsewa) {
            const response = await fetch("/api/payment/esewa/simulate", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ orderId: result.order.id }),
            });

            if (!response.ok) {
              throw new Error("Could not simulate eSewa payment.");
            }

            const simulationData: unknown = await response.json();
            if (
              !isRecord(simulationData) ||
              typeof simulationData.redirectUrl !== "string"
            ) {
              throw new Error("The eSewa simulation response was invalid.");
            }

            window.location.assign(simulationData.redirectUrl);
            return;
          }

          const response = await fetch("/api/payment/initiate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId: result.order.id }),
          });

          if (!response.ok) {
            throw new Error("Could not start eSewa payment.");
          }

          const initiationData: unknown = await response.json();
          if (!isEsewaInitiationResponse(initiationData)) {
            throw new Error("The eSewa payment response was invalid.");
          }

          const form = document.createElement("form");
          form.method = "POST";
          form.action = initiationData.formUrl;
          form.style.display = "none";

          for (const [name, value] of Object.entries(initiationData.payload)) {
            const input = document.createElement("input");
            input.type = "hidden";
            input.name = name;
            input.value = value;
            form.appendChild(input);
          }

          document.body.appendChild(form);
          form.submit();
          return;
        }

        if (paymentMethod === "Khalti") {
          const response = await fetch("/api/payment/khalti/initiate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId: result.order.id }),
          });
          if (!response.ok) {
            throw new Error("Could not start Khalti payment.");
          }

          const initiationData: unknown = await response.json();
          if (!isKhaltiInitiationResponse(initiationData)) {
            throw new Error("The Khalti payment response was invalid.");
          }

          window.location.assign(initiationData.paymentUrl);
          return;
        }

        toast.success(`Order placed successfully! Order #${result.order.orderNumber}`);
        router.replace(`/profile/${encodeURIComponent(result.order.id)}`);
      } else {
        const message = result.error || "Failed to place order";
        if (/cart is empty/i.test(message)) {
          const refreshedCart = await getCart();
          if (refreshedCart.success && refreshedCart.items) {
            setCartItems(refreshedCart.items);
          }
        }
        if (appliedCoupon && /promo code/i.test(message)) {
          setAppliedCoupon(null);
          setCouponError(message);
        }
        toast.error(message);
      }
    } catch (error) {
      console.error("Checkout error:", error);
      const message =
        paymentMethod === "eSewa" || paymentMethod === "Khalti"
          ? `Your order was created, but we couldn't start ${paymentMethod} payment. Please contact support before placing another order.`
          : error instanceof Error
            ? error.message
            : "Failed to place order";
      setPaymentError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const renderAddressError = (field: keyof ShippingAddressInput) =>
    addressErrors[field] ? (
      <p className="mt-1 text-sm text-destructive" role="alert">
        {addressErrors[field]}
      </p>
    ) : null;

  const updateAddressText = (
    field: "fullName" | "phone" | "street" | "wardLandmark",
    value: string
  ) => {
    setShippingAddress((current) => ({ ...current, [field]: value }));
    setAddressErrors((current) => ({ ...current, [field]: undefined }));
  };

  // Show loading state
  if (
    loading ||
    status === "loading" ||
    !session?.user?.id ||
    loadedAddressUserId !== session.user.id
  ) {
    return (
      <div className="min-h-screen pt-24 pb-16 bg-background">
        <div className="container mx-auto max-w-2xl px-3 sm:px-4">
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
            <p className="text-muted-foreground">Loading checkout...</p>
          </div>
        </div>
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div className="min-h-screen pt-24 pb-16">
        <div className="container mx-auto max-w-2xl px-3 text-center sm:px-4">
          {orderPlaced ? (
            <div className="mb-8 rounded-md border border-green-500/30 bg-green-500/10 p-6">
              <h1 className="mb-2 text-2xl font-bold text-green-700 dark:text-green-400">
                Order confirmed
              </h1>
              <p className="text-sm text-muted-foreground">
                Redirecting to your order...
              </p>
              {placedOrderId && (
                <Button asChild className="mt-4">
                  <Link href={`/profile/${encodeURIComponent(placedOrderId)}`}>
                    View order
                  </Link>
                </Button>
              )}
            </div>
          ) : paymentSuccessOrderId ? (
            <div className="mb-8 rounded-md border border-green-500/30 bg-green-500/10 p-6">
              <h1 className="mb-2 text-2xl font-bold text-green-700 dark:text-green-400">
                Payment successful
              </h1>
              <p className="text-sm text-muted-foreground">
                Order {paymentSuccessOrderId} is confirmed and paid.
              </p>
              <Button asChild className="mt-4">
                <Link href={`/orders/${encodeURIComponent(paymentSuccessOrderId)}`}>
                  View order confirmation
                </Link>
              </Button>
            </div>
          ) : (
            <>
              {paymentError && (
                <p className="mb-6 rounded-md border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive" role="alert">
                  {paymentError}
                </p>
              )}
              <ShoppingBag className="mx-auto h-24 w-24 text-muted-foreground mb-6" />
              <h1 className="font-serif text-2xl font-bold mb-4 sm:text-3xl">Your cart is empty</h1>
              <p className="text-muted-foreground mb-8">Add some items to proceed with checkout</p>
              <Button asChild>
                <Link href="/products">Browse Products</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden pt-24 pb-24 bg-background">
      <div className="container mx-auto w-full max-w-6xl px-3 sm:px-6">
        <h1 className="font-serif text-3xl font-bold mb-6 sm:mb-8 sm:text-4xl">Checkout</h1>
        {paymentError && (
          <p className="mb-6 rounded-md border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive" role="alert">
            {paymentError}
          </p>
        )}

        <div className="grid min-w-0 gap-6 sm:gap-8 lg:grid-cols-3">
          {/* Left Column - Address & Payment */}
          <div className="min-w-0 space-y-6 lg:col-span-2">
            {/* Delivery Address */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MapPin className="h-5 w-5" />
                  Delivery Address
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="shipping-full-name">Recipient full name</Label>
                    <input
                      id="shipping-full-name"
                      autoComplete="name"
                      value={shippingAddress.fullName}
                      onChange={(event) =>
                        updateAddressText("fullName", event.target.value)
                      }
                      aria-invalid={Boolean(addressErrors.fullName)}
                      className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
                    />
                    {renderAddressError("fullName")}
                  </div>
                  <div>
                    <Label htmlFor="shipping-phone">Nepali mobile number</Label>
                    <input
                      id="shipping-phone"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      maxLength={10}
                      placeholder="98XXXXXXXX"
                      value={shippingAddress.phone}
                      onChange={(event) =>
                        updateAddressText("phone", event.target.value)
                      }
                      aria-invalid={Boolean(addressErrors.phone)}
                      className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
                    />
                    {renderAddressError("phone")}
                  </div>
                  <div>
                    <Label htmlFor="shipping-province">Province</Label>
                    <select
                      id="shipping-province"
                      value={shippingAddress.province}
                      onChange={(event) => {
                        setShippingAddress((current) => ({
                          ...current,
                          province: event.target.value,
                          district: "",
                          city: "",
                        }));
                        setAddressErrors((current) => ({
                          ...current,
                          province: undefined,
                          district: undefined,
                          city: undefined,
                        }));
                      }}
                      aria-invalid={Boolean(addressErrors.province)}
                      className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
                    >
                      <option value="">Select province</option>
                      {Object.keys(NEPAL_ADDRESS_DATA).map((province) => (
                        <option key={province} value={province}>
                          {province}
                        </option>
                      ))}
                    </select>
                    {renderAddressError("province")}
                  </div>
                  <div>
                    <Label htmlFor="shipping-district">District</Label>
                    <select
                      id="shipping-district"
                      value={shippingAddress.district}
                      disabled={!shippingAddress.province}
                      onChange={(event) => {
                        setShippingAddress((current) => ({
                          ...current,
                          district: event.target.value,
                          city: "",
                        }));
                        setAddressErrors((current) => ({
                          ...current,
                          district: undefined,
                          city: undefined,
                        }));
                      }}
                      aria-invalid={Boolean(addressErrors.district)}
                      className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm disabled:opacity-50"
                    >
                      <option value="">Select district</option>
                      {Object.keys(
                        NEPAL_ADDRESS_DATA[shippingAddress.province] ?? {}
                      ).map((district) => (
                        <option key={district} value={district}>
                          {district}
                        </option>
                      ))}
                    </select>
                    {renderAddressError("district")}
                  </div>
                  <div>
                    <Label htmlFor="shipping-city">City / Municipality</Label>
                    <select
                      id="shipping-city"
                      value={shippingAddress.city}
                      disabled={!shippingAddress.district}
                      onChange={(event) => {
                        setShippingAddress((current) => ({
                          ...current,
                          city: event.target.value,
                        }));
                        setAddressErrors((current) => ({
                          ...current,
                          city: undefined,
                        }));
                      }}
                      aria-invalid={Boolean(addressErrors.city)}
                      className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm disabled:opacity-50"
                    >
                      <option value="">Select city or municipality</option>
                      {(
                        NEPAL_ADDRESS_DATA[shippingAddress.province]?.[
                          shippingAddress.district
                        ] ?? []
                      ).map((city) => (
                        <option key={city} value={city}>
                          {city}
                        </option>
                      ))}
                    </select>
                    {renderAddressError("city")}
                  </div>
                  <div>
                    <Label htmlFor="shipping-street">Street / tole</Label>
                    <input
                      id="shipping-street"
                      autoComplete="address-line1"
                      maxLength={160}
                      value={shippingAddress.street}
                      onChange={(event) =>
                        updateAddressText("street", event.target.value)
                      }
                      aria-invalid={Boolean(addressErrors.street)}
                      className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
                    />
                    {renderAddressError("street")}
                  </div>
                  <div>
                    <Label htmlFor="shipping-ward">Ward / landmark</Label>
                    <input
                      id="shipping-ward"
                      maxLength={160}
                      placeholder="Ward 5, near ..."
                      value={shippingAddress.wardLandmark}
                      onChange={(event) =>
                        updateAddressText("wardLandmark", event.target.value)
                      }
                      aria-invalid={Boolean(addressErrors.wardLandmark)}
                      className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
                    />
                    {renderAddressError("wardLandmark")}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Payment Method */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CreditCard className="h-5 w-5" />
                  Payment Method
                </CardTitle>
              </CardHeader>
              <CardContent>
                <RadioGroup
                  value={paymentMethod}
                  onValueChange={(value) => {
                    setPaymentMethod(value);
                    setPaymentError("");
                  }}
                >
                  <div className="flex min-w-0 items-start space-x-3 border rounded-lg p-4 bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800">
                    <RadioGroupItem value="Cash on Delivery" id="cod" className="mt-1" />
                    <Label htmlFor="cod" className="min-w-0 flex-1 cursor-pointer">
                      <div className="font-semibold flex items-center gap-2">
                        <Truck className="h-4 w-4" />
                        Cash on Delivery
                      </div>
                      <div className="text-sm text-muted-foreground mt-1">
                        Pay when your order is delivered
                      </div>
                    </Label>
                  </div>
                  <div className="flex min-w-0 items-start space-x-3 border rounded-lg p-4 mt-4 opacity-50">
                    <RadioGroupItem value="CARD" id="card" disabled className="mt-1" />
                    <Label htmlFor="card" className="min-w-0 flex-1 cursor-not-allowed">
                      <div className="font-semibold">Credit/Debit Card</div>
                      <div className="text-sm text-muted-foreground mt-1">Coming soon</div>
                    </Label>
                  </div>
                  <div className="flex min-w-0 items-start space-x-3 border rounded-lg p-4 mt-4">
                    <RadioGroupItem value="eSewa" id="esewa" className="mt-1" />
                    <Label htmlFor="esewa" className="min-w-0 flex-1 cursor-pointer">
                      <div className="font-semibold">eSewa</div>
                      <div className="text-sm text-muted-foreground mt-1">
                        Pay securely through eSewa
                      </div>
                    </Label>
                  </div>
                  <div className="flex min-w-0 items-start space-x-3 border rounded-lg p-4 mt-4">
                    <RadioGroupItem value="Khalti" id="khalti" className="mt-1" />
                    <Label htmlFor="khalti" className="min-w-0 flex-1 cursor-pointer">
                      <div className="font-semibold">Pay with Khalti</div>
                      <div className="text-sm text-muted-foreground mt-1">
                        Pay securely through Khalti
                      </div>
                    </Label>
                  </div>
                </RadioGroup>
              </CardContent>
            </Card>

            {/* Order Notes */}
            <Card>
              <CardHeader>
                <CardTitle>Order Notes (Optional)</CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  placeholder="Special instructions for delivery..."
                  value={orderNote}
                  onChange={(e) => setOrderNote(e.target.value)}
                  rows={3}
                />
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Order Summary */}
          <div className="min-w-0 lg:col-span-1">
            <Card className="min-w-0 lg:sticky lg:top-24">
              <CardHeader>
                <CardTitle>Order Summary</CardTitle>
              </CardHeader>
              <CardContent className="min-w-0 space-y-4">
                {/* Cart Items */}
                <div className="space-y-3">
                  {cartItems.map((item) => (
                    <div key={item.id} className="flex min-w-0 gap-2 sm:gap-3">
                      <div className="w-16 h-16 shrink-0 rounded-lg overflow-hidden bg-muted">
                        {item.image && (
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-sm truncate">{item.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {item.color} • {item.size}
                        </p>
                        <p className="text-xs text-muted-foreground">Qty: {item.quantity}</p>
                      </div>
                      <div className="shrink-0 whitespace-nowrap text-right text-xs font-medium sm:text-sm">{formatNpr(item.price * item.quantity)}</div>
                    </div>
                  ))}
                </div>

                <Separator />

                {/* Totals */}
                <div className="space-y-2">
                  <div className="flex min-w-0 justify-between gap-2 text-sm">
                    <span className="min-w-0 text-muted-foreground">Subtotal</span>
                    <span className="shrink-0 whitespace-nowrap">{formatNpr(subtotal)}</span>
                  </div>
                  <div className="flex min-w-0 justify-between gap-2 text-sm">
                    <span className="min-w-0 text-muted-foreground">Shipping</span>
                    <span className="shrink-0 whitespace-nowrap">
                      {shipping === null
                        ? "Select district"
                        : shipping === 0
                          ? "Free"
                          : formatNpr(shipping)}
                    </span>
                  </div>
                  {shippingTotals?.isFreeShipping && (
                    <p className="text-xs text-green-600 dark:text-green-400">
                      🎉 Free shipping applied!
                    </p>
                  )}
                  {appliedCoupon && (
                    <div className="flex min-w-0 justify-between gap-2 text-sm">
                      <span className="min-w-0 text-muted-foreground">
                        Discount ({appliedCoupon.code})
                      </span>
                      <span className="shrink-0 whitespace-nowrap text-green-700 dark:text-green-400">
                        - {formatNpr(appliedCoupon.discountAmount)}
                      </span>
                    </div>
                  )}
                  <div className="space-y-2 rounded-md border p-3">
                    <Label htmlFor="checkout-promo-code">Promo Code</Label>
                    <div className="flex gap-2">
                      <input
                        id="checkout-promo-code"
                        value={couponInput}
                        maxLength={40}
                        onChange={(event) => {
                          setCouponInput(event.target.value);
                          setAppliedCoupon(null);
                          setCouponError("");
                        }}
                        className="min-w-0 flex-1 rounded-md border bg-background px-3 py-2 text-sm"
                        placeholder="Enter code"
                        aria-invalid={Boolean(couponError)}
                        aria-describedby={
                          couponError ? "checkout-promo-error" : undefined
                        }
                      />
                      {appliedCoupon ? (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            setAppliedCoupon(null);
                            setCouponInput("");
                            setCouponError("");
                          }}
                        >
                          Remove
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={couponLoading || !couponInput.trim()}
                          onClick={handleApplyCoupon}
                        >
                          {couponLoading ? "Applying..." : "Apply"}
                        </Button>
                      )}
                    </div>
                    {couponError && (
                      <p
                        id="checkout-promo-error"
                        className="text-sm text-destructive"
                        role="alert"
                      >
                        {couponError}
                      </p>
                    )}
                  </div>
                  <Separator />
                  <div className="flex min-w-0 justify-between gap-2 text-lg font-bold">
                    <span className="min-w-0">Total</span>
                    <span className="shrink-0 whitespace-nowrap">{formatNpr(finalTotal)}</span>
                  </div>
                </div>

                <Button
                  className="w-full"
                  size="lg"
                  onClick={() => handlePlaceOrder()}
                  disabled={
                    submitting || couponLoading || cartItems.length === 0
                  }
                >
                  {submitting ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="mr-2 h-5 w-5" />
                      Place Order
                    </>
                  )}
                </Button>

                {showDevPaymentSimulation && paymentMethod === "eSewa" && (
                  <Button
                    className="w-full"
                    variant="outline"
                    onClick={() => handlePlaceOrder(true)}
                    disabled={
                      submitting || couponLoading || cartItems.length === 0
                    }
                  >
                    Simulate eSewa Payment Success
                  </Button>
                )}

                <p className="text-xs text-center text-muted-foreground">
                  By placing an order, you agree to our terms and conditions
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
