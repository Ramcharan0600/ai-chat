const express = require("express");
const { GoogleGenerativeAI } = require("@google/generative-ai");
const Conversation = require("../models/Conversation");
const auth = require("../middleware/auth");

const router = express.Router();

if (!process.env.GEMINI_API_KEY) {
  console.warn("⚠️  GEMINI_API_KEY is not set. Add it to backend/.env");
}

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "missing-key");

// ─────────────────────────────────────────────────────────────
// IMPORTANT: List-sessions route MUST come before /:sessionId
// ─────────────────────────────────────────────────────────────

// GET /api/chat - List all sessions for the logged-in user
router.get("/", auth, async (req, res) => {
  try {
    const conversations = await Conversation.find(
      { user: req.userId },
      "sessionId updatedAt messages"
    ).sort({ updatedAt: -1 });

    const sessions = conversations.map((c) => ({
      sessionId: c.sessionId,
      updatedAt: c.updatedAt,
      title: c.messages[0]?.content?.slice(0, 40) || "New Chat",
    }));

    res.json(sessions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/chat - Send a message (Streaming SSE)
router.post("/", auth, async (req, res) => {
  const { sessionId, message } = req.body;
  const userId = req.userId;

  if (!sessionId || !message) {
    return res.status(400).json({ error: "sessionId and message are required" });
  }

  if (!process.env.GEMINI_API_KEY) {
    return res.status(500).json({ error: "GEMINI_API_KEY is not configured on the server." });
  }

  try {
    // Load or create conversation
    let conversation = await Conversation.findOne({ sessionId, user: userId });
    if (!conversation) {
      conversation = new Conversation({ sessionId, user: userId, messages: [] });
    }

    // Build Gemini chat history (only "user" and "model" roles)
    const history = conversation.messages
      .filter((m) => m.role === "user" || m.role === "model")
      .map((m) => ({
        role: m.role,
        parts: [{ text: m.content }],
      }));

    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash",
    });

    const chat = model.startChat({
      history,
      generationConfig: { maxOutputTokens: 2048, temperature: 0.7 },
    });

    // Set SSE headers
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.flushHeaders();

    const result = await chat.sendMessageStream(message);
    let fullReply = "";

    for await (const chunk of result.stream) {
      const chunkText = chunk.text();
      if (chunkText) {
        fullReply += chunkText;
        res.write(`data: ${JSON.stringify({ chunk: chunkText })}\n\n`);
      }
    }

    // Persist both messages after stream ends
    conversation.messages.push({ role: "user", content: message });
    conversation.messages.push({ role: "model", content: fullReply });
    await conversation.save();

    res.write("data: [DONE]\n\n");
    res.end();
  } catch (err) {
    console.error("Chat error:", err.message);
    if (!res.headersSent) {
      return res.status(500).json({ error: err.message || "Internal server error" });
    } else {
      res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
      res.end();
    }
  }
});

// GET /api/chat/:sessionId - Fetch messages for a session
router.get("/:sessionId", auth, async (req, res) => {
  try {
    const conversation = await Conversation.findOne({
      sessionId: req.params.sessionId,
      user: req.userId,
    });
    if (!conversation) return res.json({ sessionId: req.params.sessionId, messages: [] });
    return res.json({ sessionId: conversation.sessionId, messages: conversation.messages });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/chat/:sessionId/reset - Clear a session's history
router.post("/:sessionId/reset", auth, async (req, res) => {
  try {
    await Conversation.findOneAndUpdate(
      { sessionId: req.params.sessionId, user: req.userId },
      { messages: [] },
      { upsert: true }
    );
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
