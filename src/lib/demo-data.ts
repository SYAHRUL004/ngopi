import {
  BusinessSettings,
  Category,
  Discount,
  Order,
  PosUser,
  Product,
  SecurityAuditLog,
  Shift,
  StockMovement,
  Topping,
} from "./types";

export interface DemoStore {
  users: Array<PosUser & { pin: string; failedAttempts?: number }>;
  categories: Category[];
  toppings: Topping[];
  products: Product[];
  discounts: Discount[];
  orders: Order[];
  stockMovements: StockMovement[];
  shifts: Shift[];
  settings: BusinessSettings;
  auditLogs: SecurityAuditLog[];
  nextIds: {
    user: number;
    category: number;
    topping: number;
    product: number;
    discount: number;
    order: number;
    movement: number;
    shift: number;
    cashMovement: number;
    audit: number;
  };
}

export function createInitialDemoStore(): DemoStore {
  const now = new Date();
  const nowIso = now.toISOString();
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600_000).toISOString();
  const daysAgo = (d: number, hour = 19) => {
    const dt = new Date(now);
    dt.setDate(dt.getDate() - d);
    dt.setHours(hour, 15, 0, 0);
    return dt.toISOString();
  };

  const categories: Category[] = [
    { id: 1, name: "Kopi", sort_order: 1 },
    { id: 2, name: "Minuman Non-Kopi", sort_order: 2 },
    { id: 3, name: "Teh", sort_order: 3 },
    { id: 4, name: "Gorengan", sort_order: 4 },
    { id: 5, name: "Makanan", sort_order: 5 },
    { id: 6, name: "Paket Hemat", sort_order: 6 },
  ];

  const toppings: Topping[] = [
    { id: 1, name: "Extra Shot", price: 4000, is_active: true },
    { id: 2, name: "Susu Tambahan", price: 3000, is_active: true },
    { id: 3, name: "Gula Aren", price: 2000, is_active: true },
    { id: 4, name: "Keju", price: 3000, is_active: true },
    { id: 5, name: "Cokelat", price: 3000, is_active: true },
    { id: 6, name: "Whipped Cream", price: 4000, is_active: true },
  ];

  const byTop = (ids: number[]) => toppings.filter((t) => ids.includes(t.id));
  const catName = (id: number) => categories.find((c) => c.id === id)?.name ?? "";

  let sizeSeq = 1;
  const mkSizes = (productId: number, arr: Array<[string, number]>) =>
    arr.map(([name, extra_price], i) => ({
      id: sizeSeq++,
      product_id: productId,
      name,
      extra_price,
      is_default: i === 0,
      sort_order: i,
    }));

  const products: Product[] = [
    // Kopi
    {
      id: 1, category_id: 1, category_name: catName(1), name: "Kopi Hitam",
      description: "Kopi robusta tubruk saring, pekat dan harum.", image_url: "res:kopi_hitam",
      base_price: 6000, cost_price: 2000, product_type: "MINUMAN",
      has_sugar_option: true, has_ice_option: true, track_stock: false,
      is_available: true, is_active: true, sort_order: 1,
      sizes: mkSizes(1, [["Regular", 0], ["Large", 3000]]),
      toppings: byTop([1, 3]), bundle_items: [], inventory: null,
    },
    {
      id: 2, category_id: 1, category_name: catName(1), name: "Kopi Susu",
      description: "Espresso dengan susu segar, manis seimbang.", image_url: "res:kopi_susu",
      base_price: 10000, cost_price: 4000, product_type: "MINUMAN",
      has_sugar_option: true, has_ice_option: true, track_stock: false,
      is_available: true, is_active: true, sort_order: 2,
      sizes: mkSizes(2, [["Regular", 0], ["Large", 3000]]),
      toppings: byTop([1, 2, 3, 6]), bundle_items: [], inventory: null,
    },
    {
      id: 3, category_id: 1, category_name: catName(1), name: "Kopi Susu Gula Aren",
      description: "Kopi susu dengan gula aren asli.", image_url: "res:kopi_gula_aren",
      base_price: 12000, cost_price: 5000, product_type: "MINUMAN",
      has_sugar_option: true, has_ice_option: true, track_stock: false,
      is_available: true, is_active: true, sort_order: 3,
      sizes: mkSizes(3, [["Regular", 0], ["Large", 3000]]),
      toppings: byTop([1, 2, 5, 6]), bundle_items: [], inventory: null,
    },
    {
      id: 4, category_id: 1, category_name: catName(1), name: "Kopi Tubruk",
      description: "Kopi tubruk tradisional, disajikan panas.", image_url: "res:kopi_tubruk",
      base_price: 5000, cost_price: 1500, product_type: "MINUMAN",
      has_sugar_option: true, has_ice_option: false, track_stock: false,
      is_available: true, is_active: true, sort_order: 4,
      sizes: [], toppings: byTop([3]), bundle_items: [], inventory: null,
    },
    {
      id: 5, category_id: 1, category_name: catName(1), name: "Es Kopi",
      description: "Kopi hitam dingin yang menyegarkan.", image_url: "res:es_kopi",
      base_price: 8000, cost_price: 2500, product_type: "MINUMAN",
      has_sugar_option: true, has_ice_option: true, track_stock: false,
      is_available: true, is_active: true, sort_order: 5,
      sizes: mkSizes(5, [["Regular", 0], ["Large", 3000]]),
      toppings: byTop([1, 2, 3]), bundle_items: [], inventory: null,
    },
    // Teh
    {
      id: 6, category_id: 3, category_name: catName(3), name: "Teh Manis",
      description: "Teh tubruk manis khas angkringan.", image_url: "res:teh_manis",
      base_price: 3000, cost_price: 800, product_type: "MINUMAN",
      has_sugar_option: true, has_ice_option: true, track_stock: false,
      is_available: true, is_active: true, sort_order: 6,
      sizes: mkSizes(6, [["Small", 0], ["Regular", 1000], ["Large", 2000]]),
      toppings: [], bundle_items: [], inventory: null,
    },
    {
      id: 7, category_id: 3, category_name: catName(3), name: "Es Teh",
      description: "Es teh manis jumbo.", image_url: "res:es_teh",
      base_price: 4000, cost_price: 1000, product_type: "MINUMAN",
      has_sugar_option: true, has_ice_option: true, track_stock: false,
      is_available: true, is_active: true, sort_order: 7,
      sizes: mkSizes(7, [["Regular", 0], ["Large", 2000]]),
      toppings: [], bundle_items: [], inventory: null,
    },
    {
      id: 8, category_id: 3, category_name: catName(3), name: "Teh Tarik",
      description: "Teh susu ditarik hingga berbusa.", image_url: "res:teh_tarik",
      base_price: 8000, cost_price: 3000, product_type: "MINUMAN",
      has_sugar_option: true, has_ice_option: true, track_stock: false,
      is_available: true, is_active: true, sort_order: 8,
      sizes: mkSizes(8, [["Regular", 0], ["Large", 3000]]),
      toppings: byTop([5, 6]), bundle_items: [], inventory: null,
    },
    // Non-Kopi
    {
      id: 9, category_id: 2, category_name: catName(2), name: "Susu Jahe",
      description: "Susu hangat dengan jahe bakar.", image_url: "res:susu_jahe",
      base_price: 7000, cost_price: 2500, product_type: "MINUMAN",
      has_sugar_option: true, has_ice_option: true, track_stock: false,
      is_available: true, is_active: true, sort_order: 9,
      sizes: mkSizes(9, [["Regular", 0]]),
      toppings: byTop([2, 3]), bundle_items: [], inventory: null,
    },
    {
      id: 10, category_id: 2, category_name: catName(2), name: "Jeruk Peras",
      description: "Perasan jeruk segar.", image_url: "res:jeruk_peras",
      base_price: 6000, cost_price: 2500, product_type: "MINUMAN",
      has_sugar_option: true, has_ice_option: true, track_stock: false,
      is_available: true, is_active: true, sort_order: 10,
      sizes: mkSizes(10, [["Regular", 0], ["Large", 2000]]),
      toppings: [], bundle_items: [], inventory: null,
    },
    // Gorengan & Makanan
    {
      id: 11, category_id: 4, category_name: catName(4), name: "Bakwan",
      description: "Bakwan sayur renyah.", image_url: "res:bakwan",
      base_price: 1500, cost_price: 600, product_type: "MAKANAN",
      has_sugar_option: false, has_ice_option: false, track_stock: true,
      is_available: true, is_active: true, sort_order: 11,
      sizes: [], toppings: [], bundle_items: [],
      inventory: { product_id: 11, quantity: 55, min_stock: 10, unit: "pcs", updated_at: nowIso },
    },
    {
      id: 12, category_id: 4, category_name: catName(4), name: "Tahu Isi",
      description: "Tahu isi sayuran pedas.", image_url: "res:tahu_isi",
      base_price: 1500, cost_price: 600, product_type: "MAKANAN",
      has_sugar_option: false, has_ice_option: false, track_stock: true,
      is_available: true, is_active: true, sort_order: 12,
      sizes: [], toppings: [], bundle_items: [],
      inventory: { product_id: 12, quantity: 58, min_stock: 10, unit: "pcs", updated_at: nowIso },
    },
    {
      id: 13, category_id: 4, category_name: catName(4), name: "Tempe Goreng",
      description: "Tempe goreng tepung.", image_url: "res:tempe_goreng",
      base_price: 1500, cost_price: 500, product_type: "MAKANAN",
      has_sugar_option: false, has_ice_option: false, track_stock: true,
      is_available: true, is_active: true, sort_order: 13,
      sizes: [], toppings: [], bundle_items: [],
      inventory: { product_id: 13, quantity: 54, min_stock: 10, unit: "pcs", updated_at: nowIso },
    },
    {
      id: 14, category_id: 4, category_name: catName(4), name: "Pisang Goreng",
      description: "Pisang kepok goreng manis.", image_url: "res:pisang_goreng",
      base_price: 2000, cost_price: 800, product_type: "MAKANAN",
      has_sugar_option: false, has_ice_option: false, track_stock: true,
      is_available: true, is_active: true, sort_order: 14,
      sizes: [], toppings: byTop([4, 5]), bundle_items: [],
      inventory: { product_id: 14, quantity: 36, min_stock: 8, unit: "pcs", updated_at: nowIso },
    },
    {
      id: 15, category_id: 4, category_name: catName(4), name: "Risol",
      description: "Risol isi sayur & ragout.", image_url: "res:risol",
      base_price: 2500, cost_price: 1000, product_type: "MAKANAN",
      has_sugar_option: false, has_ice_option: false, track_stock: true,
      is_available: true, is_active: true, sort_order: 15,
      sizes: [], toppings: [], bundle_items: [],
      inventory: { product_id: 15, quantity: 28, min_stock: 6, unit: "pcs", updated_at: nowIso },
    },
    {
      id: 16, category_id: 4, category_name: catName(4), name: "Ubi Goreng",
      description: "Ubi kuning goreng.", image_url: "res:ubi_goreng",
      base_price: 1500, cost_price: 500, product_type: "MAKANAN",
      has_sugar_option: false, has_ice_option: false, track_stock: true,
      is_available: true, is_active: true, sort_order: 16,
      sizes: [], toppings: [], bundle_items: [],
      inventory: { product_id: 16, quantity: 40, min_stock: 8, unit: "pcs", updated_at: nowIso },
    },
    {
      id: 17, category_id: 5, category_name: catName(5), name: "Nasi Kucing",
      description: "Nasi bungkus sambal teri.", image_url: "res:nasi_kucing",
      base_price: 3000, cost_price: 1500, product_type: "MAKANAN",
      has_sugar_option: false, has_ice_option: false, track_stock: true,
      is_available: true, is_active: true, sort_order: 17,
      sizes: [], toppings: [], bundle_items: [],
      inventory: { product_id: 17, quantity: 26, min_stock: 5, unit: "pcs", updated_at: nowIso },
    },
    {
      id: 18, category_id: 5, category_name: catName(5), name: "Sate Usus",
      description: "Sate usus bacem bakar.", image_url: "res:sate_usus",
      base_price: 2500, cost_price: 1000, product_type: "MAKANAN",
      has_sugar_option: false, has_ice_option: false, track_stock: true,
      is_available: true, is_active: true, sort_order: 18,
      sizes: [], toppings: [], bundle_items: [],
      inventory: { product_id: 18, quantity: 7, min_stock: 10, unit: "pcs", updated_at: nowIso },
    },
    // Paket
    {
      id: 19, category_id: 6, category_name: catName(6), name: "Paket Ngopi",
      description: "Kopi Hitam + 3 gorengan (bakwan, tahu isi, tempe).", image_url: "res:paket_ngopi",
      base_price: 9500, cost_price: 3700, product_type: "PAKET",
      has_sugar_option: false, has_ice_option: false, track_stock: false,
      is_available: true, is_active: true, sort_order: 19,
      sizes: [], toppings: [],
      bundle_items: [
        { bundle_product_id: 19, component_product_id: 1, quantity: 1, component_name: "Kopi Hitam" },
        { bundle_product_id: 19, component_product_id: 11, quantity: 1, component_name: "Bakwan" },
        { bundle_product_id: 19, component_product_id: 12, quantity: 1, component_name: "Tahu Isi" },
        { bundle_product_id: 19, component_product_id: 13, quantity: 1, component_name: "Tempe Goreng" },
      ],
      inventory: null,
    },
    {
      id: 20, category_id: 6, category_name: catName(6), name: "Paket Nongkrong",
      description: "Kopi Susu + 5 gorengan campur.", image_url: "res:paket_nongkrong",
      base_price: 18000, cost_price: 7600, product_type: "PAKET",
      has_sugar_option: false, has_ice_option: false, track_stock: false,
      is_available: true, is_active: true, sort_order: 20,
      sizes: [], toppings: [],
      bundle_items: [
        { bundle_product_id: 20, component_product_id: 2, quantity: 1, component_name: "Kopi Susu" },
        { bundle_product_id: 20, component_product_id: 11, quantity: 2, component_name: "Bakwan" },
        { bundle_product_id: 20, component_product_id: 12, quantity: 1, component_name: "Tahu Isi" },
        { bundle_product_id: 20, component_product_id: 14, quantity: 1, component_name: "Pisang Goreng" },
        { bundle_product_id: 20, component_product_id: 15, quantity: 1, component_name: "Risol" },
      ],
      inventory: null,
    },
    {
      id: 21, category_id: 6, category_name: catName(6), name: "Paket Hemat",
      description: "Teh Manis + 2 gorengan (bakwan, tempe).", image_url: "res:paket_hemat",
      base_price: 5500, cost_price: 1900, product_type: "PAKET",
      has_sugar_option: false, has_ice_option: false, track_stock: false,
      is_available: true, is_active: true, sort_order: 21,
      sizes: [], toppings: [],
      bundle_items: [
        { bundle_product_id: 21, component_product_id: 6, quantity: 1, component_name: "Teh Manis" },
        { bundle_product_id: 21, component_product_id: 11, quantity: 1, component_name: "Bakwan" },
        { bundle_product_id: 21, component_product_id: 13, quantity: 1, component_name: "Tempe Goreng" },
      ],
      inventory: null,
    },
  ];

  const discounts: Discount[] = [
    { id: 1, name: "Diskon Pelajar 10%", type: "PERCENT", value: 10, scope: "ORDER", product_id: null, min_purchase: 0, is_active: true },
    { id: 2, name: "Potongan Rp5.000 (min. Rp50.000)", type: "NOMINAL", value: 5000, scope: "ORDER", product_id: null, min_purchase: 50000, is_active: true },
    { id: 3, name: "Promo Pisang Goreng Rp500", type: "NOMINAL", value: 500, scope: "PRODUCT", product_id: 14, min_purchase: 0, is_active: false },
    { id: 4, name: "Promo Paket 5%", type: "PERCENT", value: 5, scope: "BUNDLE", product_id: null, min_purchase: 0, is_active: false },
  ];

  // Sample realistic transactions across last few days + today so Analytics & MapReduce look alive right away
  const orders: Order[] = [
    {
      id: 1, transaction_no: "A6S-DEMO-0001", queue_no: 1, client_request_id: "demo-req-1",
      created_at: hoursAgo(2.5), cashier_id: 2, cashier_name: "Kasir Sore", shift_id: 1,
      customer_name: "Budi", order_type: "DINE_IN", table_no: "04", note: null,
      item_count: 3, subtotal: 28000, item_discount: 0, order_discount: 0, discount_label: null,
      extra_fee: 0, total: 28000, status: "SELESAI", payment_status: "LUNAS", payment_method: "QRIS",
      cancel_reason: null, cancelled_at: null, cancelled_by: null, updated_at: hoursAgo(2.2),
      items: [
        {
          id: 1, order_id: 1, product_id: 3, product_name: "Kopi Susu Gula Aren", category_name: "Kopi",
          product_type: "MINUMAN", size_name: "Large", size_extra: 3000, sugar_level: "LESS", ice_level: "NORMAL",
          note: null, bundle_summary: null, base_price: 12000, unit_price: 19000, quantity: 1,
          subtotal: 19000, discount_amount: 0, cost_price: 5000,
          options: [{ option_type: "TOPPING", name: "Extra Shot", price: 4000 }],
        },
        {
          id: 2, order_id: 1, product_id: 17, product_name: "Nasi Kucing", category_name: "Makanan",
          product_type: "MAKANAN", size_name: null, size_extra: 0, sugar_level: null, ice_level: null,
          note: null, bundle_summary: null, base_price: 3000, unit_price: 3000, quantity: 2,
          subtotal: 6000, discount_amount: 0, cost_price: 1500, options: [],
        },
        {
          id: 3, order_id: 1, product_id: 11, product_name: "Bakwan", category_name: "Gorengan",
          product_type: "MAKANAN", size_name: null, size_extra: 0, sugar_level: null, ice_level: null,
          note: null, bundle_summary: null, base_price: 1500, unit_price: 1500, quantity: 2,
          subtotal: 3000, discount_amount: 0, cost_price: 600, options: [],
        },
      ],
      payments: [{ method: "QRIS", amount: 28000, amount_received: 28000, change_amount: 0, status: "LUNAS", reference: "QRIS-882104", paid_at: hoursAgo(2.5) }],
    },
    {
      id: 2, transaction_no: "A6S-DEMO-0002", queue_no: 2, client_request_id: "demo-req-2",
      created_at: hoursAgo(1.1), cashier_id: 2, cashier_name: "Kasir Sore", shift_id: 1,
      customer_name: "Rina", order_type: "TAKE_AWAY", table_no: null, note: "Cabai pisah",
      item_count: 2, subtotal: 27500, item_discount: 0, order_discount: 0, discount_label: null,
      extra_fee: 0, total: 27500, status: "DIPROSES", payment_status: "LUNAS", payment_method: "TUNAI",
      cancel_reason: null, cancelled_at: null, cancelled_by: null, updated_at: hoursAgo(1.0),
      items: [
        {
          id: 4, order_id: 2, product_id: 20, product_name: "Paket Nongkrong", category_name: "Paket Hemat",
          product_type: "PAKET", size_name: null, size_extra: 0, sugar_level: null, ice_level: null,
          note: null, bundle_summary: "Kopi Susu x1, Bakwan x2, Tahu Isi x1, Pisang Goreng x1, Risol x1",
          base_price: 18000, unit_price: 18000, quantity: 1, subtotal: 18000, discount_amount: 0, cost_price: 7600, options: [],
        },
        {
          id: 5, order_id: 2, product_id: 19, product_name: "Paket Ngopi", category_name: "Paket Hemat",
          product_type: "PAKET", size_name: null, size_extra: 0, sugar_level: null, ice_level: null,
          note: null, bundle_summary: "Kopi Hitam x1, Bakwan x1, Tahu Isi x1, Tempe Goreng x1",
          base_price: 9500, unit_price: 9500, quantity: 1, subtotal: 9500, discount_amount: 0, cost_price: 3700, options: [],
        },
      ],
      payments: [{ method: "TUNAI", amount: 27500, amount_received: 50000, change_amount: 22500, status: "LUNAS", reference: null, paid_at: hoursAgo(1.1) }],
    },
    {
      id: 3, transaction_no: "A6S-DEMO-0003", queue_no: 3, client_request_id: "demo-req-3",
      created_at: hoursAgo(0.3), cashier_id: 1, cashier_name: "Owner Angkringan", shift_id: 1,
      customer_name: "Dika", order_type: "DINE_IN", table_no: "02", note: null,
      item_count: 3, subtotal: 24000, item_discount: 0, order_discount: 2400, discount_label: "Diskon Pelajar 10%",
      extra_fee: 0, total: 21600, status: "MENUNGGU", payment_status: "LUNAS", payment_method: "TRANSFER",
      cancel_reason: null, cancelled_at: null, cancelled_by: null, updated_at: hoursAgo(0.3),
      items: [
        {
          id: 6, order_id: 3, product_id: 2, product_name: "Kopi Susu", category_name: "Kopi",
          product_type: "MINUMAN", size_name: "Regular", size_extra: 0, sugar_level: "NORMAL", ice_level: "LESS",
          note: null, bundle_summary: null, base_price: 10000, unit_price: 10000, quantity: 2,
          subtotal: 20000, discount_amount: 0, cost_price: 4000, options: [],
        },
        {
          id: 7, order_id: 3, product_id: 14, product_name: "Pisang Goreng", category_name: "Gorengan",
          product_type: "MAKANAN", size_name: null, size_extra: 0, sugar_level: null, ice_level: null,
          note: null, bundle_summary: null, base_price: 2000, unit_price: 2000, quantity: 2,
          subtotal: 4000, discount_amount: 0, cost_price: 800, options: [],
        },
      ],
      payments: [{ method: "TRANSFER", amount: 21600, amount_received: 21600, change_amount: 0, status: "LUNAS", reference: "BCA-901277", paid_at: hoursAgo(0.3) }],
    },
    {
      id: 4, transaction_no: "A6S-PREV-0001", queue_no: 1, client_request_id: "demo-req-4",
      created_at: daysAgo(1, 20), cashier_id: 2, cashier_name: "Kasir Sore", shift_id: null,
      customer_name: "Siti", order_type: "DINE_IN", table_no: "01", note: null,
      item_count: 4, subtotal: 35000, item_discount: 0, order_discount: 0, discount_label: null,
      extra_fee: 0, total: 35000, status: "SELESAI", payment_status: "LUNAS", payment_method: "TUNAI",
      cancel_reason: null, cancelled_at: null, cancelled_by: null, updated_at: daysAgo(1, 20),
      items: [
        {
          id: 8, order_id: 4, product_id: 8, product_name: "Teh Tarik", category_name: "Teh",
          product_type: "MINUMAN", size_name: "Large", size_extra: 3000, sugar_level: "NORMAL", ice_level: "NORMAL",
          note: null, bundle_summary: null, base_price: 8000, unit_price: 11000, quantity: 2,
          subtotal: 22000, discount_amount: 0, cost_price: 3000, options: [],
        },
        {
          id: 9, order_id: 4, product_id: 18, product_name: "Sate Usus", category_name: "Makanan",
          product_type: "MAKANAN", size_name: null, size_extra: 0, sugar_level: null, ice_level: null,
          note: null, bundle_summary: null, base_price: 2500, unit_price: 2500, quantity: 4,
          subtotal: 10000, discount_amount: 0, cost_price: 1000, options: [],
        },
        {
          id: 10, order_id: 4, product_id: 13, product_name: "Tempe Goreng", category_name: "Gorengan",
          product_type: "MAKANAN", size_name: null, size_extra: 0, sugar_level: null, ice_level: null,
          note: null, bundle_summary: null, base_price: 1500, unit_price: 1500, quantity: 2,
          subtotal: 3000, discount_amount: 0, cost_price: 500, options: [],
        },
      ],
      payments: [{ method: "TUNAI", amount: 35000, amount_received: 50000, change_amount: 15000, status: "LUNAS", reference: null, paid_at: daysAgo(1, 20) }],
    },
    {
      id: 5, transaction_no: "A6S-PREV-0002", queue_no: 1, client_request_id: "demo-req-5",
      created_at: daysAgo(2, 18), cashier_id: 1, cashier_name: "Owner Angkringan", shift_id: null,
      customer_name: "Fajar", order_type: "TAKE_AWAY", table_no: null, note: null,
      item_count: 3, subtotal: 24500, item_discount: 0, order_discount: 0, discount_label: null,
      extra_fee: 0, total: 24500, status: "SELESAI", payment_status: "LUNAS", payment_method: "QRIS",
      cancel_reason: null, cancelled_at: null, cancelled_by: null, updated_at: daysAgo(2, 18),
      items: [
        {
          id: 11, order_id: 5, product_id: 9, product_name: "Susu Jahe", category_name: "Minuman Non-Kopi",
          product_type: "MINUMAN", size_name: "Regular", size_extra: 0, sugar_level: "NORMAL", ice_level: "HOT",
          note: null, bundle_summary: null, base_price: 7000, unit_price: 7000, quantity: 2,
          subtotal: 14000, discount_amount: 0, cost_price: 2500, options: [],
        },
        {
          id: 12, order_id: 5, product_id: 15, product_name: "Risol", category_name: "Gorengan",
          product_type: "MAKANAN", size_name: null, size_extra: 0, sugar_level: null, ice_level: null,
          note: null, bundle_summary: null, base_price: 2500, unit_price: 2500, quantity: 2,
          subtotal: 5000, discount_amount: 0, cost_price: 1000, options: [],
        },
        {
          id: 13, order_id: 5, product_id: 21, product_name: "Paket Hemat", category_name: "Paket Hemat",
          product_type: "PAKET", size_name: null, size_extra: 0, sugar_level: null, ice_level: null,
          note: null, bundle_summary: "Teh Manis x1, Bakwan x1, Tempe Goreng x1",
          base_price: 5500, unit_price: 5500, quantity: 1, subtotal: 5500, discount_amount: 0, cost_price: 1900, options: [],
        },
      ],
      payments: [{ method: "QRIS", amount: 24500, amount_received: 24500, change_amount: 0, status: "LUNAS", reference: "QRIS-552019", paid_at: daysAgo(2, 18) }],
    },
  ];

  const stockMovements: StockMovement[] = [
    { id: 1, product_id: 11, product_name: "Bakwan", type: "INITIAL", quantity_change: 60, quantity_after: 60, order_id: null, note: "Stok awal cloud", user_name: "Sistem", created_at: daysAgo(3) },
    { id: 2, product_id: 11, product_name: "Bakwan", type: "SALE", quantity_change: -5, quantity_after: 55, order_id: 2, note: "Penjualan A6S-DEMO-0002", user_name: "Kasir Sore", created_at: hoursAgo(1.1) },
    { id: 3, product_id: 18, product_name: "Sate Usus", type: "SALE", quantity_change: -4, quantity_after: 7, order_id: 4, note: "Penjualan A6S-PREV-0001 (Stok rendah)", user_name: "Kasir Sore", created_at: daysAgo(1, 20) },
  ];

  const shifts: Shift[] = [
    {
      id: 1, opened_by_id: 2, opened_by_name: "Kasir Sore", opened_at: hoursAgo(4),
      opening_cash: 200000, status: "OPEN", closed_at: null, closed_by_name: null,
      cash_sales: null, non_cash_sales: null, cash_in: null, cash_expenses: null,
      expected_cash: null, counted_cash: null, difference: null, transaction_count: null,
      note: "Shift sore operasional",
      movements: [
        { id: 1, shift_id: 1, type: "EXPENSE", amount: 15000, note: "Beli es batu kristal", user_name: "Kasir Sore", created_at: hoursAgo(2) },
      ],
    },
  ];

  const settings: BusinessSettings = {
    id: 1,
    business_name: "ANGKRINGAN 6 SKS",
    tagline: "KEDAI KOPI & GORENGAN",
    address: "Jl. Kaliurang Km. 6, Yogyakarta",
    phone: "0812-0000-0006",
    receipt_footer: "Terima kasih sudah mampir di Angkringan 6 SKS!",
    default_extra_fee: 0,
    extra_fee_label: "Biaya Tambahan",
    stock_enabled: true,
    transaction_prefix: "A6S",
    qris_image_url: null,
    qris_nmid: "ID1026000006SKS",
    bank_name: "Bank BCA",
    bank_account_number: "734190284512",
    bank_account_holder: "ANGKRINGAN 6 SKS",
    cloud_storage_quota_mb: 100,
    realtime_enabled: true,
    updated_at: nowIso,
  };

  const auditLogs: SecurityAuditLog[] = [
    { id: 1, actor_name: "Sistem Cloud", actor_role: "SYSTEM", action: "CLOUD_BOOT", resource: "vercel_runtime", details: "Aplikasi web Cloud POS Angkringan 6 SKS siap digunakan.", severity: "INFO", created_at: hoursAgo(4) },
    { id: 2, actor_name: "Kasir Sore", actor_role: "KASIR", action: "SHIFT_OPENED", resource: "shifts", details: "Membuka shift kasir dengan saldo awal Rp200.000", severity: "INFO", created_at: hoursAgo(4) },
    { id: 3, actor_name: "Owner Angkringan", actor_role: "ADMIN", action: "RLS_VERIFIED", resource: "supabase_security", details: "Verifikasi kebijakan RBAC (ADMIN & KASIR) dan proteksi hash PIN.", severity: "INFO", created_at: hoursAgo(1) },
  ];

  return {
    users: [
      { id: 1, name: "Owner Angkringan", username: "admin", email: "admin@angkringan6sks.id", role: "ADMIN", is_active: true, pin: "123456", created_at: daysAgo(7) },
      { id: 2, name: "Kasir Sore", username: "kasir", email: "kasir@angkringan6sks.id", role: "KASIR", is_active: true, pin: "111111", created_at: daysAgo(7) },
    ],
    categories,
    toppings,
    products,
    discounts,
    orders,
    stockMovements,
    shifts,
    settings,
    auditLogs,
    nextIds: {
      user: 3,
      category: 7,
      topping: 7,
      product: 22,
      discount: 5,
      order: 6,
      movement: 4,
      shift: 2,
      cashMovement: 2,
      audit: 4,
    },
  };
}
