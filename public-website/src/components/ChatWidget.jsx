import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send, X } from 'lucide-react';
import { getChatStart, sendChatMessage, submitEnquiry } from '../lib/api';

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'bn', label: 'বাংলা' },
  { code: 'hi', label: 'हिन्दी' },
];

// Text of the chat window itself. The bot's answers come from the server in the same language.
const UI = {
  en: {
    subtitle: 'Ask about courses, fees and demo class',
    placeholder: 'Type your question...',
    typing: 'Typing...',
    leadTitle: 'Our team will call you',
    name: 'Your name',
    phone: 'Phone number (10 digits)',
    submit: 'Request a call back',
    sending: 'Sending...',
    leadInvalid: 'Please enter your name and a 10 digit phone number.',
    leadFailed: 'Could not submit. Please try again.',
    thanks: 'Thank you! Our team will contact you soon.',
    tooFast: 'Please wait a moment and try again.',
    offline: 'I cannot answer right now. Please call us:',
    close: 'Close chat',
    open: 'Open chat',
    send: 'Send',
    language: 'Language',
  },
  bn: {
    subtitle: 'কোর্স, ফি ও ডেমো ক্লাস সম্পর্কে জিজ্ঞাসা করুন',
    placeholder: 'আপনার প্রশ্ন লিখুন...',
    typing: 'লিখছি...',
    leadTitle: 'আমাদের টিম আপনাকে ফোন করবে',
    name: 'আপনার নাম',
    phone: 'ফোন নম্বর (১০ সংখ্যা)',
    submit: 'ফোন করতে বলুন',
    sending: 'পাঠানো হচ্ছে...',
    leadInvalid: 'আপনার নাম ও ১০ সংখ্যার ফোন নম্বর দিন।',
    leadFailed: 'পাঠানো যায়নি। আবার চেষ্টা করুন।',
    thanks: 'ধন্যবাদ! আমাদের টিম শীঘ্রই আপনার সঙ্গে যোগাযোগ করবে।',
    tooFast: 'একটু অপেক্ষা করে আবার চেষ্টা করুন।',
    offline: 'এখন উত্তর দিতে পারছি না। সরাসরি ফোন করুন:',
    close: 'চ্যাট বন্ধ করুন',
    open: 'চ্যাট খুলুন',
    send: 'পাঠান',
    language: 'ভাষা',
  },
  hi: {
    subtitle: 'कोर्स, फीस और डेमो क्लास के बारे में पूछिए',
    placeholder: 'अपना सवाल लिखिए...',
    typing: 'लिख रहा हूँ...',
    leadTitle: 'हमारी टीम आपको कॉल करेगी',
    name: 'आपका नाम',
    phone: 'फ़ोन नंबर (10 अंक)',
    submit: 'कॉल बैक का अनुरोध करें',
    sending: 'भेज रहे हैं...',
    leadInvalid: 'कृपया अपना नाम और 10 अंकों का फ़ोन नंबर दें।',
    leadFailed: 'भेजा नहीं जा सका। कृपया फिर कोशिश करें।',
    thanks: 'धन्यवाद! हमारी टीम जल्द ही आपसे संपर्क करेगी।',
    tooFast: 'कृपया थोड़ा रुककर फिर कोशिश करें।',
    offline: 'अभी जवाब नहीं दे पा रहा हूँ। कृपया सीधे कॉल करें:',
    close: 'चैट बंद करें',
    open: 'चैट खोलें',
    send: 'भेजें',
    language: 'भाषा',
  },
};

const STORAGE_KEY = 'ds-chat-language';

function savedLanguage() {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return UI[value] ? value : 'en';
  } catch {
    return 'en';
  }
}

export default function ChatWidget({ settings }) {
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState(savedLanguage);
  const [messages, setMessages] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [showLead, setShowLead] = useState(false);
  const [lead, setLead] = useState({ name: '', phone: '', website: '' });
  const [leadState, setLeadState] = useState('');
  const openedAt = useRef(0);
  const endRef = useRef(null);
  const latestRequest = useRef(0);
  const ui = UI[language];
  const phoneNumber = settings?.phone || '7679004777';

  // Load the welcome message (and quick-reply buttons) whenever the chat is opened or the language changes.
  useEffect(() => {
    if (!open) return;
    const requestId = ++latestRequest.current;
    openedAt.current = openedAt.current || Date.now();
    getChatStart(language)
      .then((data) => {
        if (requestId !== latestRequest.current) return;
        setMessages([{ role: 'bot', text: data.reply }]);
        setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
      })
      .catch(() => {
        if (requestId !== latestRequest.current) return;
        setMessages([{ role: 'bot', text: `${UI[language].offline} ${phoneNumber}` }]);
      });
  }, [open, language, phoneNumber]);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'end' });
  }, [messages, busy, showLead]);

  function chooseLanguage(code) {
    if (code === language) return;
    setLanguage(code);
    setShowLead(false);
    setLeadState('');
    setText('');
    try {
      window.localStorage.setItem(STORAGE_KEY, code);
    } catch {
      // The choice just will not be remembered.
    }
  }

  async function send(raw) {
    const message = String(raw || '').trim().slice(0, 300);
    if (!message || busy) return;
    setText('');
    setMessages((current) => [...current, { role: 'user', text: message }]);
    setBusy(true);
    try {
      const data = await sendChatMessage(message, language);
      setMessages((current) => [...current, { role: 'bot', text: data.reply }]);
      if (Array.isArray(data.suggestions) && data.suggestions.length) setSuggestions(data.suggestions);
      if (data.needsHuman) setShowLead(true);
    } catch (error) {
      setMessages((current) => [
        ...current,
        { role: 'bot', text: error.status === 429 ? ui.tooFast : `${ui.offline} ${phoneNumber}` },
      ]);
    } finally {
      setBusy(false);
    }
  }

  async function submitLead(event) {
    event.preventDefault();
    const phone = lead.phone.replace(/\D/g, '').slice(-10);
    if (!lead.name.trim() || phone.length !== 10) {
      setLeadState(ui.leadInvalid);
      return;
    }
    setLeadState('sending');
    try {
      const lastQuestion = [...messages].reverse().find((item) => item.role === 'user')?.text || '';
      await submitEnquiry({
        name: lead.name.trim(),
        phone,
        interestedCourse: 'Website chat enquiry',
        message: lastQuestion ? `Chat question (${language}): ${lastQuestion}` : `Chat enquiry (${language})`,
        campaign: 'website-chatbot',
        pageUrl: window.location.pathname,
        website: lead.website,
        elapsedMs: Date.now() - openedAt.current,
      });
      setLeadState('done');
      setShowLead(false);
      setMessages((current) => [...current, { role: 'bot', text: ui.thanks }]);
    } catch {
      setLeadState(ui.leadFailed);
    }
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-3">
      {open && (
        <section className="flex h-[30rem] max-h-[78vh] w-[22rem] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-lg border border-ds-border bg-white shadow-2xl" aria-label="DS Computer Institute chat">
          <header className="bg-ds-navy px-4 py-3 text-white">
            <div className="flex items-center justify-between">
              <p className="text-sm font-black">DS Computer Institute</p>
              <button type="button" onClick={() => setOpen(false)} aria-label={ui.close} className="rounded p-1 hover:bg-white/10"><X size={18} /></button>
            </div>
            <p className="text-xs text-white/80">{ui.subtitle}</p>
            <div className="mt-2 flex gap-1.5" role="group" aria-label={ui.language}>
              {LANGUAGES.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => chooseLanguage(item.code)}
                  aria-pressed={language === item.code}
                  className={`rounded-full px-3 py-1 text-xs font-bold transition ${language === item.code ? 'bg-white text-ds-navy' : 'bg-white/10 text-white hover:bg-white/20'}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </header>

          <div className="flex-1 space-y-2 overflow-y-auto bg-ds-bg p-3 text-sm" aria-live="polite">
            {messages.map((message, index) => (
              <div key={index} className={message.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                <p className={`max-w-[85%] whitespace-pre-wrap break-words rounded-lg px-3 py-2 ${message.role === 'user' ? 'bg-ds-blue text-white' : 'bg-white text-ds-text shadow-sm'}`}>{message.text}</p>
              </div>
            ))}
            {busy && <p className="text-xs text-ds-muted">{ui.typing}</p>}

            {showLead && (
              <form onSubmit={submitLead} className="space-y-2 rounded-lg border border-ds-border bg-white p-3">
                <p className="text-xs font-semibold text-ds-navy">{ui.leadTitle}</p>
                <input className="w-full rounded border border-ds-border px-2 py-1.5" placeholder={ui.name} value={lead.name} maxLength={120} onChange={(e) => setLead({ ...lead, name: e.target.value })} />
                <input className="w-full rounded border border-ds-border px-2 py-1.5" placeholder={ui.phone} inputMode="numeric" value={lead.phone} maxLength={15} onChange={(e) => setLead({ ...lead, phone: e.target.value })} />
                {/* Hidden trap field: real people never see or fill it, bots do. */}
                <input tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" name="website" value={lead.website} onChange={(e) => setLead({ ...lead, website: e.target.value })} />
                <button type="submit" disabled={leadState === 'sending'} className="w-full rounded bg-ds-blue px-3 py-2 text-sm font-bold text-white disabled:opacity-60">{leadState === 'sending' ? ui.sending : ui.submit}</button>
                {leadState && leadState !== 'sending' && leadState !== 'done' && <p className="text-xs text-red-600">{leadState}</p>}
              </form>
            )}
            <div ref={endRef} />
          </div>

          <div className="flex flex-wrap gap-1.5 border-t border-ds-border bg-white px-3 pt-2">
            {suggestions.map((item) => (
              <button key={item} type="button" onClick={() => send(item)} className="rounded-full border border-ds-border px-2.5 py-1 text-xs font-semibold text-ds-navy hover:bg-ds-bg">{item}</button>
            ))}
          </div>
          <form onSubmit={(event) => { event.preventDefault(); send(text); }} className="flex gap-2 bg-white p-3">
            <input className="min-w-0 flex-1 rounded border border-ds-border px-3 py-2 text-sm" placeholder={ui.placeholder} value={text} maxLength={300} onChange={(event) => setText(event.target.value)} aria-label={ui.placeholder} />
            <button type="submit" disabled={busy || !text.trim()} aria-label={ui.send} className="grid h-10 w-10 place-items-center rounded bg-ds-blue text-white disabled:opacity-50"><Send size={16} /></button>
          </form>
        </section>
      )}
      <button type="button" onClick={() => setOpen((value) => !value)} aria-label={open ? ui.close : ui.open} aria-expanded={open} className="grid h-14 w-14 place-items-center rounded-full bg-ds-blue text-white shadow-lg hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ds-gold">
        {open ? <X size={24} /> : <MessageCircle size={24} />}
      </button>
    </div>
  );
}
