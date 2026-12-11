export type GuestCartItem = {
  productId: string;
  variantId: string | null;
  quantity: number;
};

const GUEST_CART_KEY = "guestCartItems";
let syncInProgress: Promise<number> | null = null;
let cartCountVersion = 0;

function dispatchCartUpdated() {
  cartCountVersion += 1;
  window.dispatchEvent(new Event("cartUpdated"));
}

export function getCartCountVersion() {
  return cartCountVersion;
}

export function getStoredCartCount() {
  if (typeof window === "undefined") return 0;

  const count = Number.parseInt(localStorage.getItem("cartCount") || "0", 10);
  return Number.isSafeInteger(count) ? Math.max(0, count) : 0;
}

export function updateStoredCartCount(delta: number, resetVisited = false) {
  const count = Math.max(0, getStoredCartCount() + delta);
  localStorage.setItem("cartCount", count.toString());
  if (resetVisited) localStorage.removeItem("cartVisited");
  dispatchCartUpdated();
  return count;
}

function isGuestCartItem(value: unknown): value is GuestCartItem {
  return (
    typeof value === "object" &&
    value !== null &&
    "productId" in value &&
    typeof value.productId === "string" &&
    value.productId.length > 0 &&
    "variantId" in value &&
    (value.variantId === null || typeof value.variantId === "string") &&
    "quantity" in value &&
    typeof value.quantity === "number" &&
    Number.isSafeInteger(value.quantity) &&
    value.quantity > 0
  );
}

function getGuestItems(): GuestCartItem[] {
  try {
    const stored = localStorage.getItem(GUEST_CART_KEY);
    if (!stored) return [];

    const value: unknown = JSON.parse(stored);
    if (!Array.isArray(value)) return [];

    const items = new Map<string, GuestCartItem>();
    for (const item of value as unknown[]) {
      if (!isGuestCartItem(item)) continue;

      const variantId = item.variantId;
      const key = `${item.productId}:${variantId ?? ""}`;
      const existing = items.get(key);
      items.set(key, {
        productId: item.productId,
        variantId,
        quantity: (existing?.quantity ?? 0) + item.quantity,
      });
    }

    return [...items.values()];
  } catch (error) {
    console.error("Failed to read guest cart:", error);
    return [];
  }
}

function saveGuestItems(items: GuestCartItem[]) {
  const count = items.reduce((total, item) => total + item.quantity, 0);
  if (items.length > 0) {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
  } else {
    localStorage.removeItem(GUEST_CART_KEY);
  }
  localStorage.setItem("cartCount", count.toString());
  dispatchCartUpdated();
}

export function getGuestCartCount() {
  return getGuestItems().reduce((total, item) => total + item.quantity, 0);
}

export function addGuestCartItem(
  productId: string,
  variantId: string | null,
  quantity: number
) {
  const items = getGuestItems();
  const existingItem = items.find(
    (item) =>
      item.productId === productId && item.variantId === variantId
  );

  if (existingItem) {
    existingItem.quantity += quantity;
  } else {
    items.push({ productId, variantId, quantity });
  }
  saveGuestItems(items);
}

function subtractSyncedItems(
  currentItems: GuestCartItem[],
  syncedItems: GuestCartItem[]
) {
  const remaining = currentItems.map((item) => ({ ...item }));

  for (const syncedItem of syncedItems) {
    const item = remaining.find(
      (candidate) =>
        candidate.productId === syncedItem.productId &&
        candidate.variantId === syncedItem.variantId
    );
    if (!item) continue;

    item.quantity -= syncedItem.quantity;
  }

  return remaining.filter((item) => item.quantity > 0);
}

async function syncGuestItems() {
  const itemsToSync = getGuestItems();
  if (itemsToSync.length === 0) return 0;

  const response = await fetch("/api/cart/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items: itemsToSync }),
  });
  const result: unknown = await response.json();

  if (
    !response.ok ||
    typeof result !== "object" ||
    result === null ||
    !("cartCount" in result) ||
    typeof result.cartCount !== "number"
  ) {
    const message =
      typeof result === "object" &&
      result !== null &&
      "error" in result &&
      typeof result.error === "string"
        ? result.error
        : "Unable to sync your guest cart.";
    throw new Error(message);
  }

  const remainingItems = subtractSyncedItems(getGuestItems(), itemsToSync);
  saveGuestItems(remainingItems);
  const totalCount =
    result.cartCount +
    remainingItems.reduce((total, item) => total + item.quantity, 0);
  localStorage.setItem("cartCount", totalCount.toString());
  dispatchCartUpdated();
  return totalCount;
}

export function syncGuestCartToServer() {
  if (typeof window === "undefined") return Promise.resolve(0);
  if (!syncInProgress) {
    syncInProgress = syncGuestItems().finally(() => {
      syncInProgress = null;
    });
  }
  return syncInProgress;
}
