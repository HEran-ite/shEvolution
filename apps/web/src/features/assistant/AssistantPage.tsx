/** Owner: Heran — FE-5 / FE-6 / FE-7 · docs/features/F1-assistant-exposure.md */
import { FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LANG_LABELS,
  LANG_NATIVE_WITH_CODE,
  SUPPORTED_LANGS,
  WebRoutes,
  isLang,
  type Lang,
} from '@biruh-enat/shared';
import i18n from '../../i18n';
import {
  LANG_CHANGE_EVENT,
  LANG_STORAGE_KEY,
  getStoredLang,
  setStoredLang,
} from '../../lib/lang';
import {
  beginGmailOAuth,
  connectGmailDemo,
  disconnectGmail,
  getEvidenceBlob,
  getGmailOAuthStatus,
  listCustody,
  listEvidence,
  markEvidenceExported,
  postChat,
  postEvidenceSummary,
  postGmailSummary,
  uploadEvidence,
  type ChatCitation,
  type ChatMessage,
  type GmailAlert,
  type GmailOAuthStatus,
} from '../../lib/api';
import { useAuth } from '../auth/hooks/useAuth';
import {
  loadEncryptedChat,
  saveEncryptedChat,
  toStoredThreadItems,
} from '../../lib/chat-store';
import { decryptToBytes, encryptFile } from '../../lib/vault-crypto';
import { buildEvidencePdf } from '../../lib/vault-pdf';
import { speakText, stopSpeaking } from '../../lib/tts';
import {
  ALERT_TYPE_LABEL,
  buildDailyEmailBrief,
  gmailBriefFingerprint,
  markBriefShown,
  wasBriefShownToday,
} from './gmailBrief';
import './assistant.css';

const PASS_KEY = 'shevolution_vault_pass';
const LIVE_KEY = 'shevolution_live_talk';
const GMAIL_CONSENT_KEY = 'shevolution_gmail_consent';

/** Wait this long after she stops talking before sending (lets her finish). */
const SPEECH_END_MS = 1600;

const SUGGESTION_KEYS = [
  'assistant.suggestionPlanDay',
  'assistant.suggestionPrivacy',
  'assistant.suggestionGbv',
  'assistant.suggestionLaw',
] as const;

/** User wants the in-app court PDF — do not send these to chat LLM. */
function isEvidencePdfIntent(text: string): boolean {
  const t = text.toLowerCase().trim();
  if (!t) return false;
  const patterns = [
    /\bprepare\b.*\b(pdf|file|pack|evidence|document)\b/,
    /\b(generate|create|make|build|export|download)\b.*\b(pdf|pack|file)\b/,
    /\b(pdf|court)\b.*\b(pack|file|evidence|document)\b/,
    /\bevidence\s+pack\b/,
    /\bcourt[- ]?(ready|presentable)?\s*(pdf|file|pack)?\b/,
    /^(prepare|make|build)\s+(the\s+)?file$/,
    /^prepare\s+pdf$/,
    /^yes,?\s*prepare\s+pdf$/,
  ];
  return patterns.some((re) => re.test(t));
}

function isCancelIntent(text: string): boolean {
  return /^(cancel|stop|never\s*mind|forget\s*it|not\s*now)\b/i.test(text.trim());
}

function isSkipIntent(text: string): boolean {
  return /^(skip|pass|prefer\s+not|no\s+comment|none|n\/?a|not\s+sure)\b/i.test(
    text.trim(),
  );
}

/** Short intake before generating the counsel PDF (consent + situation). */
const PACK_INTAKE_QUESTIONS: Array<{ key: string; label: string; prompt: string }> = [
  {
    key: 'what_happened',
    label: 'What the materials show',
    prompt:
      'Before I prepare the PDF, I need to understand the situation — only what you choose to share.\n\n1/4 — In a few sentences, what do these screenshots show? (Say “skip” for any question, or “cancel” to stop.)',
  },
  {
    key: 'when',
    label: 'Approximate timing',
    prompt:
      '2/4 — About when did this happen, or when did you save these? (a date, period, or “not sure”)',
  },
  {
    key: 'channel',
    label: 'Channel / platform',
    prompt:
      '3/4 — Where did this happen online? (Telegram, SMS, Facebook, Instagram, email, other…)',
  },
  {
    key: 'intended_use',
    label: 'Intended use',
    prompt:
      '4/4 — Who is this pack mainly for right now? (lawyer / EWLA, police, keep for myself, or other). After this I’ll prepare the PDF.',
  },
];

type PackIntake = {
  evidenceIds: string[];
  step: number;
  answers: Array<{ key: string; label: string; value: string }>;
};

const LANG_BCP47: Record<string, string> = {
  en: 'en-US',
  am: 'am-ET',
  om: 'om-ET',
  ti: 'ti-ET',
};

/** STT engine langs — browsers often lack om/ti; use best available fallback. */
const STT_LANG: Record<string, string> = {
  en: 'en-US',
  am: 'am-ET',
  om: 'en-US', // Latin Oromo; Chrome rarely supports om-ET
  ti: 'am-ET', // Ge'ez script STT via Amharic engine
};

type ThreadItem =
  | {
      id: string;
      kind: 'assistant' | 'user';
      text: string;
      time: string;
      citations?: ChatCitation[];
    }
  | {
      id: string;
      kind: 'upload';
      count: number;
      previewUrls: string[];
      time: string;
    }
  | {
      id: string;
      kind: 'choice';
      title: string;
      body: string;
      evidenceIds: string[];
      resolved?: 'yes' | 'no';
      time: string;
    }
  | {
      id: string;
      kind: 'pdf';
      url: string;
      fileName: string;
      summary: string;
      time: string;
    };

function nowLabel() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function isImageFile(file: File) {
  if (file.type?.startsWith('image/')) return true;
  return /\.(png|jpe?g|gif|webp|bmp|heic|heif)$/i.test(file.name || '');
}

const WELCOME_ITEM: ThreadItem = {
  id: 'welcome',
  kind: 'assistant',
  text: "Hi sister — I'm your daily assistant. Ask me anything: your day, questions, privacy, or GBV-related info when you need it. You've got this.",
  time: nowLabel(),
};

export function AssistantPage() {
  const { t } = useTranslation();
  const { user, isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const threadRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const passDialogRef = useRef<HTMLDialogElement>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const pendingFilesRef = useRef<File[] | null>(null);
  const speechBufferRef = useRef('');
  const speechTimerRef = useRef<number | null>(null);
  const ignoreSpeechRef = useRef(false);

  const [lang, setLang] = useState<Lang>(() => getStoredLang());
  const langRef = useRef(lang);
  langRef.current = lang;
  const [input, setInput] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const [listening, setListening] = useState(false);
  /** Live talk: auto-speak replies + mic continues after she finishes speaking */
  const [liveTalk, setLiveTalk] = useState(
    () => localStorage.getItem(LIVE_KEY) === '1',
  );
  const liveTalkRef = useRef(liveTalk);
  liveTalkRef.current = liveTalk;
  const [vaultCount, setVaultCount] = useState(0);
  const [passDraft, setPassDraft] = useState('');
  const [gmailConsent, setGmailConsent] = useState(
    () => localStorage.getItem(GMAIL_CONSENT_KEY) === '1',
  );
  const [gmailStatus, setGmailStatus] = useState<GmailOAuthStatus | null>(null);
  const [gmailAlerts, setGmailAlerts] = useState<GmailAlert[]>([]);
  const [gmailBusy, setGmailBusy] = useState(false);
  const [gmailError, setGmailError] = useState('');
  const [history, setHistory] = useState<ChatMessage[]>([]);
  const [packIntake, setPackIntake] = useState<PackIntake | null>(null);
  const packIntakeRef = useRef<PackIntake | null>(null);
  packIntakeRef.current = packIntake;
  const [items, setItems] = useState<ThreadItem[]>([WELCOME_ITEM]);
  const [chatHydrated, setChatHydrated] = useState(false);

  useEffect(() => {
    listEvidence()
      .then((res) => setVaultCount(res.items?.length ?? 0))
      .catch(() => undefined);
  }, []);

  /** FE-5 — restore encrypted thread after sign-in (ciphertext only on device). */
  useEffect(() => {
    let cancelled = false;
    setChatHydrated(false);
    if (!user?.id) {
      setHistory([]);
      setItems([WELCOME_ITEM]);
      setChatHydrated(true);
      return () => {
        cancelled = true;
      };
    }
    void (async () => {
      const saved = await loadEncryptedChat(user.id);
      if (cancelled) return;
      if (saved && saved.items.length > 0) {
        setHistory(saved.history);
        setItems(saved.items);
      } else {
        setHistory([]);
        setItems([WELCOME_ITEM]);
      }
      setChatHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  /** Persist encrypted chat whenever the thread changes (signed-in only). */
  useEffect(() => {
    if (!user?.id || !chatHydrated) return;
    const textItems = toStoredThreadItems(items);
    const timer = window.setTimeout(() => {
      void saveEncryptedChat(user.id, {
        history,
        items: textItems,
      });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [user?.id, chatHydrated, history, items]);

  async function refreshGmailStatus() {
    try {
      const s = await getGmailOAuthStatus();
      setGmailStatus(s);
      return s;
    } catch {
      setGmailStatus({
        configured: false,
        connected: false,
        demo: true,
        mode: null,
      });
      return null;
    }
  }

  function rememberGmailConsent(next: boolean) {
    setGmailConsent(next);
    try {
      if (next) localStorage.setItem(GMAIL_CONSENT_KEY, '1');
      else localStorage.removeItem(GMAIL_CONSENT_KEY);
    } catch {
      /* ignore */
    }
  }

  function injectDailyBrief(
    alerts: GmailAlert[],
    meta: {
      source?: string;
      messageCount?: number;
      demo?: boolean;
      force?: boolean;
    },
  ): string | null {
    const fingerprint = gmailBriefFingerprint(alerts);
    if (!meta.force && wasBriefShownToday(fingerprint)) return null;

    const text = buildDailyEmailBrief(alerts, {
      source: meta.source,
      messageCount: meta.messageCount,
      demo: meta.demo,
    });
    markBriefShown(fingerprint);

    const item: ThreadItem = {
      id: `gmail-brief-${Date.now()}`,
      kind: 'assistant',
      text,
      time: nowLabel(),
    };
    setItems((prev) => [...prev, item]);
    setHistory((h) => [...h, { role: 'assistant', content: text }]);
    return text;
  }

  async function loadGmailAlerts(opts?: { injectBrief?: boolean; forceBrief?: boolean }) {
    const injectBrief = opts?.injectBrief ?? true;
    const forceBrief = opts?.forceBrief ?? false;
    setGmailBusy(true);
    setGmailError('');
    try {
      const res = await postGmailSummary();
      const alerts = res.alerts || [];
      setGmailAlerts(alerts);
      if (injectBrief) {
        const brief = injectDailyBrief(alerts, {
          source: res.source,
          messageCount: res.messageCount,
          demo:
            gmailStatus?.mode === 'demo' ||
            res.source === 'demo' ||
            Boolean(gmailStatus?.demo && !gmailStatus?.configured),
          force: forceBrief,
        });
        if (brief) void speak(brief);
      }
      return alerts;
    } catch (err) {
      setGmailAlerts([]);
      const msg = err instanceof Error ? err.message : 'Could not load alerts';
      setGmailError(msg);
      if (injectBrief) {
        setItems((prev) => [
          ...prev,
          {
            id: `gmail-err-${Date.now()}`,
            kind: 'assistant',
            text: `I couldn't refresh your email security update right now. ${msg}`,
            time: nowLabel(),
          },
        ]);
      }
      return [];
    } finally {
      setGmailBusy(false);
    }
  }

  /** Consent + connected: scan inbox and post today's brief into chat. */
  async function onTodaysEmailUpdate() {
    if (!gmailConsent) {
      setGmailError(
        'Please consent to read-only email access first, then connect.',
      );
      return;
    }
    if (!gmailStatus?.connected) {
      setGmailError(
        'Connect your inbox first (demo or Gmail) to get today’s email update.',
      );
      return;
    }
    setStatus('Preparing today’s email update…');
    await loadGmailAlerts({ injectBrief: true, forceBrief: true });
    setStatus('');
  }

  useEffect(() => {
    void (async () => {
      const s = await refreshGmailStatus();
      const flag = searchParams.get('gmail');
      if (flag === 'error') {
        setGmailError(
          searchParams.get('reason') || 'Gmail connection failed',
        );
        setSearchParams({}, { replace: true });
        return;
      }
      // Auto-brief once when returning from OAuth or already connected + consent remembered
      const consentOk =
        localStorage.getItem(GMAIL_CONSENT_KEY) === '1' || gmailConsent;
      if (flag === '1' || (s?.connected && consentOk)) {
        if (s?.connected) {
          await loadGmailAlerts({
            injectBrief: true,
            forceBrief: flag === '1',
          });
        }
        if (flag) setSearchParams({}, { replace: true });
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount / return from OAuth
  }, []);

  async function onConnectGmail() {
    if (!gmailConsent) {
      setGmailError('Please consent to read-only email access first.');
      return;
    }
    rememberGmailConsent(true);
    setGmailError('');
    setGmailBusy(true);
    try {
      const s = gmailStatus ?? (await refreshGmailStatus());
      if (s?.configured) {
        if (!isAuthenticated) {
          setGmailError(
            'Sign in to Daily Notes first, then connect your real Gmail.',
          );
          setGmailBusy(false);
          return;
        }
        const { url } = await beginGmailOAuth();
        window.location.assign(url);
        return;
      }
      await connectGmailDemo();
      const next = await refreshGmailStatus();
      await loadGmailAlerts({
        injectBrief: true,
        forceBrief: true,
      });
      if (next?.mode === 'demo') {
        setStatus('Demo inbox connected — daily update is in the chat.');
      }
    } catch (err) {
      setGmailError(err instanceof Error ? err.message : 'Connect failed');
    } finally {
      setGmailBusy(false);
    }
  }

  async function onDisconnectGmail() {
    setGmailBusy(true);
    setGmailError('');
    try {
      await disconnectGmail();
      setGmailAlerts([]);
      rememberGmailConsent(false);
      await refreshGmailStatus();
    } catch (err) {
      setGmailError(err instanceof Error ? err.message : 'Disconnect failed');
    } finally {
      setGmailBusy(false);
    }
  }

  const gmailConnected = Boolean(gmailStatus?.connected);

  useEffect(() => {
    threadRef.current?.scrollTo({
      top: threadRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [items, busy]);

  const langBootRef = useRef(true);
  useEffect(() => {
    setStoredLang(lang);
    void i18n.changeLanguage(lang);
    if (langBootRef.current) {
      langBootRef.current = false;
      return;
    }
    // Restart mic with the new STT language if she was listening
    const wasListening = Boolean(recognitionRef.current);
    if (recognitionRef.current) {
      ignoreSpeechRef.current = true;
      try {
        recognitionRef.current.stop();
      } catch {
        /* ignore */
      }
      recognitionRef.current = null;
      setListening(false);
    }
    setStatus(
      i18n.t('assistant.languageSet', { label: LANG_LABELS[lang] || lang }),
    );
    if (wasListening && liveTalkRef.current) {
      window.setTimeout(() => {
        ignoreSpeechRef.current = false;
        startListening({ fromLiveLoop: true });
      }, 350);
    }
  }, [lang]);

  /** Stay in sync when Settings (or another tab) changes language. */
  useEffect(() => {
    const onLang = (event: Event) => {
      const next = (event as CustomEvent<string>).detail;
      if (isLang(next) && next !== langRef.current) {
        setLang(next);
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key !== LANG_STORAGE_KEY || !event.newValue) return;
      if (isLang(event.newValue) && event.newValue !== langRef.current) {
        setLang(event.newValue);
      }
    };
    window.addEventListener(LANG_CHANGE_EVENT, onLang);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(LANG_CHANGE_EVENT, onLang);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  function clearSpeechTimer() {
    if (speechTimerRef.current != null) {
      window.clearTimeout(speechTimerRef.current);
      speechTimerRef.current = null;
    }
  }

  function flushSpeechBuffer(reason: 'silence' | 'stop') {
    clearSpeechTimer();
    const text = speechBufferRef.current.trim();
    speechBufferRef.current = '';
    if (!text || busyRef.current) return;
    setInput('');
    setStatus(reason === 'silence' ? 'Got it…' : 'Sending…');
    void sendChat(text);
  }

  async function speak(text: string, { resumeMic = false } = {}) {
    if (!liveTalkRef.current || !text) return;
    try {
      // Don't capture TTS echo as her speech
      ignoreSpeechRef.current = true;
      recognitionRef.current?.stop();
      setStatus('Speaking…');
      const result = await speakText(text, langRef.current);
      setStatus(
        result.note ||
          (liveTalkRef.current
            ? 'Live talk on — take your time, then pause when done'
            : ''),
      );
      if (resumeMic && liveTalkRef.current) {
        window.setTimeout(() => {
          ignoreSpeechRef.current = false;
          startListening({ fromLiveLoop: true });
        }, 700);
      } else {
        ignoreSpeechRef.current = false;
      }
    } catch (err) {
      ignoreSpeechRef.current = false;
      const msg =
        err instanceof Error
          ? err.message
          : 'Voice not available for this language';
      setStatus(msg);
    }
  }

  function getPass() {
    return sessionStorage.getItem(PASS_KEY) || '';
  }

  function setPass(value: string) {
    sessionStorage.setItem(PASS_KEY, value);
  }

  function askIntakeQuestion(intake: PackIntake) {
    const q = PACK_INTAKE_QUESTIONS[intake.step];
    if (!q) return;
    setItems((prev) => [
      ...prev,
      {
        id: `a-${Date.now()}`,
        kind: 'assistant',
        text: q.prompt,
        time: nowLabel(),
      },
    ]);
    void speak(q.prompt);
    setStatus(`Evidence intake ${intake.step + 1}/${PACK_INTAKE_QUESTIONS.length}`);
  }

  async function beginEvidenceIntake(preferredIds?: string[]) {
    setBusy(true);
    setStatus('Checking vault…');
    try {
      let ids = preferredIds?.length ? [...preferredIds] : [];
      if (!ids.length) {
        const listed = await listEvidence();
        ids = (listed.items || []).map((it) => it.id);
        setVaultCount(ids.length);
      } else {
        setVaultCount(ids.length);
      }

      if (!ids.length) {
        const text =
          'You do not have screenshots in the vault yet. Attach images with the paperclip, save them, then say “prepare PDF”.';
        setItems((prev) => [
          ...prev,
          { id: `a-${Date.now()}`, kind: 'assistant', text, time: nowLabel() },
        ]);
        void speak(text);
        setStatus('');
        return;
      }

      const intake: PackIntake = {
        evidenceIds: ids,
        step: 0,
        answers: [],
      };
      setPackIntake(intake);
      packIntakeRef.current = intake;
      askIntakeQuestion(intake);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not start evidence intake';
      setStatus(msg);
      setItems((prev) => [
        ...prev,
        { id: `err-${Date.now()}`, kind: 'assistant', text: msg, time: nowLabel() },
      ]);
    } finally {
      setBusy(false);
    }
  }

  function formatIntakeNotes(
    answers: PackIntake['answers'],
    itemCount: number,
  ): string {
    const lines = [
      'User-approved situation notes for counsel pack (she answered intake questions):',
      `Vault items in pack: ${itemCount}`,
    ];
    for (const a of answers) {
      lines.push(`- ${a.label}: ${a.value}`);
    }
    lines.push(
      'Use only these notes plus item metadata. Neutral factual tone. No guilt conclusions.',
    );
    return lines.join('\n');
  }

  async function finishEvidenceIntake(intake: PackIntake) {
    setPackIntake(null);
    packIntakeRef.current = null;
    setBusy(true);
    setStatus('Preparing evidence PDF…');
    try {
      let pass = getPass();
      if (!pass || pass.length < 6) {
        const typed = window.prompt(
          'Enter your vault password to unlock screenshots and build the PDF',
        );
        if (!typed || typed.length < 6) {
          const text =
            'PDF cancelled — vault password is required to unlock your screenshots. Your answers were not saved to a pack.';
          setItems((prev) => [
            ...prev,
            {
              id: `a-${Date.now()}`,
              kind: 'assistant',
              text,
              time: nowLabel(),
            },
          ]);
          void speak(text);
          setStatus('');
          return;
        }
        setPass(typed);
        pass = typed;
      }

      const notes = formatIntakeNotes(
        intake.answers,
        intake.evidenceIds.length,
      );
      const ack = `Thank you. Building a court-oriented PDF from your ${intake.evidenceIds.length} vault item(s) with the details you shared…`;
      setItems((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, kind: 'assistant', text: ack, time: nowLabel() },
      ]);
      void speak(ack);

      await buildPack(intake.evidenceIds, pass, notes);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message.includes('OperationError') ||
            err.message.toLowerCase().includes('decrypt')
            ? 'Wrong vault password for these files. Try again, or re-upload with a password you remember.'
            : err.message
          : 'Could not build PDF';
      setStatus(msg);
      setItems((prev) => [
        ...prev,
        { id: `err-${Date.now()}`, kind: 'assistant', text: msg, time: nowLabel() },
      ]);
    } finally {
      setBusy(false);
    }
  }

  async function handlePackIntakeAnswer(trimmed: string) {
    const intake = packIntakeRef.current;
    if (!intake) return;

    if (isCancelIntent(trimmed)) {
      setPackIntake(null);
      packIntakeRef.current = null;
      const text =
        'Okay — I stopped the evidence pack. Your screenshots stay in the vault. Say “prepare PDF” anytime to try again.';
      setItems((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, kind: 'assistant', text, time: nowLabel() },
      ]);
      void speak(text);
      setStatus('');
      return;
    }

    const q = PACK_INTAKE_QUESTIONS[intake.step];
    if (!q) return;

    const value = isSkipIntent(trimmed)
      ? 'Not stated (user skipped)'
      : trimmed;

    const next: PackIntake = {
      ...intake,
      step: intake.step + 1,
      answers: [
        ...intake.answers,
        { key: q.key, label: q.label, value },
      ],
    };

    if (next.step >= PACK_INTAKE_QUESTIONS.length) {
      setPackIntake(next);
      packIntakeRef.current = next;
      await finishEvidenceIntake(next);
      return;
    }

    setPackIntake(next);
    packIntakeRef.current = next;
    askIntakeQuestion(next);
  }

  async function sendChat(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;

    setInput('');
    setBusy(true);
    setStatus('Thinking…');

    const userItem: ThreadItem = {
      id: `u-${Date.now()}`,
      kind: 'user',
      text: trimmed,
      time: nowLabel(),
    };
    setItems((prev) => [...prev, userItem]);
    const nextHistory: ChatMessage[] = [
      ...history,
      { role: 'user', content: trimmed },
    ];
    setHistory(nextHistory);

    // Active evidence intake — collect answers before building PDF
    if (packIntakeRef.current) {
      setBusy(false);
      await handlePackIntakeAnswer(trimmed);
      return;
    }

    // Start intake (never jump straight to PDF; never ask Gemini to print files)
    if (isEvidencePdfIntent(trimmed)) {
      setBusy(false);
      await beginEvidenceIntake();
      return;
    }

    try {
      const contextBits = [
        'Keep replies concise and empowering. You are her daily assistant first.',
        vaultCount > 0
          ? `She has ${vaultCount} saved screenshot(s) in the vault. If she wants a PDF/file/pack, tell her to say "prepare PDF" — the app will ask a few situation questions first, then build the PDF. Never tell her to print or merge files manually.`
          : 'She has no vault screenshots yet. For an evidence PDF she must attach images first.',
      ]
        .filter(Boolean)
        .join(' ');
      const res = await postChat({
        lang: langRef.current,
        messages: [
          ...nextHistory.slice(-12),
          {
            role: 'user',
            content: `[Context: ${contextBits}]`,
          },
        ],
      });
      const reply =
        (typeof res.reply === 'string' ? res.reply.trim() : '') ||
        'I could not generate a reply. Please try again in a moment.';
      setHistory((h) => [...h, { role: 'assistant', content: reply }]);
      setItems((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          kind: 'assistant',
          text: reply,
          time: nowLabel(),
          citations: res.citations,
        },
      ]);
      void speak(reply, { resumeMic: true });
      setStatus('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Chat failed';
      setStatus(msg);
      setItems((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          kind: 'assistant',
          text: msg,
          time: nowLabel(),
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  async function encryptAndStore(files: File[], pass: string) {
    const savedIds: string[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i]!;
      setStatus(`Saving ${i + 1}/${files.length} to vault…`);
      const enc = await encryptFile(file, pass);
      const fd = new FormData();
      fd.append('sha256', enc.sha256);
      fd.append('mime', enc.mime);
      fd.append('sizeBytes', String(enc.sizeBytes));
      fd.append('salt', enc.saltB64);
      fd.append('iv', enc.ivB64);
      fd.append('fileName', enc.fileName);
      fd.append('source', 'screenshot');
      fd.append('deviceTime', new Date(file.lastModified).toISOString());
      const cipherBytes = Uint8Array.from(atob(enc.ciphertextB64), (c) =>
        c.charCodeAt(0),
      );
      fd.append(
        'ciphertext',
        new Blob([cipherBytes], { type: 'application/octet-stream' }),
        `${enc.fileName}.enc`,
      );
      const res = await uploadEvidence(fd);
      savedIds.push(res.id);
    }
    return savedIds;
  }

  async function buildPack(ids: string[], pass: string, userNotes = '') {
    setStatus('Decrypting screenshots…');
    const decrypted: Array<{
      id: string;
      fileName: string;
      mime: string;
      sha256: string;
      deviceTime?: string;
      receivedAt?: string;
      bytes: Uint8Array;
    }> = [];
    for (const id of ids) {
      const blob = await getEvidenceBlob(id);
      const plain = await decryptToBytes(blob, pass);
      decrypted.push({
        id,
        fileName: blob.fileName,
        mime: blob.mime,
        sha256: blob.sha256,
        deviceTime: blob.deviceTime,
        receivedAt: blob.receivedAt,
        bytes: plain.bytes,
      });
    }

    setStatus('Writing counsel pack summary…');
    const fallbackNarrative = `The producing party preserved ${decrypted.length} digital item(s). Each item was hashed (SHA-256) on-device before encrypted upload. This pack is for counsel review; it is not a finding of liability.`;
    let summary = {
      document_title: 'Digital Evidence Pack — Integrity Schedule',
      purpose:
        'Assist counsel or legal aid in reviewing preserved digital materials; not a finding of fact.',
      methodology:
        'Client-side SHA-256 hashing and AES-256-GCM encryption before upload; server stores ciphertext only; pack assembled locally after decryption; append-only custody hash chain.',
      factual_narrative: fallbackNarrative,
      incident_summary: fallbackNarrative,
      chronology: [] as Array<{
        when_utc?: string;
        what_observed?: string;
        exhibit_ids?: string[];
      }>,
      conduct_labels: [] as string[],
      exhibit_schedule: decrypted.map((d, i) => ({
        exhibit_id: `EX-${String(i + 1).padStart(3, '0')}`,
        item_id: d.id,
        file_name: d.fileName,
        mime_type: d.mime,
        device_time_utc: d.deviceTime,
        received_at_utc: d.receivedAt,
        sha256: d.sha256,
        source: 'screenshot',
        neutral_description: 'Digital screenshot preserved from user device.',
      })),
      integrity_statement:
        'SHA-256 was computed on-device before upload. Any change to file bytes yields a different digest. Custody entries form a hash chain.',
      authentication_notes:
        'Under Computer Crime Proclamation No. 958/2016 Arts. 33–34 where applicable, electronic records may be admissible and the producing party bears the burden of authenticity.',
      applicable_provisions: [] as Array<{
        instrument?: string;
        article?: string;
        relevance?: string;
      }>,
      limitations:
        'Pack does not guarantee court admission. Image contents were not independently verified beyond available metadata.',
      disclaimer:
        'This is legal information, not legal advice. For advice contact EWLA (ewla-et.org) or a legal-aid centre.',
    };
    try {
      const res = await postEvidenceSummary({
        itemIds: ids,
        userNotes:
          userNotes.trim() ||
          'Prepare a formal counsel handoff pack from metadata only. Neutral language. No guilt conclusions. Situation details were not provided by the user.',
        metadata: decrypted.map((d) => ({
          id: d.id,
          fileName: d.fileName,
          mime: d.mime,
          sha256: d.sha256,
          deviceTime: d.deviceTime,
          receivedAt: d.receivedAt,
          source: 'screenshot',
        })),
      });
      if (!('error' in res && res.error)) {
        const narrative =
          res.factual_narrative ||
          res.incident_summary ||
          summary.factual_narrative;
        summary = {
          ...summary,
          ...res,
          factual_narrative: narrative,
          incident_summary: narrative,
          exhibit_schedule: res.exhibit_schedule?.length
            ? res.exhibit_schedule.map((ex, i) => ({
                exhibit_id:
                  ex.exhibit_id ||
                  `EX-${String(i + 1).padStart(3, '0')}`,
                item_id: ex.item_id || ids[i] || '',
                file_name: ex.file_name || decrypted[i]?.fileName || '',
                mime_type: ex.mime_type || decrypted[i]?.mime || '',
                device_time_utc:
                  ex.device_time_utc || decrypted[i]?.deviceTime,
                received_at_utc:
                  ex.received_at_utc || decrypted[i]?.receivedAt || '',
                sha256: ex.sha256 || decrypted[i]?.sha256 || '',
                source: ex.source || 'screenshot',
                neutral_description:
                  ex.neutral_description ||
                  'Digital item preserved from user device.',
              }))
            : summary.exhibit_schedule,
          applicable_provisions: res.applicable_provisions || [],
        };
      }
    } catch {
      /* local professional fallback */
    }

    setStatus('Building PDF…');
    const custody = await listCustody();
    const pdfBytes = await buildEvidencePdf({
      summary,
      items: decrypted,
      custody: (custody.entries || []).filter((e) =>
        ids.includes(e.evidenceId),
      ),
    });
    await markEvidenceExported(ids).catch(() => undefined);

    const fileName = `evidence-pack-${Date.now()}.pdf`;
    const url = URL.createObjectURL(
      new Blob([Uint8Array.from(pdfBytes)], { type: 'application/pdf' }),
    );
    const blurb =
      summary.document_title ||
      'Digital evidence pack with integrity schedule and custody log.';
    setItems((prev) => [
      ...prev,
      {
        id: `pdf-${Date.now()}`,
        kind: 'pdf',
        url,
        fileName,
        summary: blurb,
        time: nowLabel(),
      },
    ]);
    void speak(
      'Your court-oriented evidence PDF is ready for counsel review.',
    );
    setStatus('PDF ready in chat');
  }

  async function uploadToVault(fileList: FileList | File[]) {
    const images = [...fileList].filter(isImageFile).slice(0, 30);
    if (!images.length) {
      setStatus('Please choose image screenshots (PNG/JPG).');
      return;
    }

    let pass = getPass();
    if (!pass || pass.length < 6) {
      pendingFilesRef.current = images;
      setPassDraft('');
      passDialogRef.current?.showModal();
      return;
    }

    setBusy(true);
    const previewUrls = images
      .slice(0, 4)
      .map((f) => URL.createObjectURL(f));
    setItems((prev) => [
      ...prev,
      {
        id: `up-${Date.now()}`,
        kind: 'upload',
        count: images.length,
        previewUrls,
        time: nowLabel(),
      },
    ]);

    try {
      const ids = await encryptAndStore(images, pass);
      const listed = await listEvidence();
      setVaultCount(listed.items?.length ?? 0);
      setStatus(`Saved ${ids.length} to vault`);
      setHistory((h) => [
        ...h,
        {
          role: 'user',
          content: `Uploaded ${ids.length} screenshot(s) into my evidence vault.`,
        },
      ]);
      setItems((prev) => [
        ...prev,
        {
          id: `choice-${Date.now()}`,
          kind: 'choice',
          title: 'Saved to your evidence vault.',
          body: 'I can prepare a court-presentable PDF. First I’ll ask a few short questions about the situation (you can skip any), then build the pack.',
          evidenceIds: ids,
          time: nowLabel(),
        },
      ]);
      void speak(
        'Saved to your evidence vault. Want me to prepare a court-presentable PDF? I’ll ask a few questions first.',
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed';
      setStatus(msg);
      setItems((prev) => [
        ...prev,
        { id: `err-${Date.now()}`, kind: 'assistant', text: msg, time: nowLabel() },
      ]);
    } finally {
      setBusy(false);
    }
  }

  async function onChoice(
    itemId: string,
    evidenceIds: string[],
    answer: 'yes' | 'no',
  ) {
    setItems((prev) =>
      prev.map((it) =>
        it.id === itemId && it.kind === 'choice'
          ? { ...it, resolved: answer }
          : it,
      ),
    );

    if (answer === 'no') {
      const text =
        'Okay — it’s safely in your vault. Say “prepare PDF” anytime if you change your mind.';
      setItems((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, kind: 'assistant', text, time: nowLabel() },
      ]);
      void speak(text);
      return;
    }

    // Ask situation questions first — then generate PDF
    await beginEvidenceIntake(evidenceIds);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void sendChat(input);
  }

  function startListening({ fromLiveLoop = false } = {}) {
    const SR =
      window.SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: typeof SpeechRecognition })
        .webkitSpeechRecognition;
    if (!SR) {
      setStatus('Live talk needs Chrome or Edge for the microphone.');
      return;
    }
    if (recognitionRef.current) {
      if (!fromLiveLoop) {
        // Second tap = done speaking → send what we have
        ignoreSpeechRef.current = false;
        try {
          recognitionRef.current.stop();
        } catch {
          /* ignore */
        }
        flushSpeechBuffer('stop');
        return;
      }
      try {
        recognitionRef.current.stop();
      } catch {
        /* ignore */
      }
      recognitionRef.current = null;
    }
    if (!fromLiveLoop) stopSpeaking();
    speechBufferRef.current = '';
    clearSpeechTimer();

    const code = langRef.current;
    const rec = new SR();
    recognitionRef.current = rec;
    // continuous + silence debounce so she can finish full sentences
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = STT_LANG[code] || LANG_BCP47[code] || 'en-US';
    rec.onstart = () => {
      setListening(true);
      setStatus('Listening… pause when you finish (or tap mic)');
    };
    rec.onend = () => {
      setListening(false);
      recognitionRef.current = null;
      // If she paused long enough we already flushed; otherwise keep buffer visible
      if (!busyRef.current && speechBufferRef.current.trim() && !speechTimerRef.current) {
        // Engine ended early — schedule send so she still gets a turn
        speechTimerRef.current = window.setTimeout(
          () => flushSpeechBuffer('silence'),
          400,
        );
      } else if (liveTalkRef.current && !busyRef.current && !ignoreSpeechRef.current) {
        setStatus((s) =>
          s.startsWith('Listening') ? 'Live talk on — tap mic to speak' : s,
        );
      }
    };
    rec.onerror = (ev: SpeechRecognitionErrorEvent) => {
      setListening(false);
      if (ev.error === 'aborted' || ev.error === 'no-speech') {
        if (fromLiveLoop) {
          setStatus('Live talk on — tap mic when you want to speak');
        }
        return;
      }
      if (ev.error === 'language-not-supported') {
        setStatus(
          `Mic doesn’t support ${LANG_LABELS[code as Lang] || code} speech input well — try EN or AM, or type instead.`,
        );
        return;
      }
      setStatus(`Voice error: ${ev.error}`);
    };
    rec.onresult = (ev: SpeechRecognitionEvent) => {
      if (ignoreSpeechRef.current || busyRef.current) return;
      let interim = '';
      let finals = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const r = ev.results[i];
        const piece = r?.[0]?.transcript ?? '';
        if (r?.isFinal) finals += piece;
        else interim += piece;
      }
      if (finals) {
        speechBufferRef.current = `${speechBufferRef.current} ${finals}`.replace(
          /\s+/g,
          ' ',
        ).trim();
      }
      const draft = [speechBufferRef.current, interim].filter(Boolean).join(' ');
      if (draft) setInput(draft);
      // Reset silence timer on every chunk so she can keep talking
      clearSpeechTimer();
      speechTimerRef.current = window.setTimeout(
        () => flushSpeechBuffer('silence'),
        SPEECH_END_MS,
      );
    };
    try {
      rec.start();
    } catch {
      setStatus('Could not start microphone. Try again.');
    }
  }

  function toggleMic() {
    startListening();
  }

  function toggleLiveTalk() {
    const next = !liveTalk;
    setLiveTalk(next);
    localStorage.setItem(LIVE_KEY, next ? '1' : '0');
    if (!next) {
      ignoreSpeechRef.current = true;
      clearSpeechTimer();
      speechBufferRef.current = '';
      stopSpeaking();
      recognitionRef.current?.stop();
      setStatus('');
      return;
    }
    void (async () => {
      ignoreSpeechRef.current = true;
      const intro: Record<string, string> = {
        en: 'Live talk is on. Take your time speaking, then pause when you are done.',
        am: 'ቀጥታ ንግግር በርቷል። በእርጋታ ተናገሪ፣ ስትጨርሲ ቆይ።',
        om: 'Live talk is on. Take your time speaking, then pause when you are done.',
        ti: 'ቀጥታ ዝርርብ ተኸፊቱ። ብቐስ ተዛረቢ፣ ምስ ወደእኪ ኣቁሚ።',
      };
      const code = langRef.current;
      await speakText(intro[code] || intro.en!, code).catch(() => undefined);
      setStatus('Live talk on — speak, then pause when finished');
      window.setTimeout(() => {
        ignoreSpeechRef.current = false;
        startListening({ fromLiveLoop: true });
      }, 500);
    })();
  }

  return (
    <div className="assistant">
      <section className="assistant__welcome" aria-labelledby="welcome-heading">
        <div className="assistant__welcome-main">
          <div className="assistant__avatar" aria-hidden>
            ✦
          </div>
          <div>
            <h1 id="welcome-heading">{t('assistant.welcomeHeading')}</h1>
            <p className="assistant__tagline">{t('assistant.tagline')}</p>
          </div>
        </div>
        <div className="assistant__welcome-meta">
          <div className="assistant__chip-quiet">
            <span aria-hidden>✓</span>
            {t('assistant.nothingShared')}
          </div>
          <button
            type="button"
            className={`btn ${liveTalk ? 'btn--primary' : 'btn--ghost'}`}
            onClick={toggleLiveTalk}
            aria-pressed={liveTalk}
            title={t('assistant.liveTalkTitle')}
          >
            {liveTalk ? t('assistant.liveTalkOn') : t('assistant.liveTalk')}
          </button>
        </div>
      </section>

      {!user ? (
        <p className="assistant__guest-hint" role="status">
          {t('assistant.guestChatHint')}{' '}
          <Link to={WebRoutes.login}>{t('common.signIn')}</Link>
        </p>
      ) : null}

      <div className="assistant__layout">
        <section aria-label={t('assistant.conversationAria')} className="assistant__chat-col">
          <div className="assistant__chat-card">
            <div
              id="chat-thread"
              ref={threadRef}
              className="assistant__thread"
              role="log"
              aria-live="polite"
            >
              {items.map((item) => {
                if (item.kind === 'user') {
                  return (
                    <div key={item.id} className="msg msg--user">
                      <div className="msg__bubble">
                        <p>{item.text}</p>
                      </div>
                      <span className="msg__time">{item.time}</span>
                    </div>
                  );
                }
                if (item.kind === 'upload') {
                  return (
                    <div key={item.id} className="msg msg--user">
                      <div className="msg__bubble">
                        <div className="btn-row" style={{ marginBottom: 8 }}>
                          {item.previewUrls.map((url) => (
                            <img
                              key={url}
                              src={url}
                              alt=""
                              width={56}
                              height={56}
                              style={{
                                borderRadius: 8,
                                objectFit: 'cover',
                              }}
                            />
                          ))}
                        </div>
                        <p>
                          {t('assistant.screenshotsToVault', {
                            count: item.count,
                          })}
                        </p>
                      </div>
                      <span className="msg__time">{item.time}</span>
                    </div>
                  );
                }
                if (item.kind === 'choice') {
                  return (
                    <div key={item.id} className="msg msg--assistant">
                      <div className="msg__avatar" aria-hidden>
                        ✦
                      </div>
                      <div>
                        <div className="choice">
                          <p className="choice__title">{item.title}</p>
                          <p className="choice__body">{item.body}</p>
                          <div className="btn-row">
                            <button
                              type="button"
                              className="btn btn--primary"
                              disabled={Boolean(item.resolved) || busy}
                              onClick={() =>
                                void onChoice(item.id, item.evidenceIds, 'yes')
                              }
                            >
                              {t('assistant.yesPreparePdf')}
                            </button>
                            <button
                              type="button"
                              className="btn btn--ghost"
                              disabled={Boolean(item.resolved) || busy}
                              onClick={() =>
                                void onChoice(item.id, item.evidenceIds, 'no')
                              }
                            >
                              {t('assistant.notNow')}
                            </button>
                          </div>
                        </div>
                        <span className="msg__time">{item.time}</span>
                      </div>
                    </div>
                  );
                }
                if (item.kind === 'pdf') {
                  return (
                    <div key={item.id} className="msg msg--assistant">
                      <div className="msg__avatar" aria-hidden>
                        ✦
                      </div>
                      <div className="pdf-card">
                        <p className="pdf-card__title">
                          {t('assistant.pdfReadyTitle')}
                        </p>
                        <p className="pdf-card__body">{item.summary}</p>
                        <iframe title="Evidence PDF preview" src={item.url} />
                        <div className="btn-row">
                          <a
                            className="btn btn--primary"
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {t('assistant.openInChat')}
                          </a>
                          <a
                            className="btn btn--ghost"
                            href={item.url}
                            download={item.fileName}
                          >
                            {t('common.download')}
                          </a>
                        </div>
                        <span className="msg__time">{item.time}</span>
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={item.id} className="msg msg--assistant">
                    <div className="msg__avatar" aria-hidden>
                      ✦
                    </div>
                    <div>
                      <div className="msg__bubble">
                        <p>{item.text}</p>
                        {item.citations?.length ? (
                          <details className="cite">
                            <summary>
                              <span>{t('assistant.legalRefs')}</span>
                              <span className="badge">{t('assistant.verifiedDemo')}</span>
                            </summary>
                            <div className="cite__body">
                              {item.citations.map((c, i) => (
                                <p key={`${c.instrument}-${c.article}-${i}`}>
                                  <strong>
                                    {c.instrument} Art. {c.article}
                                  </strong>
                                  {c.url ? (
                                    <>
                                      {' '}
                                      ·{' '}
                                      <a
                                        href={c.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                      >
                                        {t('assistant.source')}
                                      </a>
                                    </>
                                  ) : null}
                                </p>
                              ))}
                              <p>{t('assistant.legalDisclaimerShort')}</p>
                            </div>
                          </details>
                        ) : null}
                      </div>
                      <span className="msg__time">{item.time}</span>
                    </div>
                  </div>
                );
              })}

              {busy ? (
                <div className="msg msg--assistant">
                  <div className="msg__avatar" aria-hidden>
                    ✦
                  </div>
                  <div className="msg__time">{t('assistant.working')}</div>
                </div>
              ) : null}
            </div>

            <div className="assistant__chips">
              <button
                type="button"
                onClick={() => void onTodaysEmailUpdate()}
                disabled={busy || gmailBusy}
                title={
                  gmailConnected
                    ? t('assistant.emailUpdateConnected')
                    : t('assistant.emailUpdateNeedConnect')
                }
              >
                {t('assistant.suggestionEmail')}
              </button>
              {SUGGESTION_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => void sendChat(t(key))}
                  disabled={busy}
                >
                  {t(key)}
                </button>
              ))}
            </div>

            <div className="assistant__composer-wrap">
              <form className="assistant__composer" onSubmit={onSubmit}>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={t('assistant.uploadAria')}
                  title={t('assistant.uploadTitle')}
                  onClick={() => fileRef.current?.click()}
                  disabled={busy}
                >
                  📎
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*,.png,.jpg,.jpeg,.webp,.gif"
                  multiple
                  className="sr-only"
                  onChange={(e) => {
                    if (e.target.files?.length) void uploadToVault(e.target.files);
                    e.target.value = '';
                  }}
                />
                <select
                  aria-label={t('assistant.languageAria')}
                  value={lang}
                  onChange={(e) => {
                    const next = e.target.value;
                    if (!isLang(next)) return;
                    stopSpeaking();
                    clearSpeechTimer();
                    speechBufferRef.current = '';
                    setLang(next);
                  }}
                >
                  {SUPPORTED_LANGS.map((code) => (
                    <option key={code} value={code}>
                      {LANG_NATIVE_WITH_CODE[code]}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t('assistant.placeholder')}
                  aria-label={t('assistant.inputAria')}
                  disabled={busy}
                />
                <button
                  type="button"
                  className={`icon-btn${listening ? ' is-on' : ''}`}
                  aria-label={
                    listening
                      ? t('assistant.stopListening')
                      : liveTalk
                        ? t('assistant.yourTurn')
                        : t('assistant.startTalking')
                  }
                  title={
                    liveTalk
                      ? t('assistant.liveTalkMicTitle')
                      : t('assistant.enableLiveTalkTitle')
                  }
                  onClick={() => {
                    if (!liveTalk) {
                      toggleLiveTalk();
                      return;
                    }
                    toggleMic();
                  }}
                >
                  <svg
                    className="icon-btn__svg"
                    viewBox="0 0 24 24"
                    width="20"
                    height="20"
                    aria-hidden
                    fill="currentColor"
                  >
                    <path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z" />
                  </svg>
                </button>
                <button
                  type="submit"
                  className="icon-btn icon-btn--send"
                  aria-label={t('assistant.sendAria')}
                  disabled={busy || !input.trim()}
                >
                  ↑
                </button>
              </form>
              <p className="assistant__status" role="status">
                {status}
              </p>
            </div>
          </div>

          <p className="assistant__footnote">
            <span aria-hidden>🔒</span>
            {t('assistant.footnote')}
          </p>
        </section>

        <aside className="assistant__aside" aria-labelledby="gmail-heading">
          <div className="assistant__aside-top">
            <div className="assistant__aside-icon" aria-hidden>
              <svg
                className="icon-btn__svg"
                viewBox="0 0 24 24"
                width="20"
                height="20"
                fill="currentColor"
              >
                <path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z" />
              </svg>
            </div>
            <div className="assistant__aside-badges">
              <span className="badge badge--privacy">
                {t('assistant.gmailReadOnly')}
              </span>
              <span className="badge badge--muted">
                {gmailConnected
                  ? gmailStatus?.mode === 'demo'
                    ? t('assistant.gmailDemoConnected')
                    : t('assistant.gmailConnected')
                  : t('assistant.gmailDisconnected')}
              </span>
            </div>
          </div>
          <h2 id="gmail-heading">{t('assistant.gmailHeading')}</h2>
          <p>{t('assistant.gmailBody')}</p>

          {!gmailConnected ? (
            <>
              <label className="gmail-consent">
                <input
                  type="checkbox"
                  checked={gmailConsent}
                  onChange={(e) => rememberGmailConsent(e.target.checked)}
                />
                <span>
                  {gmailStatus?.configured
                    ? t('assistant.gmailConsentLive')
                    : t('assistant.gmailConsentDemo')}
                </span>
              </label>
              <button
                type="button"
                className="btn btn--ghost"
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={() => void onConnectGmail()}
                disabled={
                  gmailBusy ||
                  !gmailConsent ||
                  (Boolean(gmailStatus?.configured) && !isAuthenticated)
                }
              >
                {gmailBusy
                  ? t('assistant.connecting')
                  : gmailStatus?.configured
                    ? isAuthenticated
                      ? t('assistant.connectReal')
                      : t('assistant.signInToConnect')
                    : t('assistant.connectDemo')}
              </button>
              {gmailStatus?.configured && !isAuthenticated ? (
                <p className="gmail-muted">
                  <Link to={WebRoutes.login}>{t('common.signIn')}</Link>{' '}
                  {t('assistant.gmailSignInHint')}
                </p>
              ) : (
                <p className="gmail-muted">
                  {t('assistant.afterConnectHint')}
                  {!gmailStatus?.configured ? t('assistant.oauthHint') : null}
                </p>
              )}
            </>
          ) : (
            <div
              className="btn-row"
              style={{ width: '100%', flexWrap: 'wrap', gap: 8 }}
            >
              <button
                type="button"
                className="btn btn--primary"
                style={{ flex: '1 1 100%', justifyContent: 'center' }}
                onClick={() => void onTodaysEmailUpdate()}
                disabled={gmailBusy}
              >
                {gmailBusy
                  ? t('assistant.scanning')
                  : t('assistant.suggestionEmail')}
              </button>
              <button
                type="button"
                className="btn btn--soft"
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() =>
                  void loadGmailAlerts({ injectBrief: false })
                }
                disabled={gmailBusy}
              >
                {t('assistant.refreshList')}
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => void onDisconnectGmail()}
                disabled={gmailBusy}
              >
                {t('assistant.disconnect')}
              </button>
            </div>
          )}

          {gmailError ? (
            <p className="gmail-error" role="alert">
              {gmailError}
            </p>
          ) : null}

          <div className="alert-sample">
            {!gmailConnected ? (
              <>
                <div className="assistant__aside-top">
                  <span className="badge badge--muted">
                    {t('assistant.preview')}
                  </span>
                  <span className="badge">{t('assistant.connectForUpdate')}</span>
                </div>
                <div className="alert-sample__row">
                  <div>
                    <strong>{t('assistant.alertsAppearTitle')}</strong>
                    <span>{t('assistant.alertsAppearSub')}</span>
                  </div>
                </div>
              </>
            ) : gmailBusy && !gmailAlerts.length ? (
              <p className="gmail-muted">{t('assistant.loadingUpdate')}</p>
            ) : gmailAlerts.length ? (
              <>
                <div className="assistant__aside-top">
                  <span className="badge badge--muted">
                    {t('assistant.alertCount', { count: gmailAlerts.length })}
                  </span>
                  {gmailStatus?.mode === 'demo' ? (
                    <span className="badge">{t('assistant.demoData')}</span>
                  ) : (
                    <span className="badge badge--privacy">
                      {t('assistant.live')}
                    </span>
                  )}
                </div>
                {gmailAlerts.map((a, i) => (
                  <div
                    key={`${a.type}-${a.date}-${i}`}
                    className="alert-sample__row alert-sample__row--stack"
                  >
                    <div>
                      <strong>{ALERT_TYPE_LABEL[a.type] || a.type}</strong>
                      <span>
                        {a.sender}
                        {a.date ? ` · ${a.date}` : ''}
                      </span>
                      {a.evidence_snippet ? (
                        <span className="alert-snippet">{a.evidence_snippet}</span>
                      ) : null}
                      <span className="alert-action">{a.action}</span>
                    </div>
                    <Link to={WebRoutes.settings} className="btn btn--soft">
                      {t('common.review')}
                    </Link>
                  </div>
                ))}
              </>
            ) : (
              <p className="gmail-muted">{t('assistant.noAlerts')}</p>
            )}
          </div>
        </aside>
      </div>

      <dialog ref={passDialogRef} className="dialog">
        <h2>Set a vault password</h2>
        <p>
          Screenshots are encrypted on your device before they enter the vault.
          This password stays on this device.
        </p>
        <input
          type="password"
          minLength={6}
          placeholder="At least 6 characters"
          value={passDraft}
          onChange={(e) => setPassDraft(e.target.value)}
        />
        <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="btn btn--soft"
            onClick={() => {
              pendingFilesRef.current = null;
              passDialogRef.current?.close();
              setStatus('Upload cancelled');
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              if (passDraft.trim().length < 6) return;
              setPass(passDraft.trim());
              passDialogRef.current?.close();
              const files = pendingFilesRef.current;
              pendingFilesRef.current = null;
              if (files?.length) void uploadToVault(files);
            }}
          >
            Save &amp; upload
          </button>
        </div>
      </dialog>
    </div>
  );
}
