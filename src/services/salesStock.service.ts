import mongoose, { type ClientSession } from "mongoose";
import { SalesStockModel, salesStockKeys, type SalesStock, type SalesStockKey } from "../models/salesStock.model";
import type { OrderItemSnapshot } from "../models/order.model";

export class SalesStockError extends Error {
  constructor(public statusCode: number, message: string) { super(message); }
}

export const emptySalesStock = (): SalesStock => ({
  doubleBurgers: 0, friesCommon: 0, friesCheddar: 0, friesLuck: 0,
});

const burgerIds = new Set([1, 2, 3, 4]);
const friesById: Record<number, SalesStockKey> = {
  301: "friesCommon", 302: "friesCheddar", 303: "friesLuck",
};
const labels: Record<SalesStockKey, string> = {
  doubleBurgers: "hamburguesas dobles",
  friesCommon: "papas comunes individuales",
  friesCheddar: "papas cheddar y bacon individuales",
  friesLuck: "papas Luck individuales",
};

// Only standalone fries use the individual portions. Combo choices use the shared double count.
export function getSalesConsumption(items: Pick<OrderItemSnapshot, "legacyId" | "quantity" | "customization">[]): SalesStock {
  const result = emptySalesStock();
  for (const item of items) {
    const fries = friesById[item.legacyId];
    if (fries) result[fries] += item.quantity;
    if (burgerIds.has(item.legacyId) && item.customization.size?.id === "doble") {
      result.doubleBurgers += item.quantity;
    }
    for (const choice of item.customization.choices ?? []) {
      if (choice.kind === "burger" && choice.sizeId === "doble") result.doubleBurgers += item.quantity;
    }
  }
  return result;
}

export async function reserveSalesStock(items: OrderItemSnapshot[], session: ClientSession): Promise<SalesStock | undefined> {
  const stock = await SalesStockModel.findById("main").session(session).lean();
  if (!stock) return undefined;
  const needed = getSalesConsumption(items);
  const keys = salesStockKeys.filter(key => needed[key] > 0);
  if (!keys.length) return undefined;
  const filter: Record<string, unknown> = { _id: "main" };
  const increment: Record<string, number> = { revision: 1 };
  for (const key of keys) {
    filter[key] = { $gte: needed[key] };
    increment[key] = -needed[key];
  }
  const updated = await SalesStockModel.findOneAndUpdate(filter, { $inc: increment }, { session, new: true });
  if (!updated) throw new SalesStockError(409, "Ya no hay cupo suficiente de " + keys.map(key => labels[key]).join(", ") + ". Actualizá el carrito.");
  return needed;
}

export async function releaseSalesStock(reservation: SalesStock, session: ClientSession): Promise<void> {
  const increment: Record<string, number> = { revision: 1 };
  for (const key of salesStockKeys) if (reservation[key] > 0) increment[key] = reservation[key];
  const updated = await SalesStockModel.findByIdAndUpdate("main", { $inc: increment }, { session, new: true });
  if (!updated) throw new SalesStockError(409, "No se pudo reintegrar el cupo de venta.");
}

export function salesAvailability(legacyId: number | undefined, stock: SalesStock): { available: boolean; unavailableSizeIds?: string[] } {
  if (legacyId === undefined) return { available: true };
  const fries = friesById[legacyId];
  if (fries) return { available: stock[fries] > 0 };
  if (burgerIds.has(legacyId)) return { available: true, unavailableSizeIds: stock.doubleBurgers > 0 ? [] : ["doble"] };
  // Gula and Tranka each contain two doubles, and the daily combo contains one.
  if (legacyId === 101 || legacyId === 110) return { available: stock.doubleBurgers >= 2 };
  if (legacyId === 109) return { available: stock.doubleBurgers >= 1 };
  return { available: true };
}

export async function getSalesStock() {
  const doc = await SalesStockModel.findById("main").lean();
  if (!doc) return null;
  return { doubleBurgers: doc.doubleBurgers, friesCommon: doc.friesCommon,
    friesCheddar: doc.friesCheddar, friesLuck: doc.friesLuck, revision: doc.revision };
}

export async function setSalesStock(stock: SalesStock, revision: number | null) {
  if (!stock || salesStockKeys.some(key => !Number.isSafeInteger(stock[key]) || stock[key] < 0 || stock[key] > 1000000)) {
    throw new SalesStockError(400, "Ingresá cantidades enteras entre 0 y 1.000.000.");
  }
  if (revision === null) {
    try { await SalesStockModel.create({ _id: "main", ...stock, revision: 0 }); }
    catch (error) {
      if ((error as { code?: number }).code === 11000) throw new SalesStockError(409, "El cupo cambió. Actualizá antes de guardar.");
      throw error;
    }
  } else {
    const updated = await SalesStockModel.findOneAndUpdate(
      { _id: "main", revision }, { $set: stock, $inc: { revision: 1 } }, { new: true, runValidators: true },
    );
    if (!updated) throw new SalesStockError(409, "El cupo cambió. Actualizá antes de guardar.");
  }
  return getSalesStock();
}
