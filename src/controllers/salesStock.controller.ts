import type { Request, Response } from "express";
import { getSalesStock, setSalesStock, SalesStockError } from "../services/salesStock.service";
import { salesStockKeys, type SalesStock } from "../models/salesStock.model";

export async function readSalesStock(_req: Request, res: Response) {
  try { res.status(200).json({ success: true, data: await getSalesStock() }); }
  catch { res.status(500).json({ success: false, message: "No se pudo consultar el cupo de venta." }); }
}

export async function updateSalesStock(req: Request, res: Response) {
  try {
    const body = req.body;
    if (!body || typeof body !== "object" || !(body.revision === null || Number.isSafeInteger(body.revision))) {
      throw new SalesStockError(400, "La configuración del cupo no es válida.");
    }
    const stock = Object.fromEntries(salesStockKeys.map(key => [key, body[key]])) as SalesStock;
    res.status(200).json({ success: true, data: await setSalesStock(stock, body.revision) });
  } catch (error) {
    res.status(error instanceof SalesStockError ? error.statusCode : 500).json({
      success: false, message: error instanceof SalesStockError ? error.message : "No se pudo guardar el cupo de venta.",
    });
  }
}
