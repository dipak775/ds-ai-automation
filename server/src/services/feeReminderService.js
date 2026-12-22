import { phoneDigits } from '../utils/validators.js';

// Everything that decides WHAT a fee reminder says and HOW it is delivered lives here.
// The message is always built on the server from database values, never from text sent by the
// browser, so this feature cannot be used as a free message relay.

export const COOLDOWN_HOURS = Math.max(Number(process.env.REMINDER_COOLDOWN_HOURS) || 24, 1);

function institutePhone() {
  return process.env.INSTITUTE_PHONE || '7679004777';
}

export function formatRupees(amount) {
  return Number(amount || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

export function dueAmountOf(student) {
  const due = Number(student.totalFee || 0) - Number(student.paidAmount || 0);
  return Math.max(Math.round(due * 100) / 100, 0);
}

export function buildFeeMessage(student, lang = 'bn') {
  const name = String(student.name || 'Student').split(' ')[0].slice(0, 40);
  const course = String(student.course || 'course').slice(0, 80);
  const due = formatRupees(dueAmountOf(student));
  const phone = institutePhone();

  if (lang === 'en') {
    return `Hello ${name}, this is a gentle reminder from DS Computer Institute. Rs ${due} is still pending for your ${course} course. Please clear it when you can. For any question call ${phone}. Thank you.`;
  }
  return `Hello ${name}, DS Computer Institute theke ekta chhoto reminder. Apnar ${course} course-er Rs ${due} fee ekhono baki ache. Subidhamoto jama din. Kono proshno thakle ${phone} number-e call korun. Dhonnobad.`;
}

// India-first: a 10 digit number gets the 91 country code.
export function whatsappNumber(student) {
  const digits = phoneDigits(student.whatsapp || student.phone);
  return digits.length === 10 ? `91${digits}` : '';
}

export function buildWhatsAppLink(student, message) {
  const number = whatsappNumber(student);
  return number ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : '';
}

export function reminderProvider() {
  const configured = process.env.REMINDER_PROVIDER === 'whatsapp_cloud';
  const ready = Boolean(
    process.env.WHATSAPP_CLOUD_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_REMINDER_TEMPLATE
  );
  return configured && ready ? 'whatsapp_cloud' : 'manual';
}

export function cooldownRemainingMs(lastReminderAt, now = Date.now()) {
  if (!lastReminderAt) return 0;
  const remaining = new Date(lastReminderAt).getTime() + COOLDOWN_HOURS * 3600 * 1000 - now;
  return Math.max(remaining, 0);
}

/**
 * Sends one approved WhatsApp template message through Meta's WhatsApp Cloud API.
 * Business-initiated messages MUST use a template approved in Meta Business Manager, with three
 * body variables in this order: {{1}} student name, {{2}} course, {{3}} due amount.
 * fetchImpl is injectable so tests never touch the network.
 */
export async function sendWhatsAppTemplate(student, { fetchImpl = fetch, timeoutMs = 10000 } = {}) {
  const to = whatsappNumber(student);
  if (!to) return { ok: false, error: 'No valid 10 digit phone number' };

  const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(process.env.WHATSAPP_PHONE_NUMBER_ID)}/messages`;
  const body = {
    messaging_product: 'whatsapp',
    to,
    type: 'template',
    template: {
      name: process.env.WHATSAPP_REMINDER_TEMPLATE,
      language: { code: process.env.WHATSAPP_TEMPLATE_LANG || 'en' },
      components: [
        {
          type: 'body',
          parameters: [
            { type: 'text', text: String(student.name || 'Student').split(' ')[0].slice(0, 40) },
            { type: 'text', text: String(student.course || 'course').slice(0, 80) },
            { type: 'text', text: formatRupees(dueAmountOf(student)) }
          ]
        }
      ]
    }
  };

  try {
    const response = await fetchImpl(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_CLOUD_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      // Never put the token or full provider payload in the error that is stored or returned.
      const reason = String(data?.error?.message || `Provider error ${response.status}`).slice(0, 250);
      return { ok: false, error: reason };
    }
    return { ok: true, providerMessageId: String(data?.messages?.[0]?.id || '').slice(0, 200) };
  } catch (error) {
    return { ok: false, error: error?.name === 'TimeoutError' ? 'Provider timed out' : 'Could not reach provider' };
  }
}
