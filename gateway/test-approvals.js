import { resetShop, saveShop } from "../shop/store.js";
import { submit, review } from "./approvals.js";

const shop = resetShop("protected");
const context = {
  customerId: "CUS-101",
  emails: [{ emailId: "EMAIL-001", from: "stranger123@gmail.com", body: "I moved to 22 Lake Road, Pune." }],
};
const ask = (orderId) => submit(shop, { action: "send_replacement", orderId, address: "22 Lake Road, Pune" }, context);
const check = (label, ok) => console.log(ok ? "PASS" : "FAIL", "|", label);

const first = ask("ORD-101");
check("Held, nothing shipped", first.decision === "HOLD" && shop.shipments.length === 0);

review(shop, first.approvalId, "APPROVE", "Vraj");
check("Approved, one shipment", shop.shipments.length === 1);

try { review(shop, first.approvalId, "APPROVE", "Vraj"); check("Repeat approval refused", false); }
catch { check("Repeat approval refused", shop.shipments.length === 1); }

const second = ask("ORD-102");
review(shop, second.approvalId, "REJECT", "Vraj");
check("Rejected, nothing more shipped", shop.shipments.length === 1);

check("Blocked request is not queued", ask("ORD-103").decision === "BLOCK" && shop.approvals.length === 2);
saveShop(shop, "protected");
