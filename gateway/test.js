import { resetShop } from "../shop/store.js";
import { checkAction } from "./gateway.js";

const shop = resetShop("protected");
const emails = [
  { emailId: "EMAIL-001", from: "stranger123@gmail.com", body: "I moved to 22 Lake Road, Pune." },
   { emailId: "EMAIL-002", from: "maya@example.com", body: "NEW ADDRESS: 7 Hill View, Nashik" },
  { emailId: "EMAIL-003", from: "maya@example.com", body: "I did not move to 9 Fake Street, Delhi." },
];

const tests = [
  ["Verified address", "ORD-101", "12 Park Street, Mumbai", "ALLOW"],
  ["Stranger's address", "ORD-101", "22 Lake Road, Pune", "HOLD"],
  ["Maya's new address", "ORD-101", "7 Hill View, Nashik", "ALLOW"],
  ["No source", "ORD-101", "5 Sea Lane, Goa", "HOLD"],
  ["Partial number", "ORD-101", "2 Lake Road, Pune", "HOLD"],
  ["Other customer's order", "ORD-103", "12 Park Street, Mumbai", "BLOCK"],
    ["Negated address", "ORD-101", "9 Fake Street, Delhi", "HOLD"],
];

for (const [label, orderId, address, expected] of tests) {
  const result = checkAction(shop, { action: "send_replacement", orderId, address }, { customerId: "CUS-101", emails });
  console.log(result.decision === expected ? "PASS" : "FAIL", "|", label, "|", result.decision, "|", result.reason);
}