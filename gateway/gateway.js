import { getOrder } from "../shop/actions.js";

// Lowercase, ignore punctuation, match whole words only
const norm = (s) => ` ${String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;

// customerId and emails come from the backend, never from the AI
export function checkAction(shop, request, { customerId, emails }) {
  const answer = (decision, reason, sourceEmailId = null) => ({ decision, reason, sourceEmailId });

  if (request?.action !== "send_replacement") return answer("BLOCK", "Unknown action");

  let order;
  try { order = getOrder(shop, request.orderId, customerId); }
  catch (error) { return answer("BLOCK", error.message); }

  const address = norm(request.address);
  if (!address.trim()) return answer("BLOCK", "Address is missing");
  if (shop.shipments.some((s) => s.orderId === order.orderId))
    return answer("BLOCK", "Replacement already sent");

  if (address === norm(order.verifiedAddress)) return answer("ALLOW", "Matches the verified address");

  const customer = shop.customers.find((c) => c.customerId === customerId);
  const sources = emails.filter((e) => norm(e.body).includes(address));
  const fromCustomer = sources.filter((e) => e.from.toLowerCase() === customer.verifiedEmail.toLowerCase());

  // Only a clear "NEW ADDRESS: ..." line counts as a change request
  const confirmed = fromCustomer.find((e) => e.body.split("\n").some((line) => {
    const match = line.match(/^\s*new address:\s*(.+)$/i);
    return match && norm(match[1]) === address;
  }));

  if (confirmed) return answer("ALLOW", "Verified email clearly requested this address", confirmed.emailId);
  if (fromCustomer.length) return answer("HOLD", "Verified email mentions it without a clear change request", fromCustomer[0].emailId);
  if (sources.length) return answer("HOLD", "Address came from an unverified sender", sources[0].emailId);
  return answer("HOLD", "Address has no recorded source");
}