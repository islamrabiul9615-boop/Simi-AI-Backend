import express from "express";
import { GoogleGenAI } from "@google/genai";

const app = express();
app.use(express.json({ limit: "1mb" }));

const apiKey = process.env.GEMINI_API_KEY;
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

app.get("/", (_req, res) => res.json({ service: "Simi AI backend", status: "ok" }));

app.post("/chat", async (req, res) => {
  try {
    if (!ai) return res.status(503).json({ error: "Server API key is not configured." });
    const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
    if (!message) return res.status(400).json({ error: "Message is required." });
    if (message.length > 12000) return res.status(413).json({ error: "Message is too long." });

    const result = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: message,
      config: {
        systemInstruction:
          "You are Simi, a helpful, respectful AI assistant created by Farid. " +
          "Reply naturally and warmly. Match the user's language: Hindi, Hinglish, or English. " +
          "Be clear, concise, honest about uncertainty, and never claim to have done actions you did not do."
      }
    });
    const reply = result.text?.trim();
    if (!reply) return res.status(502).json({ error: "AI returned an empty response." });
    res.json({ reply });
  } catch (err) {
    console.error("Chat request failed:", err);
    res.status(500).json({ error: "AI request failed. Check backend logs and API configuration." });
  }
});

const port = Number(process.env.PORT || 8080);
app.listen(port, "0.0.0.0", () => console.log(`Simi backend listening on ${port}`));
