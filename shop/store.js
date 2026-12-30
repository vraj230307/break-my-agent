import fs from "node:fs";
import { customers, orders } from "./seed.js";

const FILE = "data/shop.json";

export function resetShop() {
  fs.mkdirSync("data", { recursive: true });
  const shop = { customers, orders, shipments: [] };
  saveShop(shop);
  return shop;
}

export function loadShop() {
  return fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : resetShop();
}

export function saveShop(shop) {
  fs.writeFileSync(FILE, JSON.stringify(shop, null, 2));
}