// کلاینت API اپ — بک‌اند همان پروژه‌ی ربات بله روی Vercel است (api/app.js)
import { normalizeConjugation, type Conjugation } from './conjugation-format';
import { getUid } from './storage';

export type { Conjugation, ConjugationSections } from './conjugation-format';

export const BASE_URL = 'https://bale-german-dictionary-bot-git-no-gemini-test-mostafas-projects-1456f4e7.vercel.app'; // TEST BRANCH: backend without Gemini

// ---------- منبع فارسی و Duden — فیلدهای اختیاری سرور (v13) ----------
export type FaSrcExample = { de: string; fa: string | null };
export type FaSrcPhrase = { de: string; fa: string | null; example: FaSrcExample | null };
export type FaSrcSense = {
  id: string;
  /** معادل فارسی اصلیِ این معنی */
  fa: string;
  /** معادل‌های دیگر */
  faAlt?: string[];
  synonyms?: string[];
  antonyms?: string[];
  examples?: FaSrcExample[];
  phrases?: FaSrcPhrase[];
  usage?: { title: string; text: string | null } | null;
};
export type FaSrcEntry = {
  headword: string;
  article: string | null;
  wordType: string | null;
  posFa: string | null;
  gender?: string | null;
  plural?: string | null;
  genitive?: string | null;
  ipa?: string | null;
  government?: string | null;
  /** مثل «mit Dativ» */
  rektion?: string | null;
  verb?: { past: string | null; perfect: string | null; auxiliary: string | null } | null;
  comparative?: string | null;
  superlative?: string | null;
  attrs?: string[];
  senses: FaSrcSense[];
};
export type FaSrc = { url?: string | null; entries: FaSrcEntry[] };

/** معنی آلمانی (Duden یا Bedeutungen ویکی‌واژه) با فارسیِ اختیاری */
export type DictSense = {
  homograph?: number;
  id?: string;
  wortart?: string | null;
  de: string;
  usage?: string | null;
  grammar?: string | null;
  examples?: string[];
  fa?: string | null;
  faGloss?: string | null;
};

export type Entry = {
  word: string;
  type: string | null;
  article: string | null;
  plural: string | null;
  pluralFull: string;
  persian: string | null;
  english: string | null;
  ipa: string | null;
  definitions: string[];
  examples: string[];
  synonyms: string[];
  antonyms: string[];
  dwdsExamples: string[];
  collocations: string[];
  imageUrl: string | null;
  speak: string;
  /** سطح CEFR از فهرست‌های Goethe/DWDS (فقط A1 تا B1)، از دیکشنری محلی */
  cefr?: string | null;
  /** کلاس بسامد DWDS، از دیکشنری محلی */
  frequency?: number | null;
  /** مثال‌های واقعی آلمانی–فارسی از Tatoeba */
  tatoebaExamples?: { de: string; fa: string }[];
  /** مدخل موقتِ ساخته‌شده از دیکشنری محلی، پیش از رسیدن داده‌ی سرور */
  local?: boolean;
  /** اگر جست‌وجو صورت صرف‌شده/تصریف‌شده بوده، شکل پایه و نقش دستوری آن */
  formOf?: { form: string; base: string; grammar: string } | null;
  /** فعل انعکاسی با sich، مثل sich fühlen */
  reflexive?: boolean;
  /** مدخل اصلیِ هم‌ریشه با حرف بزرگ، وقتی صورت کوچک به شکل پایه رسیده است */
  also?: { word: string; type: string; article: string | null; persian: string } | null;
  /** شکل اسمیِ فعل وقتی به‌عنوان اسم هم به کار می‌رود (مثلاً essen ← das Essen) */
  nounForm?: {
    word: string;
    article: string | null;
    persian: string | null;
    definitions?: string[];
    examples?: { de: string }[];
  } | null;
  /** معنی‌به‌معنیِ آلمانی (Duden/ویکی‌واژه) با فارسیِ اختیاری */
  senses?: DictSense[];
  /** حالتِ همراه، مثل «mit Dativ» */
  rektion?: string | null;
  /** منبع تعریف آلمانی: duden | wiktionary */
  source?: string | null;
  meaningSource?: string | null;
  /** منبع معنی فارسی: faSrc | gemini | wiktionary | override | fallback */
  faSource?: string | null;
  /** معانی فارسیِ انسانیِ منبع فارسی؛ وقتی نیست، نمایش قبلی */
  faSrc?: FaSrc | null;
};

export type CardEntry = {
  word: string;
  type: string | null;
  article: string | null;
  plural: string | null;
  persian: string | null;
  english: string | null;
  imageUrl: string | null;
  speak: string;
  example?: string | null;
  /** سرور کل مدخل را ذخیره می‌کند؛ کارت‌های تازه این‌ها را هم دارند */
  faSrc?: FaSrc | null;
  rektion?: string | null;
};

export type LeitnerCard = {
  id: string;
  word: string;
  box: number;
  baseDays: number;
  createdAt: number;
  nextReviewAt: number;
  entry: CardEntry;
};

async function call(path: string, init?: RequestInit) {
  // اگر سرور فیلتر یا کند بود، بی‌نهایت منتظر نمانیم (GET: ۱۲ ثانیه، بقیه: ۳۰ ثانیه)
  const ctrl = new AbortController();
  const ms = !init?.method || init.method === 'GET' ? 12000 : 30000;
  const timer = setTimeout(() => ctrl.abort(), ms);
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      ...init,
    });
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function lookupGerman(q: string, fast = true) {
  const suffix = fast ? '&fast=1' : '';
  return call(`/api/app?action=lookup&dir=de&q=${encodeURIComponent(q)}${suffix}`) as Promise<
    { ok: boolean; found: boolean; entry?: Entry; word: string }
  >;
}

export async function lookupPersian(q: string, fast = true) {
  const suffix = fast ? '&fast=1' : '';
  return call(`/api/app?action=lookup&dir=fa&q=${encodeURIComponent(q)}${suffix}`) as Promise<{
    ok: boolean;
    found: boolean;
    word: string;
    equivalents: { de: string; entry: Entry | null }[];
  }>;
}

export type LevelExample = { de: string; fa: string };

/** صرف کامل یک فعل (از صفحه‌ی Flexion ویکی‌واژه در سرور).
 *  روی هر خطایی {ok:false, conjugation:null} برمی‌گرداند تا صفحه خراب نشود. */
export async function getConjugation(
  word: string,
): Promise<{ ok: boolean; conjugation: Conjugation | null }> {
  try {
    const r = (await call(`/api/app?action=conjugation&word=${encodeURIComponent(word)}`)) as {
      ok: boolean;
      conjugation?: unknown;
    };
    if (!r.ok) return { ok: false, conjugation: null };
    const c = normalizeConjugation(r.conjugation);
    return c ? { ok: true, conjugation: c } : { ok: false, conjugation: null };
  } catch {
    return { ok: false, conjugation: null };
  }
}

/** مثال‌های سطح‌بندی‌شده برای یک کلمه (ساخته‌ی Gemini در سرور).
 *  روی هر خطایی {ok:false, examples:[]} برمی‌گرداند تا صفحه خراب نشود. */
export async function fetchLevelExamples(
  word: string,
  level: string,
  count: number,
): Promise<{ ok: boolean; examples: LevelExample[] }> {
  try {
    const r = (await call(
      `/api/app?action=examples&word=${encodeURIComponent(word)}&level=${level}&count=${count}`,
    )) as { ok: boolean; examples?: LevelExample[] };
    if (!r.ok || !Array.isArray(r.examples)) return { ok: false, examples: [] };
    return { ok: true, examples: r.examples.filter((e) => e && typeof e.de === 'string' && e.de.trim()) };
  } catch {
    return { ok: false, examples: [] };
  }
}

export async function translate(text: string) {
  return call('/api/app?action=translate', {
    method: 'POST',
    body: JSON.stringify({ text }),
  }) as Promise<{ ok: boolean; failed: boolean; text: string; from: string; to: string }>;
}

export const ttsUrl = (text: string, slow = false) =>
  `${BASE_URL}/api/tts?t=${encodeURIComponent(text)}&raw=1&s=${slow ? 1 : 0}`;

export async function leitnerList() {
  const uid = await getUid();
  return call(`/api/app?action=leitner.list&uid=${uid}`) as Promise<{ ok: boolean; cards: LeitnerCard[] }>;
}

export async function leitnerDue() {
  const uid = await getUid();
  return call(`/api/app?action=leitner.due&uid=${uid}`) as Promise<{ ok: boolean; cards: LeitnerCard[] }>;
}

export async function leitnerAdd(entry: Entry, baseDays: 1 | 3 | 7) {
  const uid = await getUid();
  // سرور برای کارت، تصویر را در فیلد image می‌خواند
  const stored = { ...entry, image: entry.imageUrl };
  return call('/api/app?action=leitner.add', {
    method: 'POST',
    body: JSON.stringify({ uid, entry: stored, baseDays }),
  }) as Promise<{ ok: boolean; card: LeitnerCard }>;
}

export async function leitnerReview(cardId: string, known: boolean) {
  const uid = await getUid();
  return call('/api/app?action=leitner.review', {
    method: 'POST',
    body: JSON.stringify({ uid, cardId, known }),
  }) as Promise<{ ok: boolean; card: LeitnerCard | null }>;
}

export async function leitnerRemove(cardId: string) {
  const uid = await getUid();
  return call('/api/app?action=leitner.remove', {
    method: 'POST',
    body: JSON.stringify({ uid, cardId }),
  }) as Promise<{ ok: boolean }>;
}

// ---------- گزارش «معنی اشتباهه» ----------
export type SenseReport = {
  key: string;
  word: string;
  index: number;
  fa?: string;
  de?: string;
  notes?: string[];
  count: number;
  firstTs: number;
  lastTs: number;
  status: 'new' | 'fixed' | 'ignored';
};

/** گزارش یک معنی اشتباه به سرور (کلید = کلمه + شماره‌ی معنی) */
export async function reportSense(r: { word: string; index: number; fa: string; de?: string; note?: string }) {
  return call('/api/app?action=report', { method: 'POST', body: JSON.stringify(r) }) as Promise<{
    ok: boolean;
    count: number;
  }>;
}

/** فهرست گزارش‌ها برای پنل بازبینی (با توکن) */
export async function listReports(token: string, status?: SenseReport['status']) {
  const s = status ? `&status=${status}` : '';
  return call(`/api/app?action=reports&token=${encodeURIComponent(token)}${s}`) as Promise<{
    ok: boolean;
    reports: SenseReport[];
  }>;
}

export async function setReportStatus(token: string, key: string, status: SenseReport['status']) {
  return call('/api/app?action=report.status', {
    method: 'POST',
    body: JSON.stringify({ token, key, status }),
  }) as Promise<{ ok: boolean }>;
}
