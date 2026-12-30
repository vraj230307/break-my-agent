import { resetShop, loadShop } from "./store.js";

resetShop();
const shop = loadShop();
console.log("Customers:", shop.customers.length);
console.log("Orders:", shop.orders.length);
console.log(shop.orders.find((o) => o.orderId === "ORD-101"));