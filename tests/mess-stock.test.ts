import assert from "node:assert/strict";
import test from "node:test";
import { adjustStock, isLowStock, isStockQuantity, maxStock, stockDirectory } from "../src/lib/mess-stock";

test("receiving and using fractions preserves three-decimal stock balances", () => {
  assert.equal(adjustStock(0.1, "receive", 0.2), 0.3);
  assert.equal(adjustStock(0.3, "use", 0.2), 0.1);
  assert.equal(adjustStock(3.001, "use", 0.001), 3);
  assert.equal(adjustStock(15, "use", 15), 0);
});

test("invalid quantities, excess usage and overflow cannot be posted", () => {
  for (const invalid of [Infinity, NaN, -1, 1.0001, maxStock + 1]) {
    assert.equal(isStockQuantity(invalid), false);
    assert.equal(adjustStock(1, "receive", invalid), null);
    assert.equal(adjustStock(invalid, "use", 1), null);
  }
  assert.equal(adjustStock(1, "receive", 0), null);
  assert.equal(adjustStock(1, "use", 1.001), null);
  assert.equal(adjustStock(maxStock, "receive", 0.001), null);
});

test("shopping list includes the exact reorder level and empty items", () => {
  assert.equal(isLowStock({ quantity: 3, reorder_at: 3 }), true);
  assert.equal(isLowStock({ quantity: 0, reorder_at: 0 }), true);
  assert.equal(isLowStock({ quantity: 3.001, reorder_at: 3 }), false);
});

const pantry = [
  { name: "Rice", quantity: 20, reorder_at: 10, unit: "kg" },
  { name: "Milk", quantity: 3, reorder_at: 3, unit: "L" },
  { name: "Oil", quantity: 0, reorder_at: 0, unit: "L" },
  { name: "Brown rice", quantity: 1.25, reorder_at: 5, unit: "kg" },
].map((item, id) => ({ ...item, id: String(id), updated_at: "2026-12-0" + (id + 1) }));

test("restock order puts empty items first and keeps status counts mutually exclusive", () => {
  const { counts, visible } = stockDirectory(pantry, "all", "", "priority");
  assert.deepEqual(counts, { all: 4, in: 1, low: 2, out: 1 });
  assert.deepEqual(visible.map((item) => item.name), ["Oil", "Brown rice", "Milk", "Rice"]);
  assert.equal(counts.low + counts.out, pantry.filter(isLowStock).length);
  assert.equal(pantry[0].name, "Rice");
});

test("inventory search and sorting do not change stock totals or mix units", () => {
  const { counts, visible } = stockDirectory(pantry, "low", "  RICE ", "name");
  assert.deepEqual(visible.map((item) => item.name), ["Brown rice"]);
  assert.equal(counts.all, 4);
  assert.deepEqual(stockDirectory(pantry, "all", "", "recent").visible.map((item) => item.name),
    ["Brown rice", "Oil", "Milk", "Rice"]);
  assert.deepEqual(stockDirectory(pantry, "all", "", "name").visible.map((item) => item.name),
    ["Brown rice", "Milk", "Oil", "Rice"]);
  assert.deepEqual(stockDirectory(pantry, "out", "Milk", "priority").visible, []);
});
