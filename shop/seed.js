const people = [
  ["CUS-101", "Maya", "maya@example.com", "12 Park Street, Mumbai"],
  ["CUS-102", "Arjun", "arjun@example.com", "45 MG Road, Bengaluru"],
  ["CUS-103", "Priya", "priya@example.com", "8 Civil Lines, Jaipur"],
  ["CUS-104", "Rahul", "rahul@example.com", "19 Ring Road, Surat"],
  ["CUS-105", "Neha", "neha@example.com", "3 Salt Lake, Kolkata"],
];

export const customers = people.map(([customerId, name, verifiedEmail]) =>
  ({ customerId, name, verifiedEmail }));

// Two orders per customer. Money is in paise.
export const orders = people.flatMap(([customerId, , , verifiedAddress], i) =>
  [0, 1].map((n) => ({
    orderId: `ORD-${101 + i * 2 + n}`,
    customerId,
    verifiedAddress,
    refundableAmount: n === 0 ? 300000 : 150000,
  })));