export type StockItem = {
  id: string;
  name: string;
  unit: string;
  quantity: number;
  reorder_at: number;
  updated_at: string;
};

export const maxStock = 999_999_999.999;

export function isLowStock(item: Pick<StockItem, "quantity" | "reorder_at">) {
  return item.quantity <= item.reorder_at;
}

export function stockStatus(item: Pick<StockItem, "quantity" | "reorder_at">) {
  return item.quantity === 0 ? "out" : isLowStock(item) ? "low" : "in";
}

export type StockFilter = "all" | ReturnType<typeof stockStatus>;
export type StockSort = "priority" | "name" | "recent";
const priority = { out: 0, low: 1, in: 2 };

export function stockDirectory(items: StockItem[], filter: StockFilter = "all", search = "", sort: StockSort = "priority") {
  const counts = { all: items.length, in: 0, low: 0, out: 0 };
  const query = search.trim().toLowerCase();
  const visible = items.filter((item) => {
    const status = stockStatus(item);
    counts[status]++;
    return (filter === "all" || filter === status) && item.name.toLowerCase().includes(query);
  });
  visible.sort((a, b) => {
    const order = sort === "recent" ? Date.parse(b.updated_at) - Date.parse(a.updated_at)
      : sort === "priority" ? priority[stockStatus(a)] - priority[stockStatus(b)] : 0;
    return order || a.name.localeCompare(b.name, "en-IN");
  });
  return { counts, visible };
}

// Match numeric(12,3) in Postgres and avoid floating-point drift in partial packs.
export function isStockQuantity(value: number) {
  return value >= 0 && value <= maxStock && Number(value.toFixed(3)) === value;
}

export function adjustStock(current: number, action: "receive" | "use", amount: number) {
  if (!isStockQuantity(current) || !isStockQuantity(amount) || amount === 0) return null;
  const delta = Math.round(amount * 1000) * (action === "use" ? -1 : 1);
  const next = (Math.round(current * 1000) + delta) / 1000;
  return isStockQuantity(next) ? next : null;
}
