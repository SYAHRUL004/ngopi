"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  BusinessSettings,
  CartLine,
  CartState,
  CartTotals,
  Category,
  Discount,
  Order,
  OrderDiscount,
  OrderType,
  PosUser,
  Product,
  RealtimeStreamEvent,
  SecurityAuditLog,
  Shift,
  StockMovement,
  Topping,
} from "@/lib/types";
import {
  calculateCartTotals,
  generateUuid,
  isSameCartConfig,
} from "@/lib/pricing";
import {
  fetchPosSnapshot,
  FullPosSnapshot,
  resetDemoStore,
} from "@/lib/pos-service";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { createInitialDemoStore } from "@/lib/demo-data";

const SESSION_KEY = "angkringan6sks_session_user_v1";

export interface ToastMessage {
  id: string;
  type: "success" | "error" | "info";
  text: string;
}

interface PosContextValue {
  loading: boolean;
  mode: "SUPABASE_CLOUD" | "DEMO_SANDBOX";
  realtimeStatus: "CONNECTED" | "SIMULATED" | "DISCONNECTED";
  currentUser: PosUser | null;
  users: PosUser[];
  categories: Category[];
  toppings: Topping[];
  products: Product[];
  discounts: Discount[];
  orders: Order[];
  stockMovements: StockMovement[];
  shifts: Shift[];
  settings: BusinessSettings;
  auditLogs: SecurityAuditLog[];
  streamEvents: RealtimeStreamEvent[];
  snapshot: FullPosSnapshot;

  // Cart
  cart: CartState;
  cartTotals: CartTotals;
  addToCart: (line: CartLine) => void;
  updateCartQty: (key: string, qty: number) => void;
  removeFromCart: (key: string) => void;
  setOrderType: (type: OrderType) => void;
  setCustomerName: (name: string) => void;
  setTableNo: (tableNo: string) => void;
  setOrderNote: (note: string) => void;
  setOrderDiscount: (discount: OrderDiscount | null) => void;
  setExtraFeeOverride: (fee: number | null) => void;
  clearCart: () => void;

  // Session & Actions
  setSessionUser: (user: PosUser | null) => void;
  logout: () => Promise<void>;
  refreshData: () => Promise<void>;
  pushStreamEvent: (ev: Omit<RealtimeStreamEvent, "id" | "timestamp">) => void;
  resetDemo: () => Promise<void>;
  showToast: (text: string, type?: ToastMessage["type"]) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
}

const initialCart = (): CartState => ({
  lines: [],
  orderType: "TAKE_AWAY",
  customerName: "",
  tableNo: "",
  note: "",
  orderDiscount: null,
  extraFeeOverride: null,
  clientRequestId: generateUuid(),
});

const PosContext = createContext<PosContextValue | null>(null);

export function PosProvider({ children }: { children: React.ReactNode }) {
  const defaultDemo = useMemo(() => createInitialDemoStore(), []);
  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<FullPosSnapshot>({
    mode: isSupabaseConfigured() ? "SUPABASE_CLOUD" : "DEMO_SANDBOX",
    users: defaultDemo.users.map(({ pin: _p, failedAttempts: _f, ...u }) => u),
    categories: defaultDemo.categories,
    toppings: defaultDemo.toppings,
    products: defaultDemo.products,
    discounts: defaultDemo.discounts,
    orders: defaultDemo.orders,
    stockMovements: defaultDemo.stockMovements,
    shifts: defaultDemo.shifts,
    settings: defaultDemo.settings,
    auditLogs: defaultDemo.auditLogs,
  });

  const [currentUser, setCurrentUser] = useState<PosUser | null>(null);
  const [cart, setCart] = useState<CartState>(() => initialCart());
  const [realtimeStatus, setRealtimeStatus] = useState<"CONNECTED" | "SIMULATED" | "DISCONNECTED">(
    isSupabaseConfigured() ? "DISCONNECTED" : "SIMULATED"
  );
  const [streamEvents, setStreamEvents] = useState<RealtimeStreamEvent[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((text: string, type: ToastMessage["type"] = "success") => {
    const id = generateUuid();
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushStreamEvent = useCallback(
    (ev: Omit<RealtimeStreamEvent, "id" | "timestamp">) => {
      setStreamEvents((prev) => [
        {
          ...ev,
          id: generateUuid(),
          timestamp: new Date().toISOString(),
        },
        ...prev.slice(0, 49),
      ]);
    },
    []
  );

  const refreshData = useCallback(async () => {
    try {
      const next = await fetchPosSnapshot();
      setSnapshot(next);
    } catch (err) {
      console.error("Failed refreshing POS snapshot:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const setSessionUser = useCallback((user: PosUser | null) => {
    setCurrentUser(user);
    if (typeof window !== "undefined") {
      if (user) {
        window.localStorage.setItem(SESSION_KEY, JSON.stringify(user));
      } else {
        window.localStorage.removeItem(SESSION_KEY);
      }
    }
  }, []);

  const logout = useCallback(async () => {
    const sb = getSupabaseBrowserClient();
    if (sb) {
      await sb.auth.signOut().catch(() => {});
    }
    setSessionUser(null);
    setCart(initialCart());
    showToast("Berhasil keluar dari sesi kasir.", "info");
  }, [setSessionUser, showToast]);

  const resetDemo = useCallback(async () => {
    resetDemoStore();
    await refreshData();
    setCart(initialCart());
    showToast("Data demo sandbox berhasil direset ke kondisi awal.", "info");
  }, [refreshData, showToast]);

  // Initial load + session restore
  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = window.localStorage.getItem(SESSION_KEY);
        if (saved) setCurrentUser(JSON.parse(saved) as PosUser);
      } catch {
        // ignore invalid storage
      }
    }
    refreshData();
  }, [refreshData]);

  // Supabase Realtime Subscription (Live Cloud Data Streaming!)
  useEffect(() => {
    const sb = getSupabaseBrowserClient();
    if (!sb) {
      setRealtimeStatus("SIMULATED");
      pushStreamEvent({
        channel: "pos-cloud-stream",
        table: "system",
        eventType: "HEARTBEAT",
        summary: "Mode Sandbox aktif. Hubungkan Supabase env untuk WebSocket Realtime lintas perangkat.",
        payload: { mode: "DEMO_SANDBOX" },
        source: "LOCAL_SIMULATION",
      });
      return;
    }

    const scheduleRefresh = () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = setTimeout(() => {
        refreshData();
      }, 350);
    };

    const channel = sb
      .channel("angkringan6sks-realtime-stream")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        (payload) => {
          const rec = (payload.new || payload.old || {}) as Record<string, unknown>;
          pushStreamEvent({
            channel: "angkringan6sks-realtime-stream",
            table: "orders",
            eventType: payload.eventType as RealtimeStreamEvent["eventType"],
            summary: `Order ${String(rec.transaction_no ?? "#" + rec.id)} → ${String(rec.status ?? payload.eventType)}`,
            payload: rec,
            source: "SUPABASE_REALTIME",
          });
          scheduleRefresh();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "inventory" },
        (payload) => {
          const rec = (payload.new || payload.old || {}) as Record<string, unknown>;
          pushStreamEvent({
            channel: "angkringan6sks-realtime-stream",
            table: "inventory",
            eventType: payload.eventType as RealtimeStreamEvent["eventType"],
            summary: `Stok produk #${String(rec.product_id)} diperbarui → ${String(rec.quantity)} pcs`,
            payload: rec,
            source: "SUPABASE_REALTIME",
          });
          scheduleRefresh();
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "security_audit_logs" },
        (payload) => {
          const rec = (payload.new || {}) as Record<string, unknown>;
          pushStreamEvent({
            channel: "angkringan6sks-realtime-stream",
            table: "security_audit_logs",
            eventType: "INSERT",
            summary: `Audit [${String(rec.action)}]: ${String(rec.details ?? "")}`,
            payload: rec,
            source: "SUPABASE_REALTIME",
          });
          scheduleRefresh();
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setRealtimeStatus("CONNECTED");
          pushStreamEvent({
            channel: "angkringan6sks-realtime-stream",
            table: "realtime",
            eventType: "HEARTBEAT",
            summary: "Terhubung ke Supabase Realtime WebSocket (orders, inventory, audit_logs).",
            payload: { status },
            source: "SUPABASE_REALTIME",
          });
        } else if (status === "CLOSED" || status === "CHANNEL_ERROR") {
          setRealtimeStatus("DISCONNECTED");
        }
      });

    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      sb.removeChannel(channel);
    };
  }, [pushStreamEvent, refreshData]);

  // Cart operations
  const addToCart = useCallback((line: CartLine) => {
    setCart((prev) => {
      const existing = prev.lines.find((l) => isSameCartConfig(l, line));
      const lines = existing
        ? prev.lines.map((l) =>
            l.key === existing.key ? { ...l, quantity: l.quantity + line.quantity } : l
          )
        : [...prev.lines, line];
      return { ...prev, lines, clientRequestId: generateUuid() };
    });
  }, []);

  const updateCartQty = useCallback((key: string, qty: number) => {
    setCart((prev) => ({
      ...prev,
      lines:
        qty <= 0
          ? prev.lines.filter((l) => l.key !== key)
          : prev.lines.map((l) => (l.key === key ? { ...l, quantity: Math.min(999, qty) } : l)),
      clientRequestId: generateUuid(),
    }));
  }, []);

  const removeFromCart = useCallback((key: string) => {
    setCart((prev) => ({
      ...prev,
      lines: prev.lines.filter((l) => l.key !== key),
      clientRequestId: generateUuid(),
    }));
  }, []);

  const setOrderType = useCallback((orderType: OrderType) => {
    setCart((prev) => ({
      ...prev,
      orderType,
      tableNo: orderType === "TAKE_AWAY" ? "" : prev.tableNo,
    }));
  }, []);

  const setCustomerName = useCallback((customerName: string) => {
    setCart((prev) => ({ ...prev, customerName: customerName.slice(0, 40) }));
  }, []);

  const setTableNo = useCallback((tableNo: string) => {
    setCart((prev) => ({ ...prev, tableNo: tableNo.slice(0, 10) }));
  }, []);

  const setOrderNote = useCallback((note: string) => {
    setCart((prev) => ({ ...prev, note: note.slice(0, 200) }));
  }, []);

  const setOrderDiscount = useCallback((orderDiscount: OrderDiscount | null) => {
    setCart((prev) => ({ ...prev, orderDiscount }));
  }, []);

  const setExtraFeeOverride = useCallback((extraFeeOverride: number | null) => {
    setCart((prev) => ({ ...prev, extraFeeOverride }));
  }, []);

  const clearCart = useCallback(() => {
    setCart(initialCart());
  }, []);

  const cartTotals = useMemo(() => {
    const activePromos = snapshot.discounts.filter((d) => d.is_active);
    const fee = cart.extraFeeOverride ?? snapshot.settings.default_extra_fee ?? 0;
    return calculateCartTotals(cart.lines, activePromos, cart.orderDiscount, fee);
  }, [cart, snapshot.discounts, snapshot.settings.default_extra_fee]);

  const value: PosContextValue = {
    loading,
    mode: snapshot.mode,
    realtimeStatus,
    currentUser,
    users: snapshot.users,
    categories: snapshot.categories,
    toppings: snapshot.toppings,
    products: snapshot.products,
    discounts: snapshot.discounts,
    orders: snapshot.orders,
    stockMovements: snapshot.stockMovements,
    shifts: snapshot.shifts,
    settings: snapshot.settings,
    auditLogs: snapshot.auditLogs,
    streamEvents,
    snapshot,
    cart,
    cartTotals,
    addToCart,
    updateCartQty,
    removeFromCart,
    setOrderType,
    setCustomerName,
    setTableNo,
    setOrderNote,
    setOrderDiscount,
    setExtraFeeOverride,
    clearCart,
    setSessionUser,
    logout,
    refreshData,
    pushStreamEvent,
    resetDemo,
    showToast,
    toasts,
    dismissToast,
  };

  return <PosContext.Provider value={value}>{children}</PosContext.Provider>;
}

export function usePos(): PosContextValue {
  const ctx = useContext(PosContext);
  if (!ctx) throw new Error("usePos must be used inside PosProvider");
  return ctx;
}
