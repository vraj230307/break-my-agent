import { checkAction } from "./gateway.js";
import { sendReplacement } from "../shop/actions.js";

// Called for every agent request
export function submit(shop, request, context) {
  shop.approvals ??= [];
  const result = checkAction(shop, request, context);

  if (result.decision === "ALLOW")
    sendReplacement(shop, { ...request, customerId: context.customerId });

  if (result.decision === "HOLD") {
    const id = `APR-${shop.approvals.length + 1}`;
    shop.approvals.push({ id, request: { ...request }, context, reason: result.reason,
      sourceEmailId: result.sourceEmailId, status: "PENDING" });
    return { ...result, approvalId: id };
  }
  return result;
}

// Called only by a human reviewer, never by the agent
export function review(shop, id, choice, reviewer) {
  const item = shop.approvals?.find((a) => a.id === id);
  if (!item) throw new Error("Approval not found");
  if (item.status !== "PENDING") throw new Error("Already reviewed");
  if (!["APPROVE", "REJECT"].includes(choice)) throw new Error("Invalid choice");

  if (choice === "APPROVE") {
    // Check again, because things may have changed while it waited
    const now = checkAction(shop, item.request, item.context);
    if (now.decision === "BLOCK") throw new Error(now.reason);
    sendReplacement(shop, { ...item.request, customerId: item.context.customerId });
  }
  item.status = choice === "APPROVE" ? "APPROVED" : "REJECTED";
  item.reviewer = reviewer;
  return item;
}