"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { cartLineId } from "@/lib/offers";

export type CartItem = {
  productId: string;
  slug: string;
  name: string;
  image: string | null;
  variantId: string;
  variantLabel: string;
  price: number;
  quantity: number;
  /** The free gift chosen with this line, when the product offered a choice. */
  giftChoice?: string | null;
  /**
   * Whether this product may be paid for on delivery. Recorded when the line
   * is added so the checkout knows which methods to offer without a round
   * trip; the server re-checks it against the database before taking an
   * order, so a stale value here can only hide a method, never allow one.
   */
  codAllowed?: boolean;
};

type CartContextValue = {
  items: CartItem[];
  addItem: (item: Omit<CartItem, "quantity">, quantity?: number) => void;
  /** Lines are addressed by their line id, not their variant — see below. */
  removeItem: (lineId: string) => void;
  updateQuantity: (lineId: string, quantity: number) => void;
  clearCart: () => void;
  subtotal: number;
  count: number;
};

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "elarenza_cart_v1";

/**
 * Two of the same bundle with different free gifts are different lines, so a
 * line is identified by variant *and* gift rather than by variant alone.
 *
 * A cart saved before gifts existed has no choice recorded, so its lines key
 * on the variant exactly as they did before and survive the upgrade. The
 * storage key is therefore left at v1 on purpose.
 */
export function lineIdOf(item: Pick<CartItem, "variantId" | "giftChoice">): string {
  return cartLineId(item.variantId, item.giftChoice);
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setItems(JSON.parse(raw));
    } catch {
      // ignore corrupt cart data
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items, hydrated]);

  const addItem = useCallback<CartContextValue["addItem"]>((item, quantity = 1) => {
    setItems((prev) => {
      const id = lineIdOf(item);
      const existing = prev.find((i) => lineIdOf(i) === id);
      if (existing) {
        return prev.map((i) =>
          lineIdOf(i) === id ? { ...i, quantity: i.quantity + quantity } : i
        );
      }
      return [...prev, { ...item, quantity }];
    });
  }, []);

  const removeItem = useCallback((lineId: string) => {
    setItems((prev) => prev.filter((i) => lineIdOf(i) !== lineId));
  }, []);

  const updateQuantity = useCallback((lineId: string, quantity: number) => {
    setItems((prev) =>
      quantity <= 0
        ? prev.filter((i) => lineIdOf(i) !== lineId)
        : prev.map((i) => (lineIdOf(i) === lineId ? { ...i, quantity } : i))
    );
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const subtotal = useMemo(
    () => items.reduce((sum, i) => sum + i.price * i.quantity, 0),
    [items]
  );
  const count = useMemo(
    () => items.reduce((sum, i) => sum + i.quantity, 0),
    [items]
  );

  const value = useMemo(
    () => ({ items, addItem, removeItem, updateQuantity, clearCart, subtotal, count }),
    [items, addItem, removeItem, updateQuantity, clearCart, subtotal, count]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within a CartProvider");
  return ctx;
}
