"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { signOut, useSession } from "next-auth/react";
import {
  Check,
  CheckCircle2,
  Copy,
  LogOut,
  MapPin,
  Package,
  Phone,
  Search,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type DeliveryOrder = {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string | null;
  total: string;
  createdAt: string;
  deliveredAt: string | null;
  codCollectedAt: string | null;
  customerName: string;
  phone: string;
  address: string;
  items: Array<{
    id: string;
    productName: string;
    variantName: string;
    quantity: number;
  }>;
  deliveryPerson: { id: string; name: string | null; email: string } | null;
  codCollectedBy: { id: string; name: string | null; email: string } | null;
};

type DeliveryData = {
  pendingOrders: DeliveryOrder[];
  completedOrders: DeliveryOrder[];
  showingUnassignedFallback: boolean;
  summary: {
    pendingCodOrders: number;
    completedToday: number;
    cashCollectedToday: number;
  };
};

const COD_METHODS = ["Cash on Delivery", "COD"];

function isCod(order: DeliveryOrder) {
  return order.paymentMethod !== null && COD_METHODS.includes(order.paymentMethod);
}

function formatCurrency(value: string | number) {
  return `Rs. ${Number(value).toLocaleString("en-NP", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-NP", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function DeliveryDashboard() {
  const { data: session } = useSession();
  const [data, setData] = useState<DeliveryData | null>(null);
  const [activeTab, setActiveTab] = useState<"pending" | "completed">("pending");
  const [loading, setLoading] = useState(true);
  const [completingOrderId, setCompletingOrderId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [confirmationOrder, setConfirmationOrder] = useState<DeliveryOrder | null>(
    null
  );
  const [copiedAddressOrderId, setCopiedAddressOrderId] = useState<string | null>(
    null
  );

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/delivery/orders", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Could not load delivery orders.");
      }
      setData(result as DeliveryData);
    } catch (loadError) {
      const message =
        loadError instanceof Error
          ? loadError.message
          : "Could not load delivery orders.";
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const completeOrder = async (order: DeliveryOrder) => {
    setCompletingOrderId(order.id);
    try {
      const response = await fetch(
        `/api/delivery/orders/${encodeURIComponent(order.id)}/complete`,
        { method: "PATCH" }
      );
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Could not complete this delivery.");
      }
      await loadOrders();
      setConfirmationOrder(null);
    } catch (completeError) {
      const message =
        completeError instanceof Error
          ? completeError.message
          : "Could not complete this delivery.";
      setError(message);
    } finally {
      setCompletingOrderId(null);
    }
  };

  const copyAddress = async (order: DeliveryOrder) => {
    try {
      await navigator.clipboard.writeText(order.address);
      setCopiedAddressOrderId(order.id);
      window.setTimeout(() => setCopiedAddressOrderId(null), 1800);
    } catch (copyError) {
      const message =
        copyError instanceof Error
          ? copyError.message
          : "Could not copy this address.";
      setError(message);
    }
  };

  const pendingOrders = data?.pendingOrders ?? [];
  const completedOrders = data?.completedOrders ?? [];
  const orders = activeTab === "pending" ? pendingOrders : completedOrders;
  const normalizedSearch = searchTerm.trim().toLocaleLowerCase();
  const filteredOrders = normalizedSearch
    ? orders.filter((order) =>
        [
          order.id,
          order.orderNumber,
          order.customerName,
          order.phone,
          order.address,
        ].some((value) => value.toLocaleLowerCase().includes(normalizedSearch))
      )
    : orders;
  const role = session?.user?.role ?? "DELIVERY";

  return (
    <main className="min-h-dvh bg-slate-50 px-4 py-5 pt-6 text-slate-900 sm:px-6 sm:pt-8 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <Image
                src="/sitelogo/1795511424907-alena%20collection%20logo.jpg"
                alt=""
                width={44}
                height={44}
                sizes="44px"
                className="h-10 w-10 shrink-0 rounded-md object-contain sm:h-11 sm:w-11"
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-slate-500 sm:text-sm">
                  Alena Collection
                </p>
                <h1 className="text-lg font-bold leading-tight sm:text-xl">
                  Delivery Portal
                </h1>
              </div>
              <span className="hidden rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold tracking-wide text-amber-900 sm:inline-flex">
                {role}
              </span>
            </div>
            <Button
              type="button"
              variant="outline"
              className="h-10 shrink-0 px-3 sm:px-4"
              onClick={() => signOut({ callbackUrl: "/login" })}
            >
              <LogOut className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <div className="min-w-0">
              <p className="text-xs text-slate-500">Signed in as</p>
              <p className="truncate text-sm font-semibold">
                {session?.user?.name || session?.user?.email || "Delivery staff"}
              </p>
            </div>
            <span className="inline-flex shrink-0 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold tracking-wide text-amber-900 sm:hidden">
              {role}
            </span>
          </div>
        </header>

        <section
          aria-label="Delivery summary"
          className="grid gap-3 sm:grid-cols-3"
        >
          <SummaryCard
            icon={<Package className="h-5 w-5" />}
            label="Assigned / Pending COD Orders"
            value={data?.summary.pendingCodOrders ?? "—"}
          />
          <SummaryCard
            icon={<CheckCircle2 className="h-5 w-5" />}
            label="Completed Deliveries Today"
            value={data?.summary.completedToday ?? "—"}
          />
          <SummaryCard
            icon={<Wallet className="h-5 w-5" />}
            label="Cash Collected Today"
            value={formatCurrency(data?.summary.cashCollectedToday ?? 0)}
          />
        </section>

        <section className="space-y-4">
          <div className="flex gap-2 rounded-xl bg-slate-200/70 p-1">
            <button
              type="button"
              onClick={() => setActiveTab("pending")}
              className={`flex-1 rounded-lg px-4 py-3 text-sm font-semibold ${
                activeTab === "pending"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600"
              }`}
            >
              Pending Delivery ({pendingOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("completed")}
              className={`flex-1 rounded-lg px-4 py-3 text-sm font-semibold ${
                activeTab === "completed"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600"
              }`}
            >
              Completed / Delivered ({completedOrders.length})
            </button>
          </div>

          <label className="relative block">
            <span className="sr-only">Search delivery orders</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search by order ID, customer, phone, city or ward"
              className="h-12 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-sm outline-none transition focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
            />
          </label>

          {activeTab === "pending" && data?.showingUnassignedFallback && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              No active orders are assigned to you yet. Showing unassigned COD
              orders that can be delivered.
            </p>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900"
            >
              <span>{error}</span>
              <Button type="button" variant="outline" onClick={() => void loadOrders()}>
                Retry
              </Button>
            </div>
          )}

          {loading ? (
            <div className="rounded-2xl bg-white p-8 text-center text-slate-500 shadow-sm">
              Loading orders…
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="rounded-2xl bg-white p-8 text-center text-slate-500 shadow-sm">
              {normalizedSearch
                ? "No orders match your search."
                : activeTab === "pending"
                  ? "No pending deliveries."
                  : "No completed deliveries yet."}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((order) => (
                <article
                  key={order.id}
                  className="space-y-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="font-mono text-lg font-bold">
                        {order.orderNumber}
                      </h2>
                      <p className="mt-1 text-sm text-slate-500">
                        Ordered {formatDate(order.createdAt)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs font-semibold">
                      <StatusBadge
                        label="Order"
                        value={order.status}
                        tone={getOrderStatusTone(order.status)}
                      />
                      <StatusBadge
                        label={isCod(order) ? "COD" : "Payment"}
                        value={
                          isCod(order)
                            ? order.paymentStatus === "PAID"
                              ? "PAID"
                              : "UNPAID"
                            : order.paymentStatus
                        }
                        tone={
                          order.paymentStatus === "PAID" ? "green" : "amber"
                        }
                      />
                      <StatusBadge
                        label="Method"
                        value={order.paymentMethod || "Unknown"}
                        tone="slate"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <p className="font-semibold">{order.customerName}</p>
                      {order.phone ? (
                        <a
                          href={`tel:${order.phone.replace(/[^\d+]/g, "")}`}
                          className="mt-1 inline-flex items-center gap-2 text-sm font-medium text-blue-700 underline"
                        >
                          <Phone className="h-4 w-4" />
                          {order.phone}
                        </a>
                      ) : (
                        <p className="mt-1 text-sm text-slate-500">No phone provided</p>
                      )}
                      <p className="mt-3 flex gap-2 text-sm text-slate-700">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{order.address || "No shipping address provided"}</span>
                      </p>
                      {order.address && (
                        <div className="mt-2 flex flex-wrap items-center gap-2 pl-6">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8"
                            onClick={() => void copyAddress(order)}
                          >
                            {copiedAddressOrderId === order.id ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            {copiedAddressOrderId === order.id
                              ? "Copied!"
                              : "Copy Address"}
                          </Button>
                          <a
                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.address)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-8 items-center rounded-md px-2 text-xs font-semibold text-blue-700 underline underline-offset-2 hover:text-blue-900"
                          >
                            Open in Maps
                          </a>
                        </div>
                      )}
                    </div>
                    <div className="rounded-xl bg-slate-50 p-4">
                      <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
                        <Package className="h-4 w-4" />
                        Items
                      </p>
                      <ul className="space-y-2 text-sm">
                        {order.items.map((item) => (
                          <li key={item.id} className="flex justify-between gap-3">
                            <span>
                              {item.productName}
                              {item.variantName ? ` · ${item.variantName}` : ""}
                            </span>
                            <span className="shrink-0 font-semibold">× {item.quantity}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      {isCod(order) && order.paymentStatus === "PENDING" ? (
                        <>
                          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                            Cash amount to collect
                          </p>
                          <p className="text-2xl font-extrabold text-emerald-950">
                            {formatCurrency(order.total)}
                          </p>
                        </>
                      ) : isCod(order) && order.paymentStatus === "PAID" ? (
                        <>
                          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                            Cash collected
                          </p>
                          <p className="text-2xl font-extrabold text-emerald-950">
                            {formatCurrency(order.total)}
                          </p>
                        </>
                      ) : order.paymentStatus === "PAID" ? (
                        <p className="font-bold text-emerald-950">
                          Already Paid Online
                        </p>
                      ) : (
                        <p className="font-semibold text-slate-700">
                          No cash collection is available for this payment.
                        </p>
                      )}
                      {order.codCollectedBy && (
                        <p className="mt-1 text-xs text-emerald-900">
                          Collected by {order.codCollectedBy.name || order.codCollectedBy.email}
                          {order.codCollectedAt ? ` · ${formatDate(order.codCollectedAt)}` : ""}
                        </p>
                      )}
                    </div>
                    {activeTab === "pending" &&
                      isCod(order) &&
                      order.paymentStatus === "PENDING" && (
                        <Button
                          type="button"
                          className="min-h-12 w-full bg-emerald-700 text-white hover:bg-emerald-800 sm:w-auto"
                          disabled={completingOrderId === order.id}
                          onClick={() => setConfirmationOrder(order)}
                        >
                          <CheckCircle2 className="mr-2 h-4 w-4" />
                          Confirm Cash Received & Mark Delivered
                        </Button>
                      )}
                  </div>

                  {activeTab === "completed" && (
                    <p className="text-sm text-slate-600">
                      Delivered {formatDate(order.deliveredAt)}
                      {order.codCollectedBy
                        ? ` · Cash collected by ${order.codCollectedBy.name || order.codCollectedBy.email}`
                        : ""}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      <Dialog
        open={confirmationOrder !== null}
        onOpenChange={(open) => {
          if (!open && completingOrderId === null) {
            setConfirmationOrder(null);
          }
        }}
      >
        <DialogContent className="max-w-md rounded-2xl p-5 sm:p-6">
          <DialogHeader>
            <DialogTitle>Confirm cash received?</DialogTitle>
            <DialogDescription>
              Verify the order and cash amount before marking this delivery complete.
            </DialogDescription>
          </DialogHeader>
          {confirmationOrder && (
            <div className="space-y-3 rounded-xl bg-slate-50 p-4">
              <div className="flex items-start justify-between gap-4 text-sm">
                <span className="text-slate-500">Order ID</span>
                <span className="text-right font-mono font-semibold text-slate-900">
                  {confirmationOrder.orderNumber}
                </span>
              </div>
              <div className="flex items-start justify-between gap-4 text-sm">
                <span className="text-slate-500">Customer</span>
                <span className="text-right font-semibold text-slate-900">
                  {confirmationOrder.customerName}
                </span>
              </div>
              <div className="flex items-start justify-between gap-4 border-t border-slate-200 pt-3">
                <span className="text-sm text-slate-500">Cash to collect</span>
                <span className="text-right text-lg font-extrabold text-emerald-800">
                  {formatCurrency(confirmationOrder.total)}
                </span>
              </div>
            </div>
          )}
          <DialogFooter className="sm:flex-row">
            <Button
              type="button"
              variant="outline"
              disabled={completingOrderId !== null}
              onClick={() => setConfirmationOrder(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="bg-emerald-700 text-white hover:bg-emerald-800"
              disabled={
                confirmationOrder === null || completingOrderId !== null
              }
              onClick={() => {
                if (confirmationOrder) void completeOrder(confirmationOrder);
              }}
            >
              <CheckCircle2 className="h-4 w-4" />
              {completingOrderId ? "Saving…" : "Confirm & Mark Delivered"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}

function SummaryCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
}) {
  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-5">
      <div className="flex items-center gap-2 text-sm text-slate-500">
        {icon}
        <span>{label}</span>
      </div>
      <p className="mt-3 text-2xl font-bold text-slate-900">{value}</p>
    </div>
  );
}

function getOrderStatusTone(status: string): "green" | "amber" | "rose" | "slate" {
  if (status === "DELIVERED") return "green";
  if (status === "PENDING" || status === "PROCESSING") return "amber";
  if (status === "CANCELLED" || status === "FAILED") return "rose";
  return "slate";
}

function StatusBadge({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "green" | "amber" | "rose" | "slate";
}) {
  const tones = {
    green: "bg-emerald-100 text-emerald-800",
    amber: "bg-amber-100 text-amber-900",
    rose: "bg-rose-100 text-rose-800",
    slate: "bg-slate-100 text-slate-700",
  };

  return (
    <span className={`rounded-full px-3 py-1 ${tones[tone]}`}>
      {label}: {value}
    </span>
  );
}
