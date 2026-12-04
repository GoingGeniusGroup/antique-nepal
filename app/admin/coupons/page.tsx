"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { PageHeader } from "@/components/admin/page-header";
import { PageTransition } from "@/components/admin/page-transition";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/admin-utils";
import toast from "react-hot-toast";

type CouponRow = {
  id: string;
  code: string;
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount: number | null;
  expiresAt: string | null;
  maxUses: number | null;
  usedCount: number;
  isActive: boolean;
  createdAt: string;
};

type CouponForm = {
  code: string;
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: string;
  minOrderAmount: string;
  maxDiscountAmount: string;
  expiresAt: string;
  maxUses: string;
};

const initialForm: CouponForm = {
  code: "",
  discountType: "PERCENTAGE",
  discountValue: "10",
  minOrderAmount: "0",
  maxDiscountAmount: "",
  expiresAt: "",
  maxUses: "",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCouponRow(value: unknown): value is CouponRow {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.code === "string" &&
    (value.discountType === "PERCENTAGE" || value.discountType === "FIXED") &&
    typeof value.discountValue === "number" &&
    typeof value.minOrderAmount === "number" &&
    (typeof value.maxDiscountAmount === "number" ||
      value.maxDiscountAmount === null) &&
    (typeof value.expiresAt === "string" || value.expiresAt === null) &&
    (typeof value.maxUses === "number" || value.maxUses === null) &&
    typeof value.usedCount === "number" &&
    typeof value.isActive === "boolean" &&
    typeof value.createdAt === "string"
  );
}

function getErrorMessage(body: unknown, fallback: string) {
  return isRecord(body) && typeof body.error === "string"
    ? body.error
    : fallback;
}

export default function CouponsPage() {
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [form, setForm] = useState<CouponForm>(initialForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyCouponId, setBusyCouponId] = useState<string | null>(null);

  const loadCoupons = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/coupons", {
        cache: "no-store",
      });
      const result: unknown = await response.json();
      if (
        !response.ok ||
        !isRecord(result) ||
        !Array.isArray(result.coupons) ||
        !result.coupons.every(isCouponRow)
      ) {
        throw new Error(getErrorMessage(result, "Failed to load promo codes."));
      }
      setCoupons(result.coupons);
    } catch (error) {
      console.error("Failed to load promo codes:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to load promo codes."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCoupons();
  }, [loadCoupons]);

  const updateForm = <K extends keyof CouponForm>(
    key: K,
    value: CouponForm[K]
  ) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const createCoupon = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    try {
      const expiresAt = form.expiresAt
        ? new Date(form.expiresAt).toISOString()
        : null;
      const response = await fetch("/api/admin/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: form.code,
          discountType: form.discountType,
          discountValue: Number(form.discountValue),
          minOrderAmount: Number(form.minOrderAmount),
          maxDiscountAmount:
            form.discountType === "PERCENTAGE" && form.maxDiscountAmount
              ? Number(form.maxDiscountAmount)
              : null,
          expiresAt,
          maxUses: form.maxUses ? Number(form.maxUses) : null,
        }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        throw new Error(getErrorMessage(result, "Failed to create promo code."));
      }
      toast.success("Promo code created.");
      setForm(initialForm);
      await loadCoupons();
    } catch (error) {
      console.error("Failed to create promo code:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to create promo code."
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleCoupon = async (coupon: CouponRow) => {
    setBusyCouponId(coupon.id);
    try {
      const response = await fetch(`/api/admin/coupons/${coupon.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !coupon.isActive }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        throw new Error(getErrorMessage(result, "Failed to update promo code."));
      }
      toast.success(
        coupon.isActive ? "Promo code deactivated." : "Promo code activated."
      );
      await loadCoupons();
    } catch (error) {
      console.error("Failed to update promo code:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to update promo code."
      );
    } finally {
      setBusyCouponId(null);
    }
  };

  const deleteCoupon = async (coupon: CouponRow) => {
    if (!window.confirm(`Delete promo code ${coupon.code}?`)) return;
    setBusyCouponId(coupon.id);
    try {
      const response = await fetch(`/api/admin/coupons/${coupon.id}`, {
        method: "DELETE",
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        throw new Error(getErrorMessage(result, "Failed to delete promo code."));
      }
      toast.success("Promo code deleted.");
      await loadCoupons();
    } catch (error) {
      console.error("Failed to delete promo code:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to delete promo code."
      );
    } finally {
      setBusyCouponId(null);
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <PageHeader title="Promo Codes" />

        <Card>
          <CardHeader>
            <CardTitle>Create Promo Code</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={createCoupon} className="grid gap-4 md:grid-cols-2">
              <label className="space-y-1 text-sm">
                <span>Code</span>
                <input
                  required
                  minLength={3}
                  maxLength={40}
                  value={form.code}
                  onChange={(event) =>
                    updateForm("code", event.target.value.toUpperCase())
                  }
                  placeholder="FESTIVE10"
                  className="w-full rounded-md border bg-background px-3 py-2"
                />
              </label>

              <label className="space-y-1 text-sm">
                <span>Discount type</span>
                <select
                  value={form.discountType}
                  onChange={(event) => {
                    const discountType = event.target.value as
                      | "PERCENTAGE"
                      | "FIXED";
                    updateForm("discountType", discountType);
                  }}
                  className="w-full rounded-md border bg-background px-3 py-2"
                >
                  <option value="PERCENTAGE">Percentage</option>
                  <option value="FIXED">Fixed amount (NPR)</option>
                </select>
              </label>

              <label className="space-y-1 text-sm">
                <span>
                  Discount value{" "}
                  {form.discountType === "PERCENTAGE" ? "(%)" : "(NPR)"}
                </span>
                <input
                  required
                  type="number"
                  min="0.01"
                  max={form.discountType === "PERCENTAGE" ? "100" : undefined}
                  step="0.01"
                  value={form.discountValue}
                  onChange={(event) =>
                    updateForm("discountValue", event.target.value)
                  }
                  className="w-full rounded-md border bg-background px-3 py-2"
                />
              </label>

              <label className="space-y-1 text-sm">
                <span>Minimum order subtotal (NPR)</span>
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.minOrderAmount}
                  onChange={(event) =>
                    updateForm("minOrderAmount", event.target.value)
                  }
                  className="w-full rounded-md border bg-background px-3 py-2"
                />
              </label>

              {form.discountType === "PERCENTAGE" && (
                <label className="space-y-1 text-sm">
                  <span>Maximum discount cap (NPR, optional)</span>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={form.maxDiscountAmount}
                    onChange={(event) =>
                      updateForm("maxDiscountAmount", event.target.value)
                    }
                    className="w-full rounded-md border bg-background px-3 py-2"
                  />
                </label>
              )}

              <label className="space-y-1 text-sm">
                <span>Expires at (optional)</span>
                <input
                  type="datetime-local"
                  value={form.expiresAt}
                  onChange={(event) =>
                    updateForm("expiresAt", event.target.value)
                  }
                  className="w-full rounded-md border bg-background px-3 py-2"
                />
              </label>

              <label className="space-y-1 text-sm">
                <span>Maximum uses (optional)</span>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={form.maxUses}
                  onChange={(event) => updateForm("maxUses", event.target.value)}
                  className="w-full rounded-md border bg-background px-3 py-2"
                />
              </label>

              <div className="md:col-span-2">
                <Button type="submit" disabled={saving}>
                  {saving ? "Creating..." : "Create Promo Code"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Existing Promo Codes</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-muted-foreground">Loading promo codes...</p>
            ) : coupons.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No promo codes have been created.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] text-left text-sm">
                  <thead>
                    <tr className="border-b text-muted-foreground">
                      <th className="px-3 py-3 font-medium">Code</th>
                      <th className="px-3 py-3 font-medium">Discount</th>
                      <th className="px-3 py-3 font-medium">Minimum</th>
                      <th className="px-3 py-3 font-medium">Usage</th>
                      <th className="px-3 py-3 font-medium">Expires</th>
                      <th className="px-3 py-3 font-medium">Status</th>
                      <th className="px-3 py-3 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {coupons.map((coupon) => (
                      <tr key={coupon.id} className="border-b last:border-0">
                        <td className="px-3 py-3 font-mono font-semibold">
                          {coupon.code}
                        </td>
                        <td className="px-3 py-3">
                          {coupon.discountType === "PERCENTAGE"
                            ? `${coupon.discountValue}%${
                                coupon.maxDiscountAmount === null
                                  ? ""
                                  : ` (max ${formatCurrency(
                                      coupon.maxDiscountAmount
                                    )})`
                              }`
                            : formatCurrency(coupon.discountValue)}
                        </td>
                        <td className="px-3 py-3">
                          {formatCurrency(coupon.minOrderAmount)}
                        </td>
                        <td className="px-3 py-3">
                          {coupon.usedCount} / {coupon.maxUses ?? "Unlimited"}
                        </td>
                        <td className="px-3 py-3">
                          {coupon.expiresAt
                            ? new Date(coupon.expiresAt).toLocaleString()
                            : "Never"}
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={
                              coupon.isActive
                                ? "rounded-full bg-green-100 px-2 py-1 text-xs text-green-800"
                                : "rounded-full bg-muted px-2 py-1 text-xs text-muted-foreground"
                            }
                          >
                            {coupon.isActive ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={busyCouponId === coupon.id}
                              onClick={() => void toggleCoupon(coupon)}
                            >
                              {coupon.isActive ? "Deactivate" : "Activate"}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              disabled={busyCouponId === coupon.id}
                              onClick={() => void deleteCoupon(coupon)}
                            >
                              Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </PageTransition>
  );
}
