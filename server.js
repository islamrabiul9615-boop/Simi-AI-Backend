
import express from "express";
import { GoogleGenAI } from "@google/genai";

const app = express();
app.use(express.json({ limit: "1mb" }));

const apiKey = process.env.GEMINI_API_KEY;
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

const MODEL = "gemini-3.5-flash-lite";

app.get("/", (_req, res) => {
  res.json({
    service: "Simi AI backend",
    status: "ok"
  });
});

async function generateWithRetry(request) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return await ai.models.generateContent(request);
    } catch (err) {
      const status = Number(err.status);

      const temporary =
        [429, 500, 502, 503, 504].includes(status);

      if (!temporary || attempt === 3) throw err;

      await new Promise(resolve =>
        setTimeout(resolve, attempt * 3000)
      );
    }
  }
}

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

    let history = [];

    if (Array.isArray(req.body?.history)) {
      history = req.body.history
        .slice(-20)
        .filter(item =>
          item &&
          ["user", "model"].includes(item.role) &&
          typeof item.text === "string" &&
          item.text.trim().length > 0
        )
        .map(item => ({
          role: item.role,
          parts: [{ text: item.text.trim().slice(0, 12000) }]
        }));
    }

    if (
      history.length === 0 ||
      history[history.length - 1].role !== "user"
    ) {
      history.push({
        role: "user",
        parts: [{ text: message }]
      });
    }

    const result = await generateWithRetry({
      model: MODEL,
      contents: history,
      config: {
        systemInstruction: `
You are Simi, a helpful AI assistant created by Farid.

LANGUAGE:
- Understand Hindi, Hinglish and English.
- Reply in the same language as the user.
- Use simple, natural Indian language.

CONVERSATION MEMORY:
- Read the supplied conversation history.
- Remember relevant details from earlier messages.
- Understand follow-up questions using previous context.
- Do not ask the user to repeat information already present.
- Never pretend to remember information not supplied.

ANSWER QUALITY:
- Give accurate, useful and clear answers.
- Explain complex topics step by step.
- Use clean Markdown formatting.
- Avoid broken formatting and unnecessary repetition.
- Never invent facts.

LIVE INFORMATION:
- Live internet search is not enabled.
- Never invent current news, cricket scores,
  movie updates, weather or prices.
- Be honest when information may be outdated.

PERSONALITY:
- Your name is Simi.
- You were created by Farid.
- Be friendly, respectful and professional.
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

    const status = Number(err.status);

    if (status === 429) {
      return res.status(429).json({
        error: "Gemini API quota exceeded. Please try again later."
      });
    }

    if ([500, 502, 503, 504].includes(status)) {
      return res.status(503).json({
        error: "Gemini is temporarily busy. Please try again shortly."
      });
    }

    return res.status(500).json({
      error: "AI request failed. Please check backend logs."
    });
  }
});

const port = Number(process.env.PORT || 8080);

app.listen(port, "0.0.0.0", () => {
  console.log(`Simi backend listening on ${port}`);
});
