import { readSalesStock, updateSalesStock } from "../controllers/salesStock.controller";
import { requireOwner } from "../middlewares/requireAdmin";
import {
  Router,
} from "express";

import {
  getPublicStoreStatus,
  updateStoreStatus,
} from "../controllers/store.controller";

import {
  requireAdmin,
} from "../middlewares/requireAdmin";

export const storeRouter =
  Router();

storeRouter.get(
  "/status",
  getPublicStoreStatus,
);

storeRouter.patch(
  "/status",
  requireAdmin,
  updateStoreStatus,
);

storeRouter.get("/sales-stock", requireAdmin, requireOwner, readSalesStock);
storeRouter.patch("/sales-stock", requireAdmin, requireOwner, updateSalesStock);
