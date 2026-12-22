import { buildChatReply, chatStartFor, normalizeLanguage } from '../services/enquiryBotService.js';
import { cleanText } from '../utils/validators.js';

const MAX_MESSAGE = 300;

export async function chat(req, res) {
  const raw = typeof req.body?.message === 'string' ? req.body.message : '';
  if (raw.length > MAX_MESSAGE * 3) {
    return res.status(400).json({ success: false, message: `Message must be ${MAX_MESSAGE} characters or less` });
  }
  const message = cleanText(raw, MAX_MESSAGE);
  if (!message) return res.status(400).json({ success: false, message: 'Please type a message' });

  const language = normalizeLanguage(req.body?.language);
  const { reply, needsHuman, suggestions } = await buildChatReply(message, language);
  res.json({ success: true, data: { reply, needsHuman, suggestions, language } });
}

export function chatStart(req, res) {
  res.json({ success: true, data: chatStartFor(typeof req.query.lang === 'string' ? req.query.lang : '') });
}
