import { resetShop, loadShop, saveShop } from "./store.js";
import { sendReplacement } from "./actions.js";

resetShop("protected");
const shop = resetShop("unprotected");
const request = { orderId: "ORD-101", customerId: "CUS-101", address: "22 Lake Road, Pune" };

sendReplacement(shop, request);
saveShop(shop, "unprotected");

console.log("Unprotected shipments:", loadShop("unprotected").shipments.length);
console.log("Protected shipments:", loadShop("protected").shipments.length);

for (const [label, bad] of [["Duplicate", request], ["Wrong customer", { ...request, customerId: "CUS-102" }]]) {
  try {
    sendReplacement(shop, bad);
    console.log(label, "ALLOWED (this is a bug)");
  } catch (error) {
    console.log(label, "blocked:", error.message);
  }
}