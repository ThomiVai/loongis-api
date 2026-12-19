import { Schema, model } from "mongoose";

export type SalesStock = {
  doubleBurgers: number;
  friesCommon: number;
  friesCheddar: number;
  friesLuck: number;
};

export const salesStockKeys = ["doubleBurgers", "friesCommon", "friesCheddar", "friesLuck"] as const;
export type SalesStockKey = typeof salesStockKeys[number];

interface SalesStockDocument extends SalesStock {
  _id: string;
  revision: number;
}

const count = { type: Number, required: true, min: 0, validate: Number.isSafeInteger };
const schema = new Schema<SalesStockDocument>({
  _id: { type: String, default: "main" },
  doubleBurgers: count,
  friesCommon: count,
  friesCheddar: count,
  friesLuck: count,
  revision: { type: Number, required: true, default: 0, min: 0 },
}, { timestamps: true });
export const SalesStockModel = model<SalesStockDocument>("SalesStock", schema);
