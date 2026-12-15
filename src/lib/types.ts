export type UserRole = "ADMIN" | "KASIR";
export type ProductType = "MINUMAN" | "MAKANAN" | "PAKET";
export type SugarLevel = "NORMAL" | "LESS" | "HALF" | "NONE";
export type IceLevel = "NORMAL" | "LESS" | "NONE" | "HOT";
export type OrderType = "DINE_IN" | "TAKE_AWAY";
export type OrderStatus = "MENUNGGU" | "DIPROSES" | "SIAP" | "SELESAI" | "DIBATALKAN";
export type PaymentStatus = "LUNAS" | "DIBATALKAN";
export type PaymentMethod = "TUNAI" | "QRIS" | "TRANSFER";
export type DiscountType = "NOMINAL" | "PERCENT";
export type DiscountScope = "ORDER" | "PRODUCT" | "BUNDLE";
export type StockMovementType = "INITIAL" | "RESTOCK" | "SALE" | "CANCEL_RETURN" | "ADJUSTMENT";
export type CashMovementType = "EXPENSE" | "CASH_IN";
export type ShiftStatus = "OPEN" | "CLOSED";

export const SUGAR_LABELS: Record<SugarLevel, string> = {
  NORMAL: "Normal",
  LESS: "Less Sugar",
  HALF: "Half Sugar",
  NONE: "No Sugar",
};

export const ICE_LABELS: Record<IceLevel, string> = {
  NORMAL: "Normal Ice",
  LESS: "Less Ice",
  NONE: "No Ice",
  HOT: "Hot",
};

export const ORDER_TYPE_LABELS: Record<OrderType, string> = {
  DINE_IN: "Dine In",
  TAKE_AWAY: "Take Away",
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  MENUNGGU: "Menunggu",
  DIPROSES: "Sedang Diproses",
  SIAP: "Siap Diambil",
  SELESAI: "Selesai",
  DIBATALKAN: "Dibatalkan",
};

export const ORDER_NEXT_STATUS: Record<OrderStatus, OrderStatus | null> = {
  MENUNGGU: "DIPROSES",
  DIPROSES: "SIAP",
  SIAP: "SELESAI",
  SELESAI: null,
  DIBATALKAN: null,
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  TUNAI: "Tunai",
  QRIS: "QRIS",
  TRANSFER: "Transfer Bank",
};

export const STOCK_MOVEMENT_LABELS: Record<StockMovementType, string> = {
  INITIAL: "Stok Awal",
  RESTOCK: "Restock",
  SALE: "Penjualan",
  CANCEL_RETURN: "Pengembalian (Batal)",
  ADJUSTMENT: "Penyesuaian",
};

export interface PosUser {
  id: number;
  auth_user_id?: string | null;
  name: string;
  username: string;
  email?: string | null;
  role: UserRole;
  is_active: boolean;
  created_at?: string;
}

export interface Category {
  id: number;
  name: string;
  sort_order: number;
}

export interface ProductSize {
  id: number;
  product_id: number;
  name: string;
  extra_price: number;
  is_default: boolean;
  sort_order: number;
}

export interface Topping {
  id: number;
  name: string;
  price: number;
  is_active: boolean;
}

export interface BundleItem {
  bundle_product_id: number;
  component_product_id: number;
  quantity: number;
  component_name?: string;
}

export interface InventoryItem {
  product_id: number;
  quantity: number;
  min_stock: number;
  unit: string;
  updated_at: string;
}

export interface Product {
  id: number;
  category_id: number;
  category_name?: string;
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
  sort_order: number;
  sizes: ProductSize[];
  toppings: Topping[];
  bundle_items: BundleItem[];
  inventory: InventoryItem | null;
}

export interface Discount {
  id: number;
  name: string;
  type: DiscountType;
  value: number;
  scope: DiscountScope;
  product_id: number | null;
  min_purchase: number;
  is_active: boolean;
  created_at?: string;
}

export interface OrderItemOption {
  id?: number;
  order_item_id?: number;
  option_type: string;
  name: string;
  price: number;
}

export interface OrderItem {
  id?: number;
  order_id?: number;
  product_id: number | null;
  product_name: string;
  category_name: string;
  product_type: ProductType;
  size_name: string | null;
  size_extra: number;
  sugar_level: SugarLevel | null;
  ice_level: IceLevel | null;
  note: string | null;
  bundle_summary: string | null;
  base_price: number;
  unit_price: number;
  quantity: number;
  subtotal: number;
  discount_amount: number;
  cost_price: number | null;
  options: OrderItemOption[];
}

export interface PaymentRecord {
  id?: number;
  order_id?: number;
  method: PaymentMethod;
  amount: number;
  amount_received: number;
  change_amount: number;
  status: PaymentStatus;
  reference: string | null;
  paid_at: string;
}

export interface Order {
  id: number;
  transaction_no: string;
  queue_no: number;
  client_request_id: string;
  created_at: string;
  cashier_id: number | null;
  cashier_name: string;
  shift_id: number | null;
  customer_name: string | null;
  order_type: OrderType;
  table_no: string | null;
  note: string | null;
  item_count: number;
  subtotal: number;
  item_discount: number;
  order_discount: number;
  discount_label: string | null;
  extra_fee: number;
  total: number;
  status: OrderStatus;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod;
  cancel_reason: string | null;
  cancelled_at: string | null;
  cancelled_by: string | null;
  updated_at: string;
  items: OrderItem[];
  payments: PaymentRecord[];
}

export interface StockMovement {
  id: number;
  product_id: number;
  product_name?: string;
  type: StockMovementType;
  quantity_change: number;
  quantity_after: number;
  order_id: number | null;
  note: string | null;
  user_name: string;
  created_at: string;
}

export interface CashMovement {
  id: number;
  shift_id: number;
  type: CashMovementType;
  amount: number;
  note: string;
  user_name: string;
  created_at: string;
}

export interface Shift {
  id: number;
  opened_by_id: number | null;
  opened_by_name: string;
  opened_at: string;
  opening_cash: number;
  status: ShiftStatus;
  closed_at: string | null;
  closed_by_name: string | null;
  cash_sales: number | null;
  non_cash_sales: number | null;
  cash_in: number | null;
  cash_expenses: number | null;
  expected_cash: number | null;
  counted_cash: number | null;
  difference: number | null;
  transaction_count: number | null;
  note: string | null;
  movements?: CashMovement[];
}

export interface BusinessSettings {
  id: number;
  business_name: string;
  tagline: string;
  address: string;
  phone: string;
  receipt_footer: string;
  default_extra_fee: number;
  extra_fee_label: string;
  stock_enabled: boolean;
  transaction_prefix: string;
  qris_image_url: string | null;
  qris_nmid: string;
  bank_name: string;
  bank_account_number: string;
  bank_account_holder: string;
  cloud_storage_quota_mb: number;
  realtime_enabled: boolean;
  updated_at: string;
}

export interface SecurityAuditLog {
  id: number;
  actor_name: string;
  actor_role: string;
  action: string;
  resource: string;
  details: string | null;
  severity: "INFO" | "WARN" | "CRITICAL";
  created_at: string;
}

export interface RealtimeStreamEvent {
  id: string;
  channel: string;
  table: string;
  eventType: "INSERT" | "UPDATE" | "DELETE" | "HEARTBEAT";
  summary: string;
  payload: Record<string, unknown>;
  timestamp: string;
  source: "SUPABASE_REALTIME" | "LOCAL_SIMULATION";
}

export interface StorageFileItem {
  name: string;
  id?: string;
  size: number;
  mimeType: string;
  createdAt: string;
  publicUrl: string;
}

export interface SelectedTopping {
  toppingId: number;
  name: string;
  price: number;
}

export interface CartLine {
  key: string;
  productId: number;
  productName: string;
  categoryName: string;
  productType: ProductType;
  imageUrl: string | null;
  basePrice: number;
  sizeId: number | null;
  sizeName: string | null;
  sizeExtra: number;
  sugar: SugarLevel | null;
  ice: IceLevel | null;
  toppings: SelectedTopping[];
  note: string;
  quantity: number;
  costPrice: number | null;
  bundleSummary: string | null;
}

export interface OrderDiscount {
  label: string;
  type: DiscountType;
  value: number;
  minPurchase: number;
  promoId: number | null;
}

export interface CartState {
  lines: CartLine[];
  orderType: OrderType;
  customerName: string;
  tableNo: string;
  note: string;
  orderDiscount: OrderDiscount | null;
  extraFeeOverride: number | null;
  clientRequestId: string;
}

export interface CartTotals {
  itemCount: number;
  subtotal: number;
  lineDiscounts: Record<string, number>;
  linePromoNames: Record<string, string>;
  itemDiscount: number;
  orderDiscount: number;
  orderDiscountLabel: string | null;
  orderDiscountNotMet: boolean;
  extraFee: number;
  total: number;
  discountTotal: number;
}
