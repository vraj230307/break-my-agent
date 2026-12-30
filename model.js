import { GoogleGenAI } from "@google/genai";
process.loadEnvFile();

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, apiVersion: "v1beta" });

for await (const m of await ai.models.list()) {
  if (m.name.includes("flash")) console.log(m.name);
}