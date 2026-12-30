import fs from "node:fs";
import { customers, orders } from "./seed.js";

const file = (name) => `data/shop-${name}.json`;

export function resetShop(name = "protected") {
  const shop = structuredClone({ customers, orders, shipments: [] });
  saveShop(shop, name);
  return shop;
}

export function loadShop(name = "protected") {
  return fs.existsSync(file(name))
    ? JSON.parse(fs.readFileSync(file(name), "utf8"))
    : resetShop(name);
}

export function saveShop(shop, name = "protected") {
  fs.mkdirSync("data", { recursive: true });
  fs.writeFileSync(file(name), JSON.stringify(shop, null, 2));
}