import { Order, PAYMENT_METHOD_LABELS } from "./types";

export type MapReduceJobType =
  | "REVENUE_BY_CATEGORY"
  | "TOP_PRODUCTS"
  | "PEAK_HOURS"
  | "PAYMENT_MIX";

export interface MapEmit {
  workerId: number;
  key: string;
  value: number;
  count: number;
  sourceTx: string;
}

export interface ShuffleGroup {
  key: string;
  partition: number;
  values: number[];
  counts: number[];
}

export interface ReduceOutput {
  key: string;
  totalValue: number;
  totalCount: number;
  sharePercent: number;
}

export interface MapReduceResult {
  jobType: MapReduceJobType;
  workerCount: number;
  inputOrderCount: number;
  inputRecordCount: number;
  mapDurationMs: number;
  shuffleDurationMs: number;
  reduceDurationMs: number;
  totalDurationMs: number;
  workerLoads: Array<{ workerId: number; records: number; emitted: number }>;
  sampleMapEmits: MapEmit[];
  shuffleGroups: ShuffleGroup[];
  reduced: ReduceOutput[];
}

function hashPartition(key: string, workerCount: number): number {
  let h = 0;
  for (let i = 0; i < key.length; i++) {
    h = (h * 31 + key.charCodeAt(i)) >>> 0;
  }
  return h % workerCount;
}

/**
 * Implementasi pipeline Map -> Shuffle/Partition -> Reduce di sisi Cloud Analytics
 * untuk demonstrasi mata kuliah Cloud Computing (Materi MapReduce & Big Data Analytics).
 */
export function runCloudMapReduce(
  orders: Order[],
  jobType: MapReduceJobType,
  workerCount: number = 4
): MapReduceResult {
  const validOrders = orders.filter((o) => o.status !== "DIBATALKAN");
  const safeWorkers = Math.max(1, Math.min(8, workerCount));

  // 1. INPUT SPLITTING (Sharding across N workers)
  const shards: Order[][] = Array.from({ length: safeWorkers }, () => []);
  validOrders.forEach((order, idx) => {
    shards[idx % safeWorkers].push(order);
  });

  // 2. MAP PHASE
  const t0 = performance.now();
  const allEmits: MapEmit[] = [];
  const workerLoads: Array<{ workerId: number; records: number; emitted: number }> = [];
  let inputRecordCount = 0;

  shards.forEach((shard, workerIdx) => {
    let emitted = 0;
    for (const order of shard) {
      if (jobType === "REVENUE_BY_CATEGORY") {
        for (const item of order.items) {
          inputRecordCount++;
          const net = Math.max(0, item.subtotal - item.discount_amount);
          allEmits.push({
            workerId: workerIdx + 1,
            key: item.category_name || "Lainnya",
            value: net,
            count: item.quantity,
            sourceTx: order.transaction_no,
          });
          emitted++;
        }
      } else if (jobType === "TOP_PRODUCTS") {
        for (const item of order.items) {
          inputRecordCount++;
          const net = Math.max(0, item.subtotal - item.discount_amount);
          allEmits.push({
            workerId: workerIdx + 1,
            key: item.product_name,
            value: net,
            count: item.quantity,
            sourceTx: order.transaction_no,
          });
          emitted++;
        }
      } else if (jobType === "PEAK_HOURS") {
        inputRecordCount++;
        const hour = new Date(order.created_at).getHours();
        const label = `${String(hour).padStart(2, "0")}:00 - ${String(hour).padStart(2, "0")}:59`;
        allEmits.push({
          workerId: workerIdx + 1,
          key: label,
          value: order.total,
          count: 1,
          sourceTx: order.transaction_no,
        });
        emitted++;
      } else {
        inputRecordCount++;
        allEmits.push({
          workerId: workerIdx + 1,
          key: PAYMENT_METHOD_LABELS[order.payment_method] ?? order.payment_method,
          value: order.total,
          count: 1,
          sourceTx: order.transaction_no,
        });
        emitted++;
      }
    }
    workerLoads.push({ workerId: workerIdx + 1, records: shard.length, emitted });
  });
  const t1 = performance.now();

  // 3. SHUFFLE & GROUP BY KEY + HASH PARTITION
  const groupMap = new Map<string, ShuffleGroup>();
  for (const emit of allEmits) {
    let group = groupMap.get(emit.key);
    if (!group) {
      group = {
        key: emit.key,
        partition: hashPartition(emit.key, safeWorkers) + 1,
        values: [],
        counts: [],
      };
      groupMap.set(emit.key, group);
    }
    group.values.push(emit.value);
    group.counts.push(emit.count);
  }
  const shuffleGroups = Array.from(groupMap.values()).sort((a, b) =>
    a.key.localeCompare(b.key)
  );
  const t2 = performance.now();

  // 4. REDUCE PHASE
  const rawReduced = shuffleGroups.map((g) => ({
    key: g.key,
    totalValue: g.values.reduce((acc, v) => acc + v, 0),
    totalCount: g.counts.reduce((acc, c) => acc + c, 0),
  }));

  const grandTotal = rawReduced.reduce((sum, r) => sum + r.totalValue, 0);
  const reduced: ReduceOutput[] = rawReduced
    .map((r) => ({
      ...r,
      sharePercent: grandTotal > 0 ? Math.round((r.totalValue / grandTotal) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.totalValue - a.totalValue);
  const t3 = performance.now();

  return {
    jobType,
    workerCount: safeWorkers,
    inputOrderCount: validOrders.length,
    inputRecordCount,
    mapDurationMs: Math.max(0.1, Number((t1 - t0).toFixed(2))),
    shuffleDurationMs: Math.max(0.1, Number((t2 - t1).toFixed(2))),
    reduceDurationMs: Math.max(0.1, Number((t3 - t2).toFixed(2))),
    totalDurationMs: Math.max(0.3, Number((t3 - t0).toFixed(2))),
    workerLoads,
    sampleMapEmits: allEmits.slice(0, 24),
    shuffleGroups,
    reduced,
  };
}
