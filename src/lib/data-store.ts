// داده‌های حجیم آفلاین (دیکشنری محلی، معانی، صورت‌ها، جمله‌های cloze) دیگر داخل باندل
// اصلی نیستند: با import() پویا و بعد از اولین رندر، در پس‌زمینه بار می‌شوند تا اپ فوری باز شود.
// تا قبل از آماده شدن، توابع جست‌وجو نتیجه‌ی خالی می‌دهند و useDataReady صفحه را بعدا رندر می‌کند.
import { useEffect, useState } from 'react';

export const store: {
  dict: Record<string, any>;
  forms: Record<string, string>;
  senses: Record<string, any[]>;
  cloze: any[];
  ready: boolean;
  dictLoaded: boolean;
  formsLoaded: boolean;
  version: number;
} = { dict: {}, forms: {}, senses: {}, cloze: [], ready: false, dictLoaded: false, formsLoaded: false, version: 0 };

const listeners = new Set<() => void>();
let loading: Promise<void> | null = null;

function emit() {
  store.version++;
  listeners.forEach((l) => l());
}

/** همه‌ی داده‌ها را موازی بار می‌کند؛ هر فایل که رسید، فورا قابل استفاده می‌شود. */
export function ensureData(): Promise<void> {
  if (loading) return loading;
  const def = (m: any) => (m && m.default) || m;
  loading = Promise.all([
    import('../../assets/data/de-forms.json').then((m) => { store.forms = def(m); store.formsLoaded = true; emit(); }),
    import('../../assets/data/de-fa-dict.json').then((m) => { store.dict = def(m); store.dictLoaded = true; emit(); }),
    import('../../assets/data/cloze-sentences.json').then((m) => { store.cloze = def(m); emit(); }),
    import('../../assets/data/de-senses.json').then((m) => { store.senses = def(m); emit(); }),
  ]).then(() => { store.ready = true; emit(); }, () => { loading = null; });
  return loading;
}

/** هر بار که بخشی از داده رسید، کامپوننت دوباره رندر می‌شود. مقدار برگشتی را در deps قرار دهید. */
export function useDataVersion(): number {
  const [v, setV] = useState(store.version);
  useEffect(() => {
    const l = () => setV(store.version);
    listeners.add(l);
    ensureData();
    if (v !== store.version) setV(store.version);
    return () => { listeners.delete(l); };
  }, []);
  return v;
}
