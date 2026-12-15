import { getSupabaseBrowserClient, isSupabaseConfigured } from "./supabase/client";
import { createInitialDemoStore, DemoStore } from "./demo-data";
import {
  BusinessSettings,
  CartState,
  CashMovementType,
  Category,
  Discount,
  DiscountScope,
  DiscountType,
  Order,
  OrderStatus,
  PaymentMethod,
  PosUser,
  Product,
  ProductType,
  SecurityAuditLog,
  Shift,
  StockMovement,
  StorageFileItem,
  Topping,
  UserRole,
} from "./types";
import {
  calculateCartTotals,
  calculateExpectedCash,
  calculateStockRequirements,
  getCartLineSubtotal,
  getCartLineUnitPrice,
} from "./pricing";
import { compactDateYYYYMMDD, formatRupiah } from "./money";

const DEMO_STORAGE_KEY = "angkringan6sks_cloud_demo_v1";

function loadDemoStore(): DemoStore {
  if (typeof window === "undefined") return createInitialDemoStore();
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) {
      const initial = createInitialDemoStore();
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return JSON.parse(raw) as DemoStore;
  } catch {
    return createInitialDemoStore();
  }
}

function saveDemoStore(store: DemoStore): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota errors
  }
}

export function resetDemoStore(): DemoStore {
  const initial = createInitialDemoStore();
  saveDemoStore(initial);
  return initial;
}

export interface FullPosSnapshot {
  mode: "SUPABASE_CLOUD" | "DEMO_SANDBOX";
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
}

export interface ProductSavePayload {
  id?: number;
  category_id: number;
  name: string;
  description: string;
  image_url: string | null;
  base_price: number;
  cost_price: number | null;
  product_type: ProductType;
  has_sugar_option: boolean;
  has_ice_option: boolean;
  track_stock: boolean;
  is_available: boolean;
  is_active: boolean;
  sizes: Array<{ name: string; extra_price: number; is_default: boolean }>;
  topping_ids: number[];
  bundle_items: Array<{ component_product_id: number; quantity: number }>;
  initial_stock?: number;
  min_stock?: number;
}

export interface CheckoutPayload {
  cart: CartState;
  paymentMethod: PaymentMethod;
  amountReceived: number;
  paymentReference: string | null;
  cashier: PosUser;
}

// -----------------------------------------------------------------------------
// FETCH FULL SNAPSHOT
// -----------------------------------------------------------------------------
export async function fetchPosSnapshot(): Promise<FullPosSnapshot> {
  const sb = getSupabaseBrowserClient();
  if (!sb) {
    const d = loadDemoStore();
    return {
      mode: "DEMO_SANDBOX",
      users: d.users.map(({ pin: _p, failedAttempts: _f, ...u }) => u),
      categories: d.categories,
      toppings: d.toppings,
      products: d.products,
      discounts: d.discounts,
      orders: d.orders,
      stockMovements: d.stockMovements,
      shifts: d.shifts,
      settings: d.settings,
      auditLogs: d.auditLogs,
    };
  }

  const [
    usersRes,
    catsRes,
    topsRes,
    prodsRes,
    sizesRes,
    prodTopsRes,
    bundlesRes,
    invRes,
    discRes,
    ordersRes,
    itemsRes,
    optsRes,
    paysRes,
    movesRes,
    shiftsRes,
    cashMovesRes,
    settingsRes,
    auditRes,
  ] = await Promise.all([
    sb.rpc("get_pos_login_users"),
    sb.from("categories").select("*").order("sort_order").order("id"),
    sb.from("toppings").select("*").order("id"),
    sb.from("products").select("*").order("sort_order").order("id"),
    sb.from("product_sizes").select("*").order("sort_order").order("id"),
    sb.from("product_toppings").select("*"),
    sb.from("bundle_items").select("*"),
    sb.from("inventory").select("*"),
    sb.from("discounts").select("*").order("id"),
    sb.from("orders").select("*").order("created_at", { ascending: false }).limit(300),
    sb.from("order_items").select("*").order("id"),
    sb.from("order_item_options").select("*").order("id"),
    sb.from("payments").select("*").order("id"),
    sb.from("stock_movements").select("*").order("created_at", { ascending: false }).limit(200),
    sb.from("shifts").select("*").order("opened_at", { ascending: false }).limit(50),
    sb.from("cash_movements").select("*").order("created_at", { ascending: false }).limit(200),
    sb.from("business_settings").select("*").eq("id", 1).maybeSingle(),
    sb.from("security_audit_logs").select("*").order("created_at", { ascending: false }).limit(100),
  ]);

  const categories = (catsRes.data ?? []) as Category[];
  const toppings = (topsRes.data ?? []) as Topping[];
  const rawProds = (prodsRes.data ?? []) as Array<Record<string, unknown>>;
  const rawSizes = (sizesRes.data ?? []) as Array<{
    id: number;
    product_id: number;
    name: string;
    extra_price: number;
    is_default: boolean;
    sort_order: number;
  }>;
  const rawProdTops = (prodTopsRes.data ?? []) as Array<{ product_id: number; topping_id: number }>;
  const rawBundles = (bundlesRes.data ?? []) as Array<{
    bundle_product_id: number;
    component_product_id: number;
    quantity: number;
  }>;
  const rawInv = (invRes.data ?? []) as Array<{
    product_id: number;
    quantity: number;
    min_stock: number;
    unit: string;
    updated_at: string;
  }>;

  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const topMap = new Map(toppings.map((t) => [t.id, t]));
  const prodNameMap = new Map(rawProds.map((p) => [Number(p.id), String(p.name)]));
  const invMap = new Map(rawInv.map((i) => [Number(i.product_id), i]));

  const products: Product[] = rawProds.map((p) => {
    const id = Number(p.id);
    return {
      id,
      category_id: Number(p.category_id),
      category_name: catMap.get(Number(p.category_id)) ?? "",
      name: String(p.name),
      description: String(p.description ?? ""),
      image_url: (p.image_url as string | null) ?? null,
      base_price: Number(p.base_price),
      cost_price: p.cost_price !== null && p.cost_price !== undefined ? Number(p.cost_price) : null,
      product_type: p.product_type as ProductType,
      has_sugar_option: Boolean(p.has_sugar_option),
      has_ice_option: Boolean(p.has_ice_option),
      track_stock: Boolean(p.track_stock),
      is_available: Boolean(p.is_available),
      is_active: Boolean(p.is_active),
      sort_order: Number(p.sort_order ?? 0),
      sizes: rawSizes.filter((s) => Number(s.product_id) === id),
      toppings: rawProdTops
        .filter((pt) => Number(pt.product_id) === id)
        .map((pt) => topMap.get(Number(pt.topping_id)))
        .filter((t): t is Topping => Boolean(t)),
      bundle_items: rawBundles
        .filter((b) => Number(b.bundle_product_id) === id)
        .map((b) => ({
          ...b,
          component_name: prodNameMap.get(Number(b.component_product_id)) ?? `#${b.component_product_id}`,
        })),
      inventory: invMap.get(id) ?? null,
    };
  });

  const rawOpts = (optsRes.data ?? []) as Array<{
    id: number;
    order_item_id: number;
    option_type: string;
    name: string;
    price: number;
  }>;
  const rawItems = (itemsRes.data ?? []) as Array<Record<string, unknown>>;
  const rawPays = (paysRes.data ?? []) as Array<Record<string, unknown>>;

  const optsByItem = new Map<number, typeof rawOpts>();
  for (const o of rawOpts) {
    const arr = optsByItem.get(Number(o.order_item_id)) ?? [];
    arr.push(o);
    optsByItem.set(Number(o.order_item_id), arr);
  }

  const itemsByOrder = new Map<number, Order["items"]>();
  for (const it of rawItems) {
    const oid = Number(it.order_id);
    const arr = itemsByOrder.get(oid) ?? [];
    arr.push({
      id: Number(it.id),
      order_id: oid,
      product_id: it.product_id ? Number(it.product_id) : null,
      product_name: String(it.product_name),
      category_name: String(it.category_name),
      product_type: it.product_type as ProductType,
      size_name: (it.size_name as string | null) ?? null,
      size_extra: Number(it.size_extra ?? 0),
      sugar_level: (it.sugar_level as Order["items"][0]["sugar_level"]) ?? null,
      ice_level: (it.ice_level as Order["items"][0]["ice_level"]) ?? null,
      note: (it.note as string | null) ?? null,
      bundle_summary: (it.bundle_summary as string | null) ?? null,
      base_price: Number(it.base_price ?? 0),
      unit_price: Number(it.unit_price ?? 0),
      quantity: Number(it.quantity ?? 1),
      subtotal: Number(it.subtotal ?? 0),
      discount_amount: Number(it.discount_amount ?? 0),
      cost_price: it.cost_price !== null && it.cost_price !== undefined ? Number(it.cost_price) : null,
      options: (optsByItem.get(Number(it.id)) ?? []).map((o) => ({
        id: Number(o.id),
        order_item_id: Number(o.order_item_id),
        option_type: o.option_type,
        name: o.name,
        price: Number(o.price),
      })),
    });
    itemsByOrder.set(oid, arr);
  }

  const paysByOrder = new Map<number, Order["payments"]>();
  for (const pay of rawPays) {
    const oid = Number(pay.order_id);
    const arr = paysByOrder.get(oid) ?? [];
    arr.push({
      id: Number(pay.id),
      order_id: oid,
      method: pay.method as PaymentMethod,
      amount: Number(pay.amount),
      amount_received: Number(pay.amount_received),
      change_amount: Number(pay.change_amount),
      status: pay.status as Order["payment_status"],
      reference: (pay.reference as string | null) ?? null,
      paid_at: String(pay.paid_at),
    });
    paysByOrder.set(oid, arr);
  }

  const orders: Order[] = ((ordersRes.data ?? []) as Array<Record<string, unknown>>).map((o) => {
    const id = Number(o.id);
    return {
      id,
      transaction_no: String(o.transaction_no),
      queue_no: Number(o.queue_no),
      client_request_id: String(o.client_request_id),
      created_at: String(o.created_at),
      cashier_id: o.cashier_id ? Number(o.cashier_id) : null,
      cashier_name: String(o.cashier_name),
      shift_id: o.shift_id ? Number(o.shift_id) : null,
      customer_name: (o.customer_name as string | null) ?? null,
      order_type: o.order_type as Order["order_type"],
      table_no: (o.table_no as string | null) ?? null,
      note: (o.note as string | null) ?? null,
      item_count: Number(o.item_count),
      subtotal: Number(o.subtotal),
      item_discount: Number(o.item_discount),
      order_discount: Number(o.order_discount),
      discount_label: (o.discount_label as string | null) ?? null,
      extra_fee: Number(o.extra_fee),
      total: Number(o.total),
      status: o.status as OrderStatus,
      payment_status: o.payment_status as Order["payment_status"],
      payment_method: o.payment_method as PaymentMethod,
      cancel_reason: (o.cancel_reason as string | null) ?? null,
      cancelled_at: (o.cancelled_at as string | null) ?? null,
      cancelled_by: (o.cancelled_by as string | null) ?? null,
      updated_at: String(o.updated_at),
      items: itemsByOrder.get(id) ?? [],
      payments: paysByOrder.get(id) ?? [],
    };
  });

  const cashMoves = (cashMovesRes.data ?? []) as Array<{
    id: number;
    shift_id: number;
    type: CashMovementType;
    amount: number;
    note: string;
    user_name: string;
    created_at: string;
  }>;

  const shifts: Shift[] = ((shiftsRes.data ?? []) as Array<Record<string, unknown>>).map((s) => {
    const id = Number(s.id);
    return {
      id,
      opened_by_id: s.opened_by_id ? Number(s.opened_by_id) : null,
      opened_by_name: String(s.opened_by_name),
      opened_at: String(s.opened_at),
      opening_cash: Number(s.opening_cash),
      status: s.status as Shift["status"],
      closed_at: (s.closed_at as string | null) ?? null,
      closed_by_name: (s.closed_by_name as string | null) ?? null,
      cash_sales: s.cash_sales !== null ? Number(s.cash_sales) : null,
      non_cash_sales: s.non_cash_sales !== null ? Number(s.non_cash_sales) : null,
      cash_in: s.cash_in !== null ? Number(s.cash_in) : null,
      cash_expenses: s.cash_expenses !== null ? Number(s.cash_expenses) : null,
      expected_cash: s.expected_cash !== null ? Number(s.expected_cash) : null,
      counted_cash: s.counted_cash !== null ? Number(s.counted_cash) : null,
      difference: s.difference !== null ? Number(s.difference) : null,
      transaction_count: s.transaction_count !== null ? Number(s.transaction_count) : null,
      note: (s.note as string | null) ?? null,
      movements: cashMoves.filter((m) => Number(m.shift_id) === id),
    };
  });

  const stockMovements: StockMovement[] = ((movesRes.data ?? []) as Array<Record<string, unknown>>).map(
    (m) => ({
      id: Number(m.id),
      product_id: Number(m.product_id),
      product_name: prodNameMap.get(Number(m.product_id)) ?? `#${m.product_id}`,
      type: m.type as StockMovement["type"],
      quantity_change: Number(m.quantity_change),
      quantity_after: Number(m.quantity_after),
      order_id: m.order_id ? Number(m.order_id) : null,
      note: (m.note as string | null) ?? null,
      user_name: String(m.user_name),
      created_at: String(m.created_at),
    })
  );

  const fallbackSettings = createInitialDemoStore().settings;
  const settings: BusinessSettings = settingsRes.data
    ? {
        ...fallbackSettings,
        ...(settingsRes.data as Partial<BusinessSettings>),
      }
    : fallbackSettings;

  return {
    mode: "SUPABASE_CLOUD",
    users: ((usersRes.data ?? []) as PosUser[]),
    categories,
    toppings,
    products,
    discounts: (discRes.data ?? []) as Discount[],
    orders,
    stockMovements,
    shifts,
    settings,
    auditLogs: (auditRes.data ?? []) as SecurityAuditLog[],
  };
}

// -----------------------------------------------------------------------------
// AUTHENTICATION (PIN + SUPABASE AUTH)
// -----------------------------------------------------------------------------
export async function loginWithPin(
  username: string,
  pin: string
): Promise<{ ok: true; user: PosUser } | { ok: false; error: string }> {
  const sb = getSupabaseBrowserClient();
  if (!sb) {
    const d = loadDemoStore();
    const u = d.users.find((x) => x.username.toLowerCase() === username.trim().toLowerCase());
    if (!u) return { ok: false, error: "Akun tidak ditemukan." };
    if (!u.is_active) return { ok: false, error: "Akun sedang dinonaktifkan." };
    if ((u.failedAttempts ?? 0) >= 5) {
      return { ok: false, error: "Akun terkunci sementara (5x gagal PIN). Muat ulang atau hubungi Admin." };
    }
    if (u.pin !== pin) {
      u.failedAttempts = (u.failedAttempts ?? 0) + 1;
      d.auditLogs.unshift({
        id: d.nextIds.audit++,
        actor_name: u.name,
        actor_role: u.role,
        action: "PIN_LOGIN_FAILED",
        resource: "auth",
        details: `Percobaan PIN gagal (${u.failedAttempts}/5) untuk ${u.username}`,
        severity: "WARN",
        created_at: new Date().toISOString(),
      });
      saveDemoStore(d);
      return { ok: false, error: `PIN salah. Sisa percobaan: ${Math.max(0, 5 - u.failedAttempts)}` };
    }
    u.failedAttempts = 0;
    d.auditLogs.unshift({
      id: d.nextIds.audit++,
      actor_name: u.name,
      actor_role: u.role,
      action: "PIN_LOGIN_SUCCESS",
      resource: "auth",
      details: `Login POS PIN berhasil (${u.role})`,
      severity: "INFO",
      created_at: new Date().toISOString(),
    });
    saveDemoStore(d);
    const { pin: _p, failedAttempts: _f, ...safeUser } = u;
    return { ok: true, user: safeUser };
  }

  const { data, error } = await sb.rpc("verify_pos_pin", {
    p_username: username,
    p_pin: pin,
  });
  if (error) {
    return { ok: false, error: `Gagal verifikasi cloud: ${error.message}` };
  }
  const result = data as { ok: boolean; error?: string; user?: PosUser };
  if (!result?.ok || !result.user) {
    return { ok: false, error: result?.error ?? "PIN salah." };
  }
  return { ok: true, user: result.user };
}

export async function loginWithSupabaseEmail(
  email: string,
  password: string
): Promise<{ ok: true; user: PosUser } | { ok: false; error: string }> {
  const sb = getSupabaseBrowserClient();
  if (!sb) {
    return {
      ok: false,
      error: "Supabase belum terhubung di environment. Gunakan tab PIN Cepat (Demo) atau isi env Supabase terlebih dahulu.",
    };
  }
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    return { ok: false, error: error?.message ?? "Email atau password salah." };
  }
  const { data: profile } = await sb
    .from("pos_users")
    .select("id, name, username, email, role, is_active")
    .eq("auth_user_id", data.user.id)
    .maybeSingle();

  const meta = data.user.user_metadata ?? {};
  const user: PosUser = profile
    ? (profile as PosUser)
    : {
        id: 0,
        auth_user_id: data.user.id,
        name: String(meta.name || email.split("@")[0]),
        username: email.split("@")[0],
        email: data.user.email ?? email,
        role: meta.role === "ADMIN" ? "ADMIN" : "KASIR",
        is_active: true,
      };

  await logAuditEvent(user.name, user.role, "SUPABASE_JWT_LOGIN", "auth", `Login Supabase Auth JWT (${email})`, "INFO");
  return { ok: true, user };
}

export async function registerSupabaseEmail(params: {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}): Promise<{ ok: true; message: string; user?: PosUser } | { ok: false; error: string }> {
  const sb = getSupabaseBrowserClient();
  if (!sb) {
    return {
      ok: false,
      error: "Mode Demo tidak mendukung registrasi Supabase Auth. Hubungkan Supabase di .env.local / Vercel.",
    };
  }
  const { data, error } = await sb.auth.signUp({
    email: params.email,
    password: params.password,
    options: {
      data: { name: params.name, role: params.role },
    },
  });
  if (error) return { ok: false, error: error.message };
  if (data.session && data.user) {
    return {
      ok: true,
      message: "Akun cloud berhasil dibuat dan langsung login!",
      user: {
        id: 0,
        auth_user_id: data.user.id,
        name: params.name,
        username: params.email.split("@")[0],
        email: params.email,
        role: params.role,
        is_active: true,
      },
    };
  }
  return {
    ok: true,
    message: "Pendaftaran berhasil! Cek email Anda untuk verifikasi (atau matikan Confirm Email di Supabase Auth untuk login instan).",
  };
}

export async function logAuditEvent(
  actorName: string,
  actorRole: string,
  action: string,
  resource: string,
  details: string,
  severity: "INFO" | "WARN" | "CRITICAL" = "INFO"
): Promise<void> {
  const sb = getSupabaseBrowserClient();
  if (!sb) {
    const d = loadDemoStore();
    d.auditLogs.unshift({
      id: d.nextIds.audit++,
      actor_name: actorName,
      actor_role: actorRole,
      action,
      resource,
      details,
      severity,
      created_at: new Date().toISOString(),
    });
    saveDemoStore(d);
    return;
  }
  await sb.from("security_audit_logs").insert({
    actor_name: actorName,
    actor_role: actorRole,
    action,
    resource,
    details,
    severity,
  });
}

// -----------------------------------------------------------------------------
// CHECKOUT / SUBMIT ORDER (Idempotent + Bundle Stock Expansion)
// -----------------------------------------------------------------------------
export async function submitOrder(
  req: CheckoutPayload,
  snapshot: FullPosSnapshot
): Promise<{ ok: true; order: Order } | { ok: false; error: string }> {
  const { cart, paymentMethod, amountReceived, paymentReference, cashier } = req;

  if (cart.lines.length === 0) return { ok: false, error: "Keranjang masih kosong." };
  if (cart.orderType === "DINE_IN" && !cart.tableNo.trim()) {
    return { ok: false, error: "Masukkan nomor meja untuk pesanan Dine In." };
  }

  const activePromos = snapshot.discounts.filter((d) => d.is_active);
  const extraFee = cart.extraFeeOverride ?? snapshot.settings.default_extra_fee ?? 0;
  const totals = calculateCartTotals(cart.lines, activePromos, cart.orderDiscount, extraFee);

  const received = paymentMethod === "TUNAI" ? amountReceived : totals.total;
  if (paymentMethod === "TUNAI" && received < totals.total) {
    return {
      ok: false,
      error: `Uang pembayaran kurang ${formatRupiah(totals.total - received)}.`,
    };
  }
  const changeAmount = Math.max(0, received - totals.total);

  // Stock requirement expansion (including bundle items)
  const bundleMap: Record<number, Array<{ componentProductId: number; quantity: number }>> = {};
  for (const p of snapshot.products) {
    if (p.bundle_items.length > 0) {
      bundleMap[p.id] = p.bundle_items.map((b) => ({
        componentProductId: b.component_product_id,
        quantity: b.quantity,
      }));
    }
  }
  const stockReqs = calculateStockRequirements(
    cart.lines.map((l) => ({ productId: l.productId, quantity: l.quantity })),
    bundleMap
  );

  const prodMap = new Map(snapshot.products.map((p) => [p.id, p]));
  for (const line of cart.lines) {
    const p = prodMap.get(line.productId);
    if (!p || !p.is_active || !p.is_available) {
      return { ok: false, error: `Produk "${line.productName}" sedang tidak tersedia.` };
    }
  }

  if (snapshot.settings.stock_enabled) {
    for (const [pidStr, needed] of Object.entries(stockReqs)) {
      const pid = Number(pidStr);
      const p = prodMap.get(pid);
      if (!p || !p.track_stock) continue;
      const available = p.inventory?.quantity ?? 0;
      if (available < needed) {
        return {
          ok: false,
          error: `Stok "${p.name}" tidak mencukupi (tersisa ${available}, butuh ${needed}).`,
        };
      }
    }
  }

  const nowIso = new Date().toISOString();
  const todayStr = new Date().toDateString();
  const todayOrders = snapshot.orders.filter(
    (o) => new Date(o.created_at).toDateString() === todayStr
  );
  const queueNo = todayOrders.reduce((max, o) => Math.max(max, o.queue_no), 0) + 1;
  const prefix = (snapshot.settings.transaction_prefix || "A6S").trim().toUpperCase();
  const txNo = `${prefix}-${compactDateYYYYMMDD()}-${String(todayOrders.length + 1).padStart(4, "0")}-${Math.floor(10 + Math.random() * 89)}`;
  const openShift = snapshot.shifts.find((s) => s.status === "OPEN") ?? null;

  const sb = getSupabaseBrowserClient();

  if (!sb) {
    const d = loadDemoStore();
    // Idempotency check
    const existing = d.orders.find((o) => o.client_request_id === cart.clientRequestId);
    if (existing) return { ok: true, order: existing };

    const orderId = d.nextIds.order++;
    const newOrder: Order = {
      id: orderId,
      transaction_no: txNo,
      queue_no: queueNo,
      client_request_id: cart.clientRequestId,
      created_at: nowIso,
      cashier_id: cashier.id,
      cashier_name: cashier.name,
      shift_id: openShift?.id ?? null,
      customer_name: cart.customerName.trim() || null,
      order_type: cart.orderType,
      table_no: cart.tableNo.trim() || null,
      note: cart.note.trim() || null,
      item_count: totals.itemCount,
      subtotal: totals.subtotal,
      item_discount: totals.itemDiscount,
      order_discount: totals.orderDiscount,
      discount_label: totals.orderDiscountLabel,
      extra_fee: totals.extraFee,
      total: totals.total,
      status: "MENUNGGU",
      payment_status: "LUNAS",
      payment_method: paymentMethod,
      cancel_reason: null,
      cancelled_at: null,
      cancelled_by: null,
      updated_at: nowIso,
      items: cart.lines.map((l, idx) => ({
        id: orderId * 100 + idx,
        order_id: orderId,
        product_id: l.productId,
        product_name: l.productName,
        category_name: l.categoryName,
        product_type: l.productType,
        size_name: l.sizeName,
        size_extra: l.sizeExtra,
        sugar_level: l.sugar,
        ice_level: l.ice,
        note: l.note.trim() || null,
        bundle_summary: l.bundleSummary,
        base_price: l.basePrice,
        unit_price: getCartLineUnitPrice(l),
        quantity: l.quantity,
        subtotal: getCartLineSubtotal(l),
        discount_amount: totals.lineDiscounts[l.key] ?? 0,
        cost_price: l.costPrice,
        options: l.toppings.map((t) => ({ option_type: "TOPPING", name: t.name, price: t.price })),
      })),
      payments: [
        {
          order_id: orderId,
          method: paymentMethod,
          amount: totals.total,
          amount_received: received,
          change_amount: changeAmount,
          status: "LUNAS",
          reference: paymentReference?.trim() || null,
          paid_at: nowIso,
        },
      ],
    };

    d.orders.unshift(newOrder);

    if (d.settings.stock_enabled) {
      for (const [pidStr, needed] of Object.entries(stockReqs)) {
        const pid = Number(pidStr);
        const prod = d.products.find((p) => p.id === pid);
        if (!prod || !prod.track_stock || !prod.inventory) continue;
        const after = Math.max(0, prod.inventory.quantity - needed);
        prod.inventory.quantity = after;
        prod.inventory.updated_at = nowIso;
        d.stockMovements.unshift({
          id: d.nextIds.movement++,
          product_id: pid,
          product_name: prod.name,
          type: "SALE",
          quantity_change: -needed,
          quantity_after: after,
          order_id: orderId,
          note: `Penjualan ${txNo}`,
          user_name: cashier.name,
          created_at: nowIso,
        });
      }
    }

    saveDemoStore(d);
    return { ok: true, order: newOrder };
  }

  // SUPABASE CLOUD CHECKOUT
  // 1. Idempotency check
  const { data: existingOrder } = await sb
    .from("orders")
    .select("*")
    .eq("client_request_id", cart.clientRequestId)
    .maybeSingle();
  if (existingOrder) {
    const fresh = await fetchPosSnapshot();
    const match = fresh.orders.find((o) => o.id === Number(existingOrder.id));
    if (match) return { ok: true, order: match };
  }

  const { data: insertedOrder, error: orderErr } = await sb
    .from("orders")
    .insert({
      transaction_no: txNo,
      queue_no: queueNo,
      client_request_id: cart.clientRequestId,
      created_at: nowIso,
      cashier_id: cashier.id > 0 ? cashier.id : null,
      cashier_name: cashier.name,
      shift_id: openShift?.id ?? null,
      customer_name: cart.customerName.trim() || null,
      order_type: cart.orderType,
      table_no: cart.tableNo.trim() || null,
      note: cart.note.trim() || null,
      item_count: totals.itemCount,
      subtotal: totals.subtotal,
      item_discount: totals.itemDiscount,
      order_discount: totals.orderDiscount,
      discount_label: totals.orderDiscountLabel,
      extra_fee: totals.extraFee,
      total: totals.total,
      status: "MENUNGGU",
      payment_status: "LUNAS",
      payment_method: paymentMethod,
      updated_at: nowIso,
    })
    .select()
    .single();

  if (orderErr || !insertedOrder) {
    return { ok: false, error: `Gagal menyimpan pesanan ke Supabase: ${orderErr?.message}` };
  }

  const orderId = Number(insertedOrder.id);

  for (const l of cart.lines) {
    const { data: insertedItem } = await sb
      .from("order_items")
      .insert({
        order_id: orderId,
        product_id: l.productId,
        product_name: l.productName,
        category_name: l.categoryName,
        product_type: l.productType,
        size_name: l.sizeName,
        size_extra: l.sizeExtra,
        sugar_level: l.sugar,
        ice_level: l.ice,
        note: l.note.trim() || null,
        bundle_summary: l.bundleSummary,
        base_price: l.basePrice,
        unit_price: getCartLineUnitPrice(l),
        quantity: l.quantity,
        subtotal: getCartLineSubtotal(l),
        discount_amount: totals.lineDiscounts[l.key] ?? 0,
        cost_price: l.costPrice,
      })
      .select()
      .single();

    if (insertedItem && l.toppings.length > 0) {
      await sb.from("order_item_options").insert(
        l.toppings.map((t) => ({
          order_item_id: Number(insertedItem.id),
          option_type: "TOPPING",
          name: t.name,
          price: t.price,
        }))
      );
    }
  }

  await sb.from("payments").insert({
    order_id: orderId,
    method: paymentMethod,
    amount: totals.total,
    amount_received: received,
    change_amount: changeAmount,
    status: "LUNAS",
    reference: paymentReference?.trim() || null,
    paid_at: nowIso,
  });

  if (snapshot.settings.stock_enabled) {
    for (const [pidStr, needed] of Object.entries(stockReqs)) {
      const pid = Number(pidStr);
      const p = prodMap.get(pid);
      if (!p || !p.track_stock) continue;
      const { data: invRow } = await sb
        .from("inventory")
        .select("quantity")
        .eq("product_id", pid)
        .maybeSingle();
      if (!invRow) continue;
      const after = Math.max(0, Number(invRow.quantity) - needed);
      await sb.from("inventory").update({ quantity: after, updated_at: nowIso }).eq("product_id", pid);
      await sb.from("stock_movements").insert({
        product_id: pid,
        type: "SALE",
        quantity_change: -needed,
        quantity_after: after,
        order_id: orderId,
        note: `Penjualan ${txNo}`,
        user_name: cashier.name,
        created_at: nowIso,
      });
    }
  }

  const fresh = await fetchPosSnapshot();
  const created = fresh.orders.find((o) => o.id === orderId);
  if (!created) {
    return { ok: false, error: "Pesanan tersimpan, namun gagal memuat ulang struk." };
  }
  return { ok: true, order: created };
}

// -----------------------------------------------------------------------------
// ORDER STATUS & CANCELLATION (WITH AUTOMATIC STOCK REFUND)
// -----------------------------------------------------------------------------
export async function updateOrderStatus(
  orderId: number,
  targetStatus: OrderStatus
): Promise<{ ok: boolean; error?: string }> {
  const sb = getSupabaseBrowserClient();
  const nowIso = new Date().toISOString();
  if (!sb) {
    const d = loadDemoStore();
    const o = d.orders.find((x) => x.id === orderId);
    if (!o) return { ok: false, error: "Pesanan tidak ditemukan." };
    o.status = targetStatus;
    o.updated_at = nowIso;
    saveDemoStore(d);
    return { ok: true };
  }
  const { error } = await sb
    .from("orders")
    .update({ status: targetStatus, updated_at: nowIso })
    .eq("id", orderId);
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function cancelOrderWithRefund(
  orderId: number,
  reason: string,
  cancelledBy: string,
  actorRole: UserRole
): Promise<{ ok: boolean; error?: string }> {
  const cleanReason = reason.trim();
  if (cleanReason.length < 3) return { ok: false, error: "Alasan pembatalan minimal 3 karakter." };
  const nowIso = new Date().toISOString();
  const sb = getSupabaseBrowserClient();

  if (!sb) {
    const d = loadDemoStore();
    const o = d.orders.find((x) => x.id === orderId);
    if (!o) return { ok: false, error: "Pesanan tidak ditemukan." };
    if (o.status === "DIBATALKAN") return { ok: false, error: "Pesanan sudah dibatalkan." };
    o.status = "DIBATALKAN";
    o.payment_status = "DIBATALKAN";
    o.cancel_reason = cleanReason;
    o.cancelled_at = nowIso;
    o.cancelled_by = cancelledBy;
    o.updated_at = nowIso;
    o.payments.forEach((p) => (p.status = "DIBATALKAN"));

    const saleMoves = d.stockMovements.filter(
      (m) => m.order_id === orderId && m.type === "SALE"
    );
    for (const mv of saleMoves) {
      const qty = Math.abs(mv.quantity_change);
      const prod = d.products.find((p) => p.id === mv.product_id);
      if (prod?.inventory && qty > 0) {
        prod.inventory.quantity += qty;
        prod.inventory.updated_at = nowIso;
        d.stockMovements.unshift({
          id: d.nextIds.movement++,
          product_id: prod.id,
          product_name: prod.name,
          type: "CANCEL_RETURN",
          quantity_change: qty,
          quantity_after: prod.inventory.quantity,
          order_id: orderId,
          note: `Batal ${o.transaction_no}: ${cleanReason}`,
          user_name: cancelledBy,
          created_at: nowIso,
        });
      }
    }
    d.auditLogs.unshift({
      id: d.nextIds.audit++,
      actor_name: cancelledBy,
      actor_role: actorRole,
      action: "ORDER_CANCELLED",
      resource: "orders",
      details: `Membatalkan ${o.transaction_no} (${cleanReason}) + refund stok otomatis`,
      severity: "WARN",
      created_at: nowIso,
    });
    saveDemoStore(d);
    return { ok: true };
  }

  const { data: ord } = await sb.from("orders").select("transaction_no, status").eq("id", orderId).single();
  if (!ord) return { ok: false, error: "Pesanan tidak ditemukan." };
  if (ord.status === "DIBATALKAN") return { ok: false, error: "Pesanan sudah dibatalkan." };

  const { error } = await sb
    .from("orders")
    .update({
      status: "DIBATALKAN",
      payment_status: "DIBATALKAN",
      cancel_reason: cleanReason,
      cancelled_at: nowIso,
      cancelled_by: cancelledBy,
      updated_at: nowIso,
    })
    .eq("id", orderId);
  if (error) return { ok: false, error: error.message };

  await sb.from("payments").update({ status: "DIBATALKAN" }).eq("order_id", orderId);

  const { data: saleMoves } = await sb
    .from("stock_movements")
    .select("*")
    .eq("order_id", orderId)
    .eq("type", "SALE");

  for (const mv of saleMoves ?? []) {
    const returnQty = Math.abs(Number(mv.quantity_change));
    if (returnQty <= 0) continue;
    const { data: inv } = await sb
      .from("inventory")
      .select("quantity")
      .eq("product_id", mv.product_id)
      .maybeSingle();
    if (!inv) continue;
    const after = Number(inv.quantity) + returnQty;
    await sb
      .from("inventory")
      .update({ quantity: after, updated_at: nowIso })
      .eq("product_id", mv.product_id);
    await sb.from("stock_movements").insert({
      product_id: mv.product_id,
      type: "CANCEL_RETURN",
      quantity_change: returnQty,
      quantity_after: after,
      order_id: orderId,
      note: `Batal ${ord.transaction_no}: ${cleanReason}`,
      user_name: cancelledBy,
      created_at: nowIso,
    });
  }

  await logAuditEvent(
    cancelledBy,
    actorRole,
    "ORDER_CANCELLED",
    "orders",
    `Membatalkan ${ord.transaction_no}: ${cleanReason}`,
    "WARN"
  );
  return { ok: true };
}

// -----------------------------------------------------------------------------
// CATALOG CRUD (PRODUCTS, CATEGORIES, TOPPINGS, DISCOUNTS, INVENTORY)
// -----------------------------------------------------------------------------
export async function saveProduct(
  payload: ProductSavePayload,
  actorName: string
): Promise<{ ok: boolean; error?: string }> {
  const sb = getSupabaseBrowserClient();
  const nowIso = new Date().toISOString();

  if (!sb) {
    const d = loadDemoStore();
    const cat = d.categories.find((c) => c.id === payload.category_id);
    const selectedToppings = d.toppings.filter((t) => payload.topping_ids.includes(t.id));

    if (payload.id) {
      const idx = d.products.findIndex((p) => p.id === payload.id);
      if (idx === -1) return { ok: false, error: "Produk tidak ditemukan." };
      const existing = d.products[idx];
      d.products[idx] = {
        ...existing,
        category_id: payload.category_id,
        category_name: cat?.name ?? "",
        name: payload.name.trim(),
        description: payload.description.trim(),
        image_url: payload.image_url,
        base_price: payload.base_price,
        cost_price: payload.cost_price,
        product_type: payload.product_type,
        has_sugar_option: payload.has_sugar_option,
        has_ice_option: payload.has_ice_option,
        track_stock: payload.track_stock,
        is_available: payload.is_available,
        is_active: payload.is_active,
        sizes: payload.sizes.map((s, i) => ({
          id: payload.id! * 100 + i,
          product_id: payload.id!,
          name: s.name,
          extra_price: s.extra_price,
          is_default: s.is_default,
          sort_order: i,
        })),
        toppings: selectedToppings,
        bundle_items: payload.bundle_items.map((b) => ({
          bundle_product_id: payload.id!,
          component_product_id: b.component_product_id,
          quantity: b.quantity,
          component_name: d.products.find((x) => x.id === b.component_product_id)?.name ?? "",
        })),
        inventory: payload.track_stock
          ? existing.inventory ?? {
              product_id: payload.id,
              quantity: payload.initial_stock ?? 0,
              min_stock: payload.min_stock ?? 5,
              unit: "pcs",
              updated_at: nowIso,
            }
          : existing.inventory,
      };
    } else {
      const newId = d.nextIds.product++;
      d.products.push({
        id: newId,
        category_id: payload.category_id,
        category_name: cat?.name ?? "",
        name: payload.name.trim(),
        description: payload.description.trim(),
        image_url: payload.image_url,
        base_price: payload.base_price,
        cost_price: payload.cost_price,
        product_type: payload.product_type,
        has_sugar_option: payload.has_sugar_option,
        has_ice_option: payload.has_ice_option,
        track_stock: payload.track_stock,
        is_available: payload.is_available,
        is_active: payload.is_active,
        sort_order: newId,
        sizes: payload.sizes.map((s, i) => ({
          id: newId * 100 + i,
          product_id: newId,
          name: s.name,
          extra_price: s.extra_price,
          is_default: s.is_default,
          sort_order: i,
        })),
        toppings: selectedToppings,
        bundle_items: payload.bundle_items.map((b) => ({
          bundle_product_id: newId,
          component_product_id: b.component_product_id,
          quantity: b.quantity,
          component_name: d.products.find((x) => x.id === b.component_product_id)?.name ?? "",
        })),
        inventory: payload.track_stock
          ? {
              product_id: newId,
              quantity: payload.initial_stock ?? 20,
              min_stock: payload.min_stock ?? 5,
              unit: "pcs",
              updated_at: nowIso,
            }
          : null,
      });
    }
    saveDemoStore(d);
    return { ok: true };
  }

  let productId = payload.id;
  if (productId) {
    const { error } = await sb
      .from("products")
      .update({
        category_id: payload.category_id,
        name: payload.name.trim(),
        description: payload.description.trim(),
        image_url: payload.image_url,
        base_price: payload.base_price,
        cost_price: payload.cost_price,
        product_type: payload.product_type,
        has_sugar_option: payload.has_sugar_option,
        has_ice_option: payload.has_ice_option,
        track_stock: payload.track_stock,
        is_available: payload.is_available,
        is_active: payload.is_active,
        updated_at: nowIso,
      })
      .eq("id", productId);
    if (error) return { ok: false, error: error.message };
  } else {
    const { data, error } = await sb
      .from("products")
      .insert({
        category_id: payload.category_id,
        name: payload.name.trim(),
        description: payload.description.trim(),
        image_url: payload.image_url,
        base_price: payload.base_price,
        cost_price: payload.cost_price,
        product_type: payload.product_type,
        has_sugar_option: payload.has_sugar_option,
        has_ice_option: payload.has_ice_option,
        track_stock: payload.track_stock,
        is_available: payload.is_available,
        is_active: payload.is_active,
      })
      .select("id")
      .single();
    if (error || !data) return { ok: false, error: error?.message ?? "Gagal simpan produk." };
    productId = Number(data.id);
  }

  // Replace sizes, toppings, bundle items
  await sb.from("product_sizes").delete().eq("product_id", productId);
  if (payload.sizes.length > 0) {
    await sb.from("product_sizes").insert(
      payload.sizes.map((s, i) => ({
        product_id: productId,
        name: s.name,
        extra_price: s.extra_price,
        is_default: s.is_default,
        sort_order: i,
      }))
    );
  }

  await sb.from("product_toppings").delete().eq("product_id", productId);
  if (payload.topping_ids.length > 0) {
    await sb.from("product_toppings").insert(
      payload.topping_ids.map((tid) => ({ product_id: productId, topping_id: tid }))
    );
  }

  await sb.from("bundle_items").delete().eq("bundle_product_id", productId);
  if (payload.bundle_items.length > 0) {
    await sb.from("bundle_items").insert(
      payload.bundle_items.map((b) => ({
        bundle_product_id: productId,
        component_product_id: b.component_product_id,
        quantity: b.quantity,
      }))
    );
  }

  if (payload.track_stock) {
    const { data: existingInv } = await sb
      .from("inventory")
      .select("product_id")
      .eq("product_id", productId)
      .maybeSingle();
    if (!existingInv) {
      const qty = payload.initial_stock ?? 20;
      await sb.from("inventory").insert({
        product_id: productId,
        quantity: qty,
        min_stock: payload.min_stock ?? 5,
        updated_at: nowIso,
      });
      await sb.from("stock_movements").insert({
        product_id: productId,
        type: "INITIAL",
        quantity_change: qty,
        quantity_after: qty,
        note: "Stok awal produk baru",
        user_name: actorName,
      });
    }
  }

  await logAuditEvent(actorName, "ADMIN", payload.id ? "PRODUCT_UPDATED" : "PRODUCT_CREATED", "products", `Produk: ${payload.name}`, "INFO");
  return { ok: true };
}

export async function toggleProductAvailability(
  productId: number,
  isAvailable: boolean
): Promise<{ ok: boolean; error?: string }> {
  const sb = getSupabaseBrowserClient();
  if (!sb) {
    const d = loadDemoStore();
    const p = d.products.find((x) => x.id === productId);
    if (p) p.is_available = isAvailable;
    saveDemoStore(d);
    return { ok: true };
  }
  const { error } = await sb
    .from("products")
    .update({ is_available: isAvailable, updated_at: new Date().toISOString() })
    .eq("id", productId);
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function adjustInventoryStock(params: {
  productId: number;
  mode: "RESTOCK" | "ADJUSTMENT";
  amount: number;
  minStock?: number;
  note: string;
  userName: string;
}): Promise<{ ok: boolean; error?: string }> {
  const sb = getSupabaseBrowserClient();
  const nowIso = new Date().toISOString();

  if (!sb) {
    const d = loadDemoStore();
    const prod = d.products.find((p) => p.id === params.productId);
    if (!prod) return { ok: false, error: "Produk tidak ditemukan." };
    const current = prod.inventory?.quantity ?? 0;
    const after =
      params.mode === "RESTOCK"
        ? current + Math.max(0, params.amount)
        : Math.max(0, params.amount);
    const delta = after - current;
    prod.inventory = {
      product_id: prod.id,
      quantity: after,
      min_stock: params.minStock ?? prod.inventory?.min_stock ?? 5,
      unit: prod.inventory?.unit ?? "pcs",
      updated_at: nowIso,
    };
    d.stockMovements.unshift({
      id: d.nextIds.movement++,
      product_id: prod.id,
      product_name: prod.name,
      type: params.mode,
      quantity_change: delta,
      quantity_after: after,
      order_id: null,
      note: params.note.trim() || (params.mode === "RESTOCK" ? "Restock masuk" : "Penyesuaian stok opname"),
      user_name: params.userName,
      created_at: nowIso,
    });
    saveDemoStore(d);
    return { ok: true };
  }

  const { data: inv } = await sb
    .from("inventory")
    .select("*")
    .eq("product_id", params.productId)
    .maybeSingle();
  const current = inv ? Number(inv.quantity) : 0;
  const after =
    params.mode === "RESTOCK"
      ? current + Math.max(0, params.amount)
      : Math.max(0, params.amount);
  const delta = after - current;

  const { error } = await sb.from("inventory").upsert({
    product_id: params.productId,
    quantity: after,
    min_stock: params.minStock ?? (inv ? Number(inv.min_stock) : 5),
    unit: inv?.unit ?? "pcs",
    updated_at: nowIso,
  });
  if (error) return { ok: false, error: error.message };

  await sb.from("stock_movements").insert({
    product_id: params.productId,
    type: params.mode,
    quantity_change: delta,
    quantity_after: after,
    note: params.note.trim() || (params.mode === "RESTOCK" ? "Restock" : "Stok Opname"),
    user_name: params.userName,
    created_at: nowIso,
  });
  return { ok: true };
}

export async function saveCategory(name: string): Promise<{ ok: boolean; error?: string }> {
  const clean = name.trim();
  if (!clean) return { ok: false, error: "Nama kategori wajib diisi." };
  const sb = getSupabaseBrowserClient();
  if (!sb) {
    const d = loadDemoStore();
    if (d.categories.some((c) => c.name.toLowerCase() === clean.toLowerCase())) {
      return { ok: false, error: "Kategori sudah ada." };
    }
    d.categories.push({ id: d.nextIds.category++, name: clean, sort_order: d.categories.length + 1 });
    saveDemoStore(d);
    return { ok: true };
  }
  const { error } = await sb.from("categories").insert({ name: clean, sort_order: 99 });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function saveTopping(name: string, price: number): Promise<{ ok: boolean; error?: string }> {
  const clean = name.trim();
  if (!clean) return { ok: false, error: "Nama topping wajib diisi." };
  const sb = getSupabaseBrowserClient();
  if (!sb) {
    const d = loadDemoStore();
    d.toppings.push({ id: d.nextIds.topping++, name: clean, price: Math.max(0, price), is_active: true });
    saveDemoStore(d);
    return { ok: true };
  }
  const { error } = await sb.from("toppings").insert({ name: clean, price: Math.max(0, price), is_active: true });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function saveDiscount(params: {
  name: string;
  type: DiscountType;
  value: number;
  scope: DiscountScope;
  product_id: number | null;
  min_purchase: number;
}): Promise<{ ok: boolean; error?: string }> {
  const sb = getSupabaseBrowserClient();
  if (!sb) {
    const d = loadDemoStore();
    d.discounts.push({
      id: d.nextIds.discount++,
      ...params,
      is_active: true,
      created_at: new Date().toISOString(),
    });
    saveDemoStore(d);
    return { ok: true };
  }
  const { error } = await sb.from("discounts").insert({ ...params, is_active: true });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function toggleDiscountActive(
  id: number,
  isActive: boolean
): Promise<{ ok: boolean; error?: string }> {
  const sb = getSupabaseBrowserClient();
  if (!sb) {
    const d = loadDemoStore();
    const item = d.discounts.find((x) => x.id === id);
    if (item) item.is_active = isActive;
    saveDemoStore(d);
    return { ok: true };
  }
  const { error } = await sb.from("discounts").update({ is_active: isActive }).eq("id", id);
  return error ? { ok: false, error: error.message } : { ok: true };
}

// -----------------------------------------------------------------------------
// SHIFT MANAGEMENT
// -----------------------------------------------------------------------------
export async function openCashierShift(
  user: PosUser,
  openingCash: number
): Promise<{ ok: boolean; error?: string }> {
  if (openingCash < 0) return { ok: false, error: "Saldo awal tidak boleh negatif." };
  const sb = getSupabaseBrowserClient();
  const nowIso = new Date().toISOString();

  if (!sb) {
    const d = loadDemoStore();
    if (d.shifts.some((s) => s.status === "OPEN")) {
      return { ok: false, error: "Masih ada shift yang sedang terbuka." };
    }
    d.shifts.unshift({
      id: d.nextIds.shift++,
      opened_by_id: user.id,
      opened_by_name: user.name,
      opened_at: nowIso,
      opening_cash: openingCash,
      status: "OPEN",
      closed_at: null,
      closed_by_name: null,
      cash_sales: null,
      non_cash_sales: null,
      cash_in: null,
      cash_expenses: null,
      expected_cash: null,
      counted_cash: null,
      difference: null,
      transaction_count: null,
      note: null,
      movements: [],
    });
    saveDemoStore(d);
    return { ok: true };
  }

  const { data: open } = await sb.from("shifts").select("id").eq("status", "OPEN").maybeSingle();
  if (open) return { ok: false, error: "Masih ada shift yang sedang terbuka." };

  const { error } = await sb.from("shifts").insert({
    opened_by_id: user.id > 0 ? user.id : null,
    opened_by_name: user.name,
    opened_at: nowIso,
    opening_cash: openingCash,
    status: "OPEN",
  });
  if (error) return { ok: false, error: error.message };
  await logAuditEvent(user.name, user.role, "SHIFT_OPENED", "shifts", `Saldo awal ${formatRupiah(openingCash)}`, "INFO");
  return { ok: true };
}

export async function addShiftCashMovement(
  shiftId: number,
  type: CashMovementType,
  amount: number,
  note: string,
  userName: string
): Promise<{ ok: boolean; error?: string }> {
  if (amount <= 0) return { ok: false, error: "Nominal harus lebih dari Rp0." };
  if (note.trim().length < 2) return { ok: false, error: "Keterangan wajib diisi." };
  const sb = getSupabaseBrowserClient();
  const nowIso = new Date().toISOString();

  if (!sb) {
    const d = loadDemoStore();
    const s = d.shifts.find((x) => x.id === shiftId);
    if (!s || s.status !== "OPEN") return { ok: false, error: "Shift tidak aktif." };
    s.movements = s.movements ?? [];
    s.movements.unshift({
      id: d.nextIds.cashMovement++,
      shift_id: shiftId,
      type,
      amount,
      note: note.trim(),
      user_name: userName,
      created_at: nowIso,
    });
    saveDemoStore(d);
    return { ok: true };
  }

  const { error } = await sb.from("cash_movements").insert({
    shift_id: shiftId,
    type,
    amount,
    note: note.trim(),
    user_name: userName,
    created_at: nowIso,
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function closeCashierShift(params: {
  shift: Shift;
  cashSales: number;
  nonCashSales: number;
  cashIn: number;
  cashExpenses: number;
  txCount: number;
  countedCash: number;
  note: string;
  closedByName: string;
  actorRole: UserRole;
}): Promise<{ ok: boolean; error?: string }> {
  const expected = calculateExpectedCash(
    params.shift.opening_cash,
    params.cashSales,
    params.cashIn,
    params.cashExpenses
  );
  const diff = params.countedCash - expected;
  const nowIso = new Date().toISOString();
  const sb = getSupabaseBrowserClient();

  if (!sb) {
    const d = loadDemoStore();
    const s = d.shifts.find((x) => x.id === params.shift.id);
    if (!s) return { ok: false, error: "Shift tidak ditemukan." };
    Object.assign(s, {
      status: "CLOSED",
      closed_at: nowIso,
      closed_by_name: params.closedByName,
      cash_sales: params.cashSales,
      non_cash_sales: params.nonCashSales,
      cash_in: params.cashIn,
      cash_expenses: params.cashExpenses,
      expected_cash: expected,
      counted_cash: params.countedCash,
      difference: diff,
      transaction_count: params.txCount,
      note: params.note.trim() || null,
    });
    saveDemoStore(d);
    return { ok: true };
  }

  const { error } = await sb
    .from("shifts")
    .update({
      status: "CLOSED",
      closed_at: nowIso,
      closed_by_name: params.closedByName,
      cash_sales: params.cashSales,
      non_cash_sales: params.nonCashSales,
      cash_in: params.cashIn,
      cash_expenses: params.cashExpenses,
      expected_cash: expected,
      counted_cash: params.countedCash,
      difference: diff,
      transaction_count: params.txCount,
      note: params.note.trim() || null,
    })
    .eq("id", params.shift.id);
  if (error) return { ok: false, error: error.message };

  await logAuditEvent(
    params.closedByName,
    params.actorRole,
    "SHIFT_CLOSED",
    "shifts",
    `Tutup shift #${params.shift.id}. Selisih kas: ${formatRupiah(diff)}`,
    diff !== 0 ? "WARN" : "INFO"
  );
  return { ok: true };
}

// -----------------------------------------------------------------------------
// SETTINGS & USERS
// -----------------------------------------------------------------------------
export async function saveBusinessSettings(
  settings: Partial<BusinessSettings>,
  actorName: string
): Promise<{ ok: boolean; error?: string }> {
  const sb = getSupabaseBrowserClient();
  const nowIso = new Date().toISOString();

  if (!sb) {
    const d = loadDemoStore();
    d.settings = { ...d.settings, ...settings, updated_at: nowIso };
    saveDemoStore(d);
    return { ok: true };
  }

  const { error } = await sb
    .from("business_settings")
    .upsert({ id: 1, ...settings, updated_at: nowIso });
  if (error) return { ok: false, error: error.message };
  await logAuditEvent(actorName, "ADMIN", "SETTINGS_UPDATED", "business_settings", "Memperbarui konfigurasi usaha & pembayaran", "INFO");
  return { ok: true };
}

export async function savePosUser(params: {
  id?: number;
  name: string;
  username: string;
  email: string;
  role: UserRole;
  pin?: string;
  is_active: boolean;
  actorName: string;
}): Promise<{ ok: boolean; error?: string }> {
  const sb = getSupabaseBrowserClient();
  if (!sb) {
    const d = loadDemoStore();
    if (params.id) {
      const u = d.users.find((x) => x.id === params.id);
      if (!u) return { ok: false, error: "Akun tidak ditemukan." };
      u.name = params.name.trim();
      u.email = params.email.trim() || null;
      u.role = params.role;
      u.is_active = params.is_active;
      if (params.pin && params.pin.length >= 4) u.pin = params.pin;
    } else {
      if (!params.pin || params.pin.length < 4) {
        return { ok: false, error: "PIN minimal 4 digit." };
      }
      if (d.users.some((x) => x.username.toLowerCase() === params.username.trim().toLowerCase())) {
        return { ok: false, error: "Username sudah dipakai." };
      }
      d.users.push({
        id: d.nextIds.user++,
        name: params.name.trim(),
        username: params.username.trim().toLowerCase(),
        email: params.email.trim() || null,
        role: params.role,
        is_active: params.is_active,
        pin: params.pin,
        created_at: new Date().toISOString(),
      });
    }
    saveDemoStore(d);
    return { ok: true };
  }

  const { data, error } = await sb.rpc("upsert_pos_user", {
    p_id: params.id ?? null,
    p_name: params.name,
    p_username: params.username,
    p_email: params.email || null,
    p_role: params.role,
    p_pin: params.pin || null,
    p_is_active: params.is_active,
    p_actor_name: params.actorName,
  });
  if (error) return { ok: false, error: error.message };
  const res = data as { ok: boolean; error?: string };
  return res?.ok ? { ok: true } : { ok: false, error: res?.error ?? "Gagal simpan akun." };
}

// -----------------------------------------------------------------------------
// SUPABASE CLOUD STORAGE (Distributed Object Storage bucket: pos-media)
// -----------------------------------------------------------------------------
export async function uploadToCloudStorage(
  file: File,
  folder: "products" | "qris" | "demo" = "products"
): Promise<{ ok: true; publicUrl: string; path: string } | { ok: false; error: string }> {
  if (file.size > 5 * 1024 * 1024) {
    return { ok: false, error: "Ukuran file maksimal 5 MB." };
  }
  const sb = getSupabaseBrowserClient();
  if (!sb) {
    // Fallback to Data URL in Demo Sandbox
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        resolve({
          ok: true,
          publicUrl: String(reader.result),
          path: `demo/${folder}/${file.name}`,
        });
      };
      reader.onerror = () => resolve({ ok: false, error: "Gagal membaca file gambar." });
      reader.readAsDataURL(file);
    });
  }

  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const safeName = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await sb.storage.from("pos-media").upload(safeName, file, {
    cacheControl: "3600",
    upsert: true,
    contentType: file.type,
  });
  if (error) {
    return {
      ok: false,
      error: `Upload Supabase Storage gagal: ${error.message}. Pastikan bucket 'pos-media' sudah dibuat via supabase/full_setup.sql.`,
    };
  }
  const { data } = sb.storage.from("pos-media").getPublicUrl(safeName);
  return { ok: true, publicUrl: data.publicUrl, path: safeName };
}

export async function listCloudStorageFiles(): Promise<{
  files: StorageFileItem[];
  totalBytes: number;
  bucket: string;
  connected: boolean;
}> {
  const sb = getSupabaseBrowserClient();
  if (!sb) {
    return {
      bucket: "pos-media (Sandbox Demo)",
      connected: false,
      totalBytes: 538747,
      files: [
        {
          name: "qris/qris-default.jpg",
          size: 538747,
          mimeType: "image/jpeg",
          createdAt: new Date().toISOString(),
          publicUrl: "/images/qris-default.jpg",
        },
      ],
    };
  }

  const folders = ["", "products", "qris", "demo"];
  const collected: StorageFileItem[] = [];
  for (const folder of folders) {
    const { data } = await sb.storage.from("pos-media").list(folder, {
      limit: 50,
      sortBy: { column: "created_at", order: "desc" },
    });
    for (const f of data ?? []) {
      if (!f.id || f.name === ".emptyFolderPlaceholder") continue;
      const fullPath = folder ? `${folder}/${f.name}` : f.name;
      const { data: pub } = sb.storage.from("pos-media").getPublicUrl(fullPath);
      const meta = (f.metadata ?? {}) as { size?: number; mimetype?: string };
      collected.push({
        name: fullPath,
        id: f.id,
        size: Number(meta.size ?? 0),
        mimeType: String(meta.mimetype ?? "application/octet-stream"),
        createdAt: f.created_at ?? new Date().toISOString(),
        publicUrl: pub.publicUrl,
      });
    }
  }
  return {
    bucket: "pos-media",
    connected: isSupabaseConfigured(),
    totalBytes: collected.reduce((s, f) => s + f.size, 0),
    files: collected,
  };
}

export async function deleteCloudStorageFile(path: string): Promise<{ ok: boolean; error?: string }> {
  const sb = getSupabaseBrowserClient();
  if (!sb) return { ok: false, error: "Tidak tersedia di mode sandbox." };
  const { error } = await sb.storage.from("pos-media").remove([path]);
  return error ? { ok: false, error: error.message } : { ok: true };
}
