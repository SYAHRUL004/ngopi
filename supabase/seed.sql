-- =============================================================================
-- ANGKRINGAN 6 SKS — Initial Seed Data (Supabase PostgreSQL)
-- Idempotent: aman dijalankan berulang kali tanpa menduplikasi data.
-- Akun bawaan:
--   - admin (PIN: 123456) | Role: ADMIN
--   - kasir (PIN: 111111) | Role: KASIR
-- =============================================================================

do $$
declare
  v_salt text;
  v_kopi bigint;
  v_nonkopi bigint;
  v_teh bigint;
  v_gorengan bigint;
  v_makanan bigint;
  v_paket bigint;

  t_shot bigint;
  t_susu bigint;
  t_aren bigint;
  t_keju bigint;
  t_coklat bigint;
  t_whip bigint;

  p_kopi_hitam bigint;
  p_kopi_susu bigint;
  p_kopi_aren bigint;
  p_kopi_tubruk bigint;
  p_es_kopi bigint;
  p_teh_manis bigint;
  p_es_teh bigint;
  p_teh_tarik bigint;
  p_susu_jahe bigint;
  p_jeruk bigint;
  p_bakwan bigint;
  p_tahu bigint;
  p_tempe bigint;
  p_pisang bigint;
  p_risol bigint;
  p_ubi bigint;
  p_nasi bigint;
  p_sate bigint;
  p_pkg_ngopi bigint;
  p_pkg_nongkrong bigint;
  p_pkg_hemat bigint;
begin
  -- 1. Seed Users (only if empty)
  if not exists (select 1 from public.pos_users where username = 'admin') then
    v_salt := encode(extensions.gen_random_bytes(16), 'hex');
    insert into public.pos_users(name, username, email, role, pin_hash, pin_salt, is_active)
    values (
      'Owner Angkringan', 'admin', 'admin@angkringan6sks.id', 'ADMIN',
      encode(extensions.digest(v_salt || ':123456', 'sha256'), 'hex'), v_salt, true
    );
  end if;

  if not exists (select 1 from public.pos_users where username = 'kasir') then
    v_salt := encode(extensions.gen_random_bytes(16), 'hex');
    insert into public.pos_users(name, username, email, role, pin_hash, pin_salt, is_active)
    values (
      'Kasir Sore', 'kasir', 'kasir@angkringan6sks.id', 'KASIR',
      encode(extensions.digest(v_salt || ':111111', 'sha256'), 'hex'), v_salt, true
    );
  end if;

  -- 2. Seed Business Settings
  insert into public.business_settings(
    id, business_name, tagline, address, phone, receipt_footer,
    default_extra_fee, extra_fee_label, stock_enabled, transaction_prefix,
    qris_nmid, bank_name, bank_account_number, bank_account_holder
  )
  values (
    1, 'ANGKRINGAN 6 SKS', 'KEDAI KOPI & GORENGAN',
    'Jl. Kaliurang Km. 6, Yogyakarta', '0812-0000-0006',
    'Terima kasih sudah mampir di Angkringan 6 SKS!',
    0, 'Biaya Tambahan', true, 'A6S',
    'ID1026000006SKS', 'Bank BCA', '734190284512', 'ANGKRINGAN 6 SKS'
  )
  on conflict (id) do nothing;

  -- Skip catalog seed if products already exist
  if exists (select 1 from public.products limit 1) then
    return;
  end if;

  -- 3. Categories
  insert into public.categories(name, sort_order) values ('Kopi', 1) on conflict (name) do update set sort_order = 1 returning id into v_kopi;
  insert into public.categories(name, sort_order) values ('Minuman Non-Kopi', 2) on conflict (name) do update set sort_order = 2 returning id into v_nonkopi;
  insert into public.categories(name, sort_order) values ('Teh', 3) on conflict (name) do update set sort_order = 3 returning id into v_teh;
  insert into public.categories(name, sort_order) values ('Gorengan', 4) on conflict (name) do update set sort_order = 4 returning id into v_gorengan;
  insert into public.categories(name, sort_order) values ('Makanan', 5) on conflict (name) do update set sort_order = 5 returning id into v_makanan;
  insert into public.categories(name, sort_order) values ('Paket Hemat', 6) on conflict (name) do update set sort_order = 6 returning id into v_paket;

  -- 4. Toppings
  insert into public.toppings(name, price) values ('Extra Shot', 4000) on conflict (name) do update set price = 4000 returning id into t_shot;
  insert into public.toppings(name, price) values ('Susu Tambahan', 3000) on conflict (name) do update set price = 3000 returning id into t_susu;
  insert into public.toppings(name, price) values ('Gula Aren', 2000) on conflict (name) do update set price = 2000 returning id into t_aren;
  insert into public.toppings(name, price) values ('Keju', 3000) on conflict (name) do update set price = 3000 returning id into t_keju;
  insert into public.toppings(name, price) values ('Cokelat', 3000) on conflict (name) do update set price = 3000 returning id into t_coklat;
  insert into public.toppings(name, price) values ('Whipped Cream', 4000) on conflict (name) do update set price = 4000 returning id into t_whip;

  -- 5. Products: Kopi
  insert into public.products(category_id, name, description, image_url, base_price, cost_price, product_type, has_sugar_option, has_ice_option, sort_order)
  values (v_kopi, 'Kopi Hitam', 'Kopi robusta tubruk saring, pekat dan harum.', 'res:kopi_hitam', 6000, 2000, 'MINUMAN', true, true, 1) returning id into p_kopi_hitam;
  insert into public.product_sizes(product_id, name, extra_price, is_default, sort_order) values (p_kopi_hitam, 'Regular', 0, true, 0), (p_kopi_hitam, 'Large', 3000, false, 1);
  insert into public.product_toppings(product_id, topping_id) values (p_kopi_hitam, t_shot), (p_kopi_hitam, t_aren);

  insert into public.products(category_id, name, description, image_url, base_price, cost_price, product_type, has_sugar_option, has_ice_option, sort_order)
  values (v_kopi, 'Kopi Susu', 'Espresso dengan susu segar, manis seimbang.', 'res:kopi_susu', 10000, 4000, 'MINUMAN', true, true, 2) returning id into p_kopi_susu;
  insert into public.product_sizes(product_id, name, extra_price, is_default, sort_order) values (p_kopi_susu, 'Regular', 0, true, 0), (p_kopi_susu, 'Large', 3000, false, 1);
  insert into public.product_toppings(product_id, topping_id) values (p_kopi_susu, t_shot), (p_kopi_susu, t_susu), (p_kopi_susu, t_aren), (p_kopi_susu, t_whip);

  insert into public.products(category_id, name, description, image_url, base_price, cost_price, product_type, has_sugar_option, has_ice_option, sort_order)
  values (v_kopi, 'Kopi Susu Gula Aren', 'Kopi susu dengan gula aren asli.', 'res:kopi_gula_aren', 12000, 5000, 'MINUMAN', true, true, 3) returning id into p_kopi_aren;
  insert into public.product_sizes(product_id, name, extra_price, is_default, sort_order) values (p_kopi_aren, 'Regular', 0, true, 0), (p_kopi_aren, 'Large', 3000, false, 1);
  insert into public.product_toppings(product_id, topping_id) values (p_kopi_aren, t_shot), (p_kopi_aren, t_susu), (p_kopi_aren, t_coklat), (p_kopi_aren, t_whip);

  insert into public.products(category_id, name, description, image_url, base_price, cost_price, product_type, has_sugar_option, has_ice_option, sort_order)
  values (v_kopi, 'Kopi Tubruk', 'Kopi tubruk tradisional, disajikan panas.', 'res:kopi_tubruk', 5000, 1500, 'MINUMAN', true, false, 4) returning id into p_kopi_tubruk;
  insert into public.product_toppings(product_id, topping_id) values (p_kopi_tubruk, t_aren);

  insert into public.products(category_id, name, description, image_url, base_price, cost_price, product_type, has_sugar_option, has_ice_option, sort_order)
  values (v_kopi, 'Es Kopi', 'Kopi hitam dingin yang menyegarkan.', 'res:es_kopi', 8000, 2500, 'MINUMAN', true, true, 5) returning id into p_es_kopi;
  insert into public.product_sizes(product_id, name, extra_price, is_default, sort_order) values (p_es_kopi, 'Regular', 0, true, 0), (p_es_kopi, 'Large', 3000, false, 1);
  insert into public.product_toppings(product_id, topping_id) values (p_es_kopi, t_shot), (p_es_kopi, t_susu), (p_es_kopi, t_aren);

  -- 6. Products: Teh
  insert into public.products(category_id, name, description, image_url, base_price, cost_price, product_type, has_sugar_option, has_ice_option, sort_order)
  values (v_teh, 'Teh Manis', 'Teh tubruk manis khas angkringan.', 'res:teh_manis', 3000, 800, 'MINUMAN', true, true, 6) returning id into p_teh_manis;
  insert into public.product_sizes(product_id, name, extra_price, is_default, sort_order) values (p_teh_manis, 'Small', 0, true, 0), (p_teh_manis, 'Regular', 1000, false, 1), (p_teh_manis, 'Large', 2000, false, 2);

  insert into public.products(category_id, name, description, image_url, base_price, cost_price, product_type, has_sugar_option, has_ice_option, sort_order)
  values (v_teh, 'Es Teh', 'Es teh manis jumbo.', 'res:es_teh', 4000, 1000, 'MINUMAN', true, true, 7) returning id into p_es_teh;
  insert into public.product_sizes(product_id, name, extra_price, is_default, sort_order) values (p_es_teh, 'Regular', 0, true, 0), (p_es_teh, 'Large', 2000, false, 1);

  insert into public.products(category_id, name, description, image_url, base_price, cost_price, product_type, has_sugar_option, has_ice_option, sort_order)
  values (v_teh, 'Teh Tarik', 'Teh susu ditarik hingga berbusa.', 'res:teh_tarik', 8000, 3000, 'MINUMAN', true, true, 8) returning id into p_teh_tarik;
  insert into public.product_sizes(product_id, name, extra_price, is_default, sort_order) values (p_teh_tarik, 'Regular', 0, true, 0), (p_teh_tarik, 'Large', 3000, false, 1);
  insert into public.product_toppings(product_id, topping_id) values (p_teh_tarik, t_coklat), (p_teh_tarik, t_whip);

  -- 7. Products: Minuman Non-Kopi
  insert into public.products(category_id, name, description, image_url, base_price, cost_price, product_type, has_sugar_option, has_ice_option, sort_order)
  values (v_nonkopi, 'Susu Jahe', 'Susu hangat dengan jahe bakar.', 'res:susu_jahe', 7000, 2500, 'MINUMAN', true, true, 9) returning id into p_susu_jahe;
  insert into public.product_sizes(product_id, name, extra_price, is_default, sort_order) values (p_susu_jahe, 'Regular', 0, true, 0);
  insert into public.product_toppings(product_id, topping_id) values (p_susu_jahe, t_susu), (p_susu_jahe, t_aren);

  insert into public.products(category_id, name, description, image_url, base_price, cost_price, product_type, has_sugar_option, has_ice_option, sort_order)
  values (v_nonkopi, 'Jeruk Peras', 'Perasan jeruk segar.', 'res:jeruk_peras', 6000, 2500, 'MINUMAN', true, true, 10) returning id into p_jeruk;
  insert into public.product_sizes(product_id, name, extra_price, is_default, sort_order) values (p_jeruk, 'Regular', 0, true, 0), (p_jeruk, 'Large', 2000, false, 1);

  -- 8. Products: Gorengan & Makanan (with stock tracking)
  insert into public.products(category_id, name, description, image_url, base_price, cost_price, product_type, track_stock, sort_order)
  values (v_gorengan, 'Bakwan', 'Bakwan sayur renyah.', 'res:bakwan', 1500, 600, 'MAKANAN', true, 11) returning id into p_bakwan;
  insert into public.inventory(product_id, quantity, min_stock) values (p_bakwan, 60, 10);
  insert into public.stock_movements(product_id, type, quantity_change, quantity_after, note, user_name) values (p_bakwan, 'INITIAL', 60, 60, 'Stok awal cloud seed', 'Sistem');

  insert into public.products(category_id, name, description, image_url, base_price, cost_price, product_type, track_stock, sort_order)
  values (v_gorengan, 'Tahu Isi', 'Tahu isi sayuran pedas.', 'res:tahu_isi', 1500, 600, 'MAKANAN', true, 12) returning id into p_tahu;
  insert into public.inventory(product_id, quantity, min_stock) values (p_tahu, 60, 10);
  insert into public.stock_movements(product_id, type, quantity_change, quantity_after, note, user_name) values (p_tahu, 'INITIAL', 60, 60, 'Stok awal cloud seed', 'Sistem');

  insert into public.products(category_id, name, description, image_url, base_price, cost_price, product_type, track_stock, sort_order)
  values (v_gorengan, 'Tempe Goreng', 'Tempe goreng tepung.', 'res:tempe_goreng', 1500, 500, 'MAKANAN', true, 13) returning id into p_tempe;
  insert into public.inventory(product_id, quantity, min_stock) values (p_tempe, 60, 10);
  insert into public.stock_movements(product_id, type, quantity_change, quantity_after, note, user_name) values (p_tempe, 'INITIAL', 60, 60, 'Stok awal cloud seed', 'Sistem');

  insert into public.products(category_id, name, description, image_url, base_price, cost_price, product_type, track_stock, sort_order)
  values (v_gorengan, 'Pisang Goreng', 'Pisang kepok goreng manis.', 'res:pisang_goreng', 2000, 800, 'MAKANAN', true, 14) returning id into p_pisang;
  insert into public.product_toppings(product_id, topping_id) values (p_pisang, t_keju), (p_pisang, t_coklat);
  insert into public.inventory(product_id, quantity, min_stock) values (p_pisang, 40, 8);
  insert into public.stock_movements(product_id, type, quantity_change, quantity_after, note, user_name) values (p_pisang, 'INITIAL', 40, 40, 'Stok awal cloud seed', 'Sistem');

  insert into public.products(category_id, name, description, image_url, base_price, cost_price, product_type, track_stock, sort_order)
  values (v_gorengan, 'Risol', 'Risol isi sayur & ragout.', 'res:risol', 2500, 1000, 'MAKANAN', true, 15) returning id into p_risol;
  insert into public.inventory(product_id, quantity, min_stock) values (p_risol, 30, 6);
  insert into public.stock_movements(product_id, type, quantity_change, quantity_after, note, user_name) values (p_risol, 'INITIAL', 30, 30, 'Stok awal cloud seed', 'Sistem');

  insert into public.products(category_id, name, description, image_url, base_price, cost_price, product_type, track_stock, sort_order)
  values (v_gorengan, 'Ubi Goreng', 'Ubi kuning goreng.', 'res:ubi_goreng', 1500, 500, 'MAKANAN', true, 16) returning id into p_ubi;
  insert into public.inventory(product_id, quantity, min_stock) values (p_ubi, 40, 8);
  insert into public.stock_movements(product_id, type, quantity_change, quantity_after, note, user_name) values (p_ubi, 'INITIAL', 40, 40, 'Stok awal cloud seed', 'Sistem');

  insert into public.products(category_id, name, description, image_url, base_price, cost_price, product_type, track_stock, sort_order)
  values (v_makanan, 'Nasi Kucing', 'Nasi bungkus sambal teri.', 'res:nasi_kucing', 3000, 1500, 'MAKANAN', true, 17) returning id into p_nasi;
  insert into public.inventory(product_id, quantity, min_stock) values (p_nasi, 30, 5);
  insert into public.stock_movements(product_id, type, quantity_change, quantity_after, note, user_name) values (p_nasi, 'INITIAL', 30, 30, 'Stok awal cloud seed', 'Sistem');

  insert into public.products(category_id, name, description, image_url, base_price, cost_price, product_type, track_stock, sort_order)
  values (v_makanan, 'Sate Usus', 'Sate usus bacem bakar.', 'res:sate_usus', 2500, 1000, 'MAKANAN', true, 18) returning id into p_sate;
  insert into public.inventory(product_id, quantity, min_stock) values (p_sate, 30, 5);
  insert into public.stock_movements(product_id, type, quantity_change, quantity_after, note, user_name) values (p_sate, 'INITIAL', 30, 30, 'Stok awal cloud seed', 'Sistem');

  -- 9. Products: Paket Hemat (Bundling)
  insert into public.products(category_id, name, description, image_url, base_price, cost_price, product_type, sort_order)
  values (v_paket, 'Paket Ngopi', 'Kopi Hitam + 3 gorengan (bakwan, tahu isi, tempe).', 'res:paket_ngopi', 9500, 3700, 'PAKET', 19) returning id into p_pkg_ngopi;
  insert into public.bundle_items(bundle_product_id, component_product_id, quantity)
  values (p_pkg_ngopi, p_kopi_hitam, 1), (p_pkg_ngopi, p_bakwan, 1), (p_pkg_ngopi, p_tahu, 1), (p_pkg_ngopi, p_tempe, 1);

  insert into public.products(category_id, name, description, image_url, base_price, cost_price, product_type, sort_order)
  values (v_paket, 'Paket Nongkrong', 'Kopi Susu + 5 gorengan campur.', 'res:paket_nongkrong', 18000, 7600, 'PAKET', 20) returning id into p_pkg_nongkrong;
  insert into public.bundle_items(bundle_product_id, component_product_id, quantity)
  values (p_pkg_nongkrong, p_kopi_susu, 1), (p_pkg_nongkrong, p_bakwan, 2), (p_pkg_nongkrong, p_tahu, 1), (p_pkg_nongkrong, p_pisang, 1), (p_pkg_nongkrong, p_risol, 1);

  insert into public.products(category_id, name, description, image_url, base_price, cost_price, product_type, sort_order)
  values (v_paket, 'Paket Hemat', 'Teh Manis + 2 gorengan (bakwan, tempe).', 'res:paket_hemat', 5500, 1900, 'PAKET', 21) returning id into p_pkg_hemat;
  insert into public.bundle_items(bundle_product_id, component_product_id, quantity)
  values (p_pkg_hemat, p_teh_manis, 1), (p_pkg_hemat, p_bakwan, 1), (p_pkg_hemat, p_tempe, 1);

  -- 10. Promo / Discounts
  insert into public.discounts(name, type, value, scope, product_id, min_purchase, is_active) values
    ('Diskon Pelajar 10%', 'PERCENT', 10, 'ORDER', null, 0, true),
    ('Potongan Rp5.000 (min. Rp50.000)', 'NOMINAL', 5000, 'ORDER', null, 50000, true),
    ('Promo Pisang Goreng Rp500', 'NOMINAL', 500, 'PRODUCT', p_pisang, 0, false),
    ('Promo Paket 5%', 'PERCENT', 5, 'BUNDLE', null, 0, false);

  -- 11. Initial Cloud Audit Log
  insert into public.security_audit_logs(actor_name, actor_role, action, resource, details, severity)
  values ('Sistem Cloud', 'SYSTEM', 'DATABASE_SEEDED', 'supabase_postgres', 'Inisialisasi skema, 21 menu, stok, promo, bucket pos-media, dan realtime selesai.', 'INFO');
end $$;
