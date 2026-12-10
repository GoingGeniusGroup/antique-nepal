"use client";

import { useEffect, useState } from "react";
import { HeroTable, HeroColumn } from "@/components/admin/hero-table";
import { PageHeader } from "@/components/admin/page-header";
import { PageTransition } from "@/components/admin/page-transition";
import { getStatusColor, formatCurrency, formatDate } from "@/lib/admin-utils";
import { OrderDetailsDialog } from "@/components/admin/order-details-dialog";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import toast from "react-hot-toast";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/**
 * Orders Management Page
 * 
 * Features:
 * - View all orders with search, sort, and pagination
 * - Update order status and payment status
 * - Process refunds and cancellations
 * - Real-time order tracking
 */

export default function OrdersPage() {
  type Row = {
    id: string;
    orderNumber: string;
    total: string;
    status: string;
    paymentStatus: string;
    paymentMethod: string;
    createdAt: string;
    user: { email: string };
    deliveryPersonId: string | null;
    deliveryPerson: { id: string; name: string | null; email: string } | null;
    deliveredAt: string | null;
    codCollectedBy: { id: string; name: string | null; email: string } | null;
    codCollectedAt: string | null;
  };
  type DeliveryUser = {
    id: string;
    name: string | null;
    email: string;
    isActive: boolean;
  };

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [showDetailsDialog, setShowDetailsDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [orderToDelete, setOrderToDelete] = useState<Row | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [deliveryPeople, setDeliveryPeople] = useState<DeliveryUser[]>([]);
  const [deliveryFilter, setDeliveryFilter] = useState("all");
  const [assigningOrderIds, setAssigningOrderIds] = useState<Set<string>>(
    new Set()
  );

  useEffect(() => {
    let active = true;
    const loadDeliveryPeople = async () => {
      try {
        const response = await fetch(
          "/api/admin/users?role=DELIVERY&pageSize=100",
          { cache: "no-store" }
        );
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || "Failed to load delivery users.");
        }
        if (active) {
          setDeliveryPeople(
            (result.data as DeliveryUser[]).filter((user) => user.isActive)
          );
        }
      } catch (error) {
        console.error("Could not load delivery users:", error);
        toast.error("Could not load delivery users.");
      }
    };
    void loadDeliveryPeople();
    return () => {
      active = false;
    };
  }, []);

  const handleAssignDelivery = async (
    orderId: string,
    deliveryPersonId: string | null
  ) => {
    setAssigningOrderIds((current) => new Set(current).add(orderId));
    try {
      const response = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deliveryPersonId }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Failed to assign delivery user.");
      }
      toast.success("Delivery assignment updated.");
      setRefreshKey((current) => current + 1);
    } catch (error) {
      console.error("Delivery assignment failed:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to assign delivery user."
      );
    } finally {
      setAssigningOrderIds((current) => {
        const next = new Set(current);
        next.delete(orderId);
        return next;
      });
    }
  };

  // View Order Details
  const handleViewOrder = (order: Row) => {
    setSelectedOrderId(order.id);
    setShowDetailsDialog(true);
  };

  // Delete Order
  const handleDeleteOrder = (order: Row) => {
    setOrderToDelete(order);
    setShowDeleteDialog(true);
  };

  // Confirm delete and call API
  const confirmDelete = async () => {
    if (!orderToDelete) return;

    try {
      console.log("Deleting order:", orderToDelete.id);
      const response = await fetch(`/api/admin/orders/${orderToDelete.id}`, {
        method: "DELETE",
      });

      console.log("Delete response status:", response.status);
      
      if (response.ok) {
        toast.success(`Order ${orderToDelete.orderNumber} deleted successfully`);
        setRefreshKey((prev) => prev + 1);
        setShowDeleteDialog(false);
        setOrderToDelete(null);
      } else {
        const error = await response.json().catch(() => ({ error: "Unknown error" }));
        console.error("Delete failed:", error);
        toast.error(error.error || "Failed to delete order");
      }
    } catch (error) {
      console.error("Error deleting order:", error);
      toast.error("Failed to delete order");
    }
  };

  // Refresh after order update
  const handleOrderUpdate = () => {
    setRefreshKey((prev) => prev + 1);
  };

  const columns: HeroColumn<Row>[] = [
    { key: "orderNumber", label: "Order #", sortable: true, render: (r: Row) => (
      <span className="font-mono text-sm font-medium">{r.orderNumber}</span>
    ) },
    { key: "user", label: "Customer", render: (r: Row) => r.user?.email || "—" },
    { key: "total", label: "Total", sortable: true, render: (r: Row) => (
      <span className="font-semibold">{formatCurrency(r.total)}</span>
    ) },
    { key: "status", label: "Status", sortable: true, render: (r: Row) => (
      <span className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${getStatusColor('order', r.status)}`}>
        {r.status}
      </span>
    ) },
    { key: "paymentStatus", label: "Payment", sortable: true, render: (r: Row) => {
      const paymentMethod = r.paymentMethod === "COD" ? "Cash on Delivery" : r.paymentMethod;
      const displayText = r.paymentStatus === "PAID" ? "PAID" : paymentMethod;
      return (
        <span className="text-sm font-medium">{displayText}</span>
      );
    } },
    { key: "createdAt", label: "Date", sortable: true, render: (r: Row) => formatDate(r.createdAt) },
    {
      key: "deliveryPerson",
      label: "Delivery / COD",
      render: (r: Row) => {
        const currentPerson =
          r.deliveryPerson &&
          !deliveryPeople.some((person) => person.id === r.deliveryPersonId)
            ? [r.deliveryPerson]
            : [];
        const people = [...currentPerson, ...deliveryPeople];
        return (
          <div className="min-w-44 space-y-2">
            <Select
              value={r.deliveryPersonId || "unassigned"}
              onValueChange={(value) =>
                void handleAssignDelivery(
                  r.id,
                  value === "unassigned" ? null : value
                )
              }
              disabled={
                r.status === "DELIVERED" || assigningOrderIds.has(r.id)
              }
            >
              <SelectTrigger aria-label={`Assign delivery for ${r.orderNumber}`}>
                <SelectValue placeholder="Unassigned" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unassigned">Unassigned</SelectItem>
                {people.map((person) => (
                  <SelectItem key={person.id} value={person.id}>
                    {person.name || person.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {r.codCollectedBy && (
              <p className="text-xs text-muted-foreground">
                Cash by {r.codCollectedBy.name || r.codCollectedBy.email}
                {r.codCollectedAt ? ` · ${formatDate(r.codCollectedAt)}` : ""}
              </p>
            )}
          </div>
        );
      },
    },
  ];

  const fetchUrl =
    deliveryFilter === "all"
      ? "/api/admin/orders"
      : `/api/admin/orders?deliveryPersonId=${encodeURIComponent(deliveryFilter)}`;

  return (
    <PageTransition>
      <div className="space-y-6">
        <PageHeader title="Orders" />
        <div className="flex flex-col gap-2 sm:max-w-sm">
          <label htmlFor="delivery-filter" className="text-sm font-medium">
            Filter by delivery person
          </label>
          <Select value={deliveryFilter} onValueChange={setDeliveryFilter}>
            <SelectTrigger id="delivery-filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All orders</SelectItem>
              <SelectItem value="unassigned">Unassigned</SelectItem>
              {deliveryPeople.map((person) => (
                <SelectItem key={person.id} value={person.id}>
                  {person.name || person.email}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <HeroTable<Row>
          key={`${refreshKey}-${deliveryFilter}`}
          title="Order Management"
          fetchUrl={fetchUrl}
          columns={columns}
          defaultSort="createdAt"
          defaultOrder="desc"
          pageSizeOptions={[10, 20, 50]}
          onEdit={handleViewOrder}
          onDelete={handleDeleteOrder}
        />
      </div>

      {/* Order Details Dialog */}
      {selectedOrderId && (
        <OrderDetailsDialog
          open={showDetailsDialog}
          onOpenChange={setShowDetailsDialog}
          orderId={selectedOrderId}
          onUpdate={handleOrderUpdate}
        />
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmationDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        onConfirm={confirmDelete}
        title="Delete Order"
        description={`Are you sure you want to delete order ${orderToDelete?.orderNumber}? This action cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        variant="destructive"
      />
    </PageTransition>
  );
}
