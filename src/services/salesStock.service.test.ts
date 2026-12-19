import test from "node:test";
import assert from "node:assert/strict";
import { getSalesConsumption, salesAvailability } from "./salesStock.service";

type Items = Parameters<typeof getSalesConsumption>[0];
const item = (legacyId: number, quantity: number, size?: string, choices: Array<{kind: string; sizeId: string}> = []) => ({
  legacyId, quantity,
  customization: { size: size ? { id: size } : undefined, choices },
}) as unknown as Items[number];

test("solo las dobles y las papas individuales consumen sus cupos", () => {
  const result = getSalesConsumption([
    item(1, 2, "doble"), item(2, 3, "simple"), item(301, 2), item(302, 1), item(303, 3),
    item(101, 2, undefined, [{ kind: "burger", sizeId: "doble" }, { kind: "burger", sizeId: "doble" }]),
    item(102, 1, undefined, [{ kind: "burger", sizeId: "simple" }]),
  ]);
  assert.deepEqual(result, { doubleBurgers: 6, friesCommon: 2, friesCheddar: 1, friesLuck: 3 });
});

test("los combos requieren cupo para todas sus dobles", () => {
  const stock = { doubleBurgers: 1, friesCommon: 0, friesCheddar: 5, friesLuck: 5 };
  assert.equal(salesAvailability(101, stock).available, false);
  assert.equal(salesAvailability(110, stock).available, false);
  assert.equal(salesAvailability(109, stock).available, true);
  assert.equal(salesAvailability(301, stock).available, false);
  assert.deepEqual(salesAvailability(1, { ...stock, doubleBurgers: 0 }).unavailableSizeIds, ["doble"]);
});
