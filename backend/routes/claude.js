import express from 'express';
import Anthropic from '@anthropic-ai/sdk';

const router = express.Router();

// Lazy singleton: created on first request, after dotenv.config() has run
let _client;
const getClient = () => _client ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

router.post('/chat', async (req, res) => {
  const { message } = req.body;
  if (!message) return res.status(400).json({ error: 'message is required' });

  try {
    const response = await getClient().messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 1024,
      messages: [{ role: 'user', content: message }],
    });
    res.json({ reply: response.content[0].text });
  } catch (err) {
    console.error('[/chat] Anthropic error:', err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/intent', async (req, res) => {
  const { system, messages } = req.body;
  if (!messages?.length) return res.status(400).json({ error: 'messages is required' });

  try {
    const response = await getClient().messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 1000,
      system,
      messages,
    });
    res.json(response);
  } catch (err) {
    console.error('[/intent] Anthropic error:', err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
