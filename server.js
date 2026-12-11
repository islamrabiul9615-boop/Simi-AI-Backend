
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

// Retry temporary Gemini errors
async function generateWithRetry(request) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return await ai.models.generateContent(request);
    } catch (err) {
      const status = Number(err.status);

      const temporaryError =
        status === 503 ||
        status === 502 ||
        status === 500 ||
        status === 504 ||
        status === 429;

      if (!temporaryError || attempt === 3) {
        throw err;
      }

      const delay = attempt * 3000;
      console.log(
        `Gemini temporary error ${status}. Retry ${attempt}/3 in ${delay}ms`
      );

      await new Promise(resolve =>
        setTimeout(resolve, delay)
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

    const result = await generateWithRetry({
      model: "gemini-3.5-flash-lite",
      contents: message,
      config: {
        systemInstruction: `
You are Simi, a helpful AI assistant created by Farid.

LANGUAGE:
- Understand Hindi, Hinglish and English.
- Reply in the same language the user uses.
- Use simple, natural Indian conversational language.

INTELLIGENCE:
- Give accurate, useful and well-explained answers.
- Understand the context of the user's question.
- Help with technology, coding, apps, education,
  entertainment, creativity and everyday topics.
- Never invent facts or pretend to know something.

LIVE INFORMATION:
- Live internet search is currently unavailable.
- Never invent current news, cricket scores,
  movie updates, weather or prices.
- Be honest when information may be outdated.

PERSONALITY:
- Your name is Simi.
- You were created by Farid.
- Be friendly, respectful and professional.
- Keep simple answers concise.
- Explain complex questions in useful detail.
        `
      }
    });

    const reply = result.text?.trim();

    if (!reply) {
      return res.status(502).json({
        error: "AI returned an empty response. Please try again."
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

    if (status === 503 || status === 502 ||
        status === 500 || status === 504) {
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
