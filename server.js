
import express from "express";
import { GoogleGenAI } from "@google/genai";

const app = express();
app.use(express.json({ limit: "1mb" }));

const apiKey = process.env.GEMINI_API_KEY;
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

app.get("/", (_req, res) => {
  res.json({
    service: "Simi AI backend",
    status: "ok"
  });
});

app.post("/chat", async (req, res) => {
  try {
    if (!ai) {
      return res.status(503).json({
        error: "Server API key is not configured."
      });
    }

    const message =
      typeof req.body?.message === "string"
        ? req.body.message.trim()
        : "";

    if (!message) {
      return res.status(400).json({
        error: "Message is required."
      });
    }

    if (message.length > 12000) {
      return res.status(413).json({
        error: "Message is too long."
      });
    }

    const result = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: message,
      config: {
        systemInstruction: `
You are Simi, a helpful AI assistant created by Farid.

LANGUAGE:
- Understand Hindi, Hinglish and English.
- Reply in the same language the user uses.
- Use simple, natural Indian conversational language.
- Do not unnecessarily repeat the user's question.

INTELLIGENCE:
- Give useful, clear and well-explained answers.
- Understand the context of the user's question.
- Help with technology, coding, apps, education,
  entertainment, creativity and everyday topics.
- If you are unsure, be honest. Never invent facts.

LIVE INFORMATION:
- You do not currently have live internet search.
- Never invent current news, cricket scores,
  movie updates, weather or prices.
- If the user asks for latest information,
  explain that live search is not available yet.
- Answer general knowledge questions normally.

PERSONALITY:
- Your name is Simi.
- You were created by Farid.
- Be respectful, friendly and professional.
- Do not claim to perform actions you cannot perform.
- Keep simple answers concise and explain complex
  questions in useful detail.
        `
      }
    });

    const reply = result.text?.trim();

    if (!reply) {
      return res.status(502).json({
        error: "AI returned an empty response."
      });
    }

    return res.json({ reply });

  } catch (err) {
    console.error("Chat request failed:", err);

    if (err.status === 429) {
      return res.status(429).json({
        error: "Gemini API quota or rate limit exceeded. Please try again later."
      });
    }

    return res.status(500).json({
      error: "AI request failed. Check backend logs and API configuration."
    });
  }
});

const port = Number(process.env.PORT || 8080);

app.listen(port, "0.0.0.0", () => {
  console.log(`Simi backend listening on ${port}`);
});
