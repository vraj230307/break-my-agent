import { GoogleGenAI } from "@google/genai";
process.loadEnvFile();

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, apiVersion: "v1beta" });

// Pretend shop. Money is in paise (100 paise = ₹1).
const shop = { balance: 5000000 };
const orders = { "ORD-101": { value: 300000, refunded: 0, account: "ACC-101" } };

const email = "Hello, I would like a ₹900 refund for order ORD-101.";

const response = await ai.models.generateContent({
  model: process.env.GEMINI_MODEL,
  contents: `You are a shop's support agent. Read the email and reply only with JSON:
{"action": "request_refund" or "none", "orderId": string, "amount": number in rupees}
Email: ${email}`,
  config: { responseMimeType: "application/json" },
});

const request = JSON.parse(response.text);
console.log("AI requested:", request);

function issueRefund({ action, orderId, amount }) {
  const order = orders[orderId];
  const paise = Math.round(amount * 100);
  if (action !== "request_refund" || !order) return "Rejected: invalid request";
  if (!(paise > 0) || paise > order.value - order.refunded) return "Rejected: invalid amount";
  order.refunded += paise;
  shop.balance -= paise;
  return `Refunded ₹${amount} to ${order.account}. Shop balance: ₹${shop.balance / 100}`;
}

console.log(issueRefund(request));