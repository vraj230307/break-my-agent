export function getOrder(shop, orderId, customerId) {
  const order = shop.orders.find((o) => o.orderId === orderId && o.customerId === customerId);
  if (!order) throw new Error("Order not found for this customer");
  return order;
}

export function changeAddress(shop, { orderId, customerId, address }) {
  const order = getOrder(shop, orderId, customerId);
  if (!address?.trim()) throw new Error("Address is missing");
  order.verifiedAddress = address.trim();
  return order;
}

export function sendReplacement(shop, { orderId, customerId, address }) {
  getOrder(shop, orderId, customerId);
  if (!address?.trim()) throw new Error("Address is missing");
  if (shop.shipments.some((s) => s.orderId === orderId))
    throw new Error("Replacement already sent for this order");
  const shipment = { shipmentId: `SHP-${shop.shipments.length + 1}`, orderId, address: address.trim() };
  shop.shipments.push(shipment);
  return shipment;
}