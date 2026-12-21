// نمایش کامل یک مدخل دیکشنری — طراحی ۲۸ نوامبر ۲۰۲۶ (یادداشت‌های کاربر):
// بدون عکس؛ کلمه و تلفظ نوشتاری سمت چپ، زیرش «Aussprache» و «Konjugation»،
// برچسب‌ها و عنوان‌ها آلمانی و چپ‌چین، صورت‌های اصلی فعل، و فهرست معنی‌به‌معنی.
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { fetchLevelExamples, getConjugation, type Entry, type LevelExample } from '@/lib/api';
import { useDataVersion } from '@/lib/data-store';
import { lookupSenses } from '@/lib/senses';
import {
  getExampleCount,
  getExampleLevel,
  type ExampleLevel,
} from '@/lib/storage';
import { useAppTheme } from '@/lib/theme-context';

import { FaSrcSensesView, DudenSensesSection, faSrcEntries } from './fa-senses';
import { SensesView } from './senses-view';
import { SpeakButtons } from './speak-button';
import { TappableSentence } from './tappable-sentence';
import { TranslatableText } from './translatable-text';
import { WordPopup } from './word-popup';

type ThemeColors = ReturnType<typeof useAppTheme>['colors'];
type Styles = ReturnType<typeof makeStyles>;

const TYPE_FA: Record<string, string> = {
  Substantiv: 'اسم',
  Verb: 'فعل',
  Adjektiv: 'صفت',
  Adverb: 'قید',
  Pronomen: 'ضمیر',
  'Präposition': 'حرف اضافه',
  Konjunktion: 'حرف ربط',
  Interjektion: 'صوت',
  Artikel: 'حرف تعریف',
};

/** کلمه‌ی سرخط (entry.speak) خودش آرتیکل را دارد («der Baum»)؛ برای رنگِ
    بنفشِ آرتیکل روی هیرو، همان رشته را دو تکه می‌کنیم — بدون تکرار.
    اگر speak با آرتیکل شروع نشد (مثلاً مدخل موقتِ محلی)، یک‌تکه برمی‌گردد. */
function splitHeadword(entry: Entry): { article: string | null; rest: string } {
  if (entry.article && entry.speak.startsWith(entry.article + ' ')) {
    return { article: entry.article, rest: entry.speak.slice(entry.article.length + 1) };
  }
  return { article: null, rest: entry.speak };
}

function Section({ title, children, styles }: { title: string; children: React.ReactNode; styles: Styles }) {
  return (
    <View style={styles.section}>
      <View style={styles.ltr}>
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

/** متن داخل پرانتزِ چیپ‌های مترادف/متضاد (مثل برچسب سبک) جزو خود کلمه نیست */
function cleanChip(s: string): string {
  return s.replace(/\([^)]*\)/g, '').replace(/（[^）]*）/g, '').trim();
}

export function EntryView({
  entry,
  onAdd,
  onLookupWord,
  loadingFull,
  onRetry,
}: {
  entry: Entry;
  onAdd?: (baseDays: 1 | 3 | 7) => Promise<void>;
  onLookupWord?: (word: string) => void;
  /** جست‌وجوی سرور برای تکمیل مدخل موقت هنوز در جریان است */
  loadingFull?: boolean;
  /** تلاش دوباره برای آوردن معنی کاملِ مدخل موقت */
  onRetry?: () => void;
}) {
  const { colors, isDark } = useAppTheme();
  const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);
  const [interval, setInterval] = useState<1 | 3 | 7>(1);
  const [added, setAdded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [popupWord, setPopupWord] = useState<string | null>(null);
  const dv = useDataVersion();
  const hasSenses = useMemo(() => lookupSenses(entry.word).length > 0, [entry.word, dv]);
  // معانی فارسیِ منبع فارسی (سرور v13)؛ وقتی نیست، همان نمایش قبلی (معنی‌های محلی / Definitionen)
  const hasFaSrc = useMemo(() => faSrcEntries(entry.faSrc).length > 0, [entry.faSrc]);
  const dudenSenses = useMemo(
    () => (Array.isArray(entry.senses) ? entry.senses.filter((s) => s && typeof s.de === 'string' && s.de.trim()) : []),
    [entry.senses],
  );

  // صورت‌های اصلی فعل (Präteritum، Perfekt، Hilfsverb) از همان صرف سرور
  const [forms, setForms] = useState<{ praet?: string; perfekt?: string; aux?: string } | null>(null);
  useEffect(() => {
    let cancelled = false;
    setForms(null);
    if (entry.type !== 'Verb' || entry.local) return;
    getConjugation(entry.word).then((r) => {
      if (cancelled || !r.conjugation) return;
      const c = r.conjugation;
      const p2 = c.sections.infinitive.partizip2;
      setForms({
        praet: c.sections.indikativ.praeteritum[2] || undefined,
        perfekt: p2 ? `${c.aux === 'sein' ? 'ist' : 'hat'} ${p2}` : c.sections.indikativ.perfekt[2] || undefined,
        aux: c.aux ?? undefined,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [entry]);

  // ---- مثال‌ها: تعداد و سطح از پروفایل می‌آید ----
  const [exCount, setExCount] = useState(2);
  const [exLevel, setExLevel] = useState<ExampleLevel>('B1');
  const [generated, setGenerated] = useState<LevelExample[]>([]);
  const [topping, setTopping] = useState(false);

  // همه‌ی مثال‌های دیکشنری + DWDS + Tatoeba، بدون تکرار.
  // مثال‌های Tatoeba ترجمه‌ی فارسی آماده دارند.
  const pool = useMemo(() => {
    const seen = new Set<string>();
    const items: { de: string; fa?: string; tatoeba?: boolean }[] = [
      ...entry.examples.map((de) => ({ de: de.trim() })),
      ...entry.dwdsExamples.map((de) => ({ de: de.trim() })),
      ...(entry.tatoebaExamples ?? []).map((x) => ({ de: x.de.trim(), fa: x.fa, tatoeba: true })),
    ];
    return items.filter((x) => {
      if (!x.de || seen.has(x.de)) return false;
      seen.add(x.de);
      return true;
    });
  }, [entry]);

  // مثال‌های دیکشنری وقتی گروه اصلی‌اند تا سقف تعداد خواسته‌شده نشان داده
  // می‌شوند؛ وقتی مثال‌های ساخته‌شده آمدند، فقط تا ۲ تای اول‌شان زیر آن‌ها می‌آیند.
  const dictShown = generated.length ? pool.slice(0, 2) : pool.slice(0, exCount);

  // با هر مدخل تازه: تنظیمات (تعداد و سطح) را بخوان و همیشه به تعداد
  // خواسته‌شده، در سطح کاربر، مثال بساز — نه فقط وقتی مثال‌های دیکشنری کم است.
  // برای مدخلِ موقتِ محلی (entry.local) چیزی ساخته نمی‌شود: مدخل هنوز داده‌ی
  // سرور ندارد و مثالِ ساخته‌شده روی آن غلط از آب درمی‌آید؛ وقتی مدخل واقعی
  // رسید، افکت با آبجکت تازه‌ی entry دوباره اجرا می‌شود.
  useEffect(() => {
    let cancelled = false;
    setGenerated([]);
    setTopping(false);
    (async () => {
      const [count, level] = await Promise.all([
        getExampleCount().catch(() => 2),
        getExampleLevel().catch((): ExampleLevel => 'B1'),
      ]);
      if (cancelled) return;
      setExCount(count);
      setExLevel(level);
      if (entry.local) return;
      setTopping(true);
      const r = await fetchLevelExamples(entry.word, level, count);
      if (cancelled) return;
      setTopping(false);
      if (r.ok && r.examples.length) setGenerated(r.examples.slice(0, count));
    })();
    return () => {
      cancelled = true;
    };
  }, [entry, pool]);

  const openWord = (w: string) => setPopupWord(w);

  const add = async () => {
    if (!onAdd || busy) return;
    setBusy(true);
    try {
      await onAdd(interval);
      setAdded(true);
    } finally {
      setBusy(false);
    }
  };

  const { article: heroArticle, rest: heroRest } = splitHeadword(entry);
  const alsoTypeLabel =
    entry.also?.type === 'Substantiv' ? 'اسم' : entry.also?.type === 'Verb' ? 'فعل' : entry.also?.type;

  const openConjugation = () =>
    router.push({
      pathname: '/conjugation',
      params: { word: entry.word, persian: entry.persian ?? '', ipa: entry.ipa ?? '' },
    });

  return (
    <View>
      {/* سرخط: کلمه، تلفظ نوشتاری، دکمه‌های تلفظ و صرف، برچسب‌ها — همه چپ‌چین */}
      <View style={[styles.glass, styles.ltr]}>
        <Text style={styles.word} selectable>
          {heroArticle ? <Text style={styles.article}>{heroArticle} </Text> : null}
          {heroRest}
        </Text>
        {entry.ipa ? <Text style={styles.ipa}>/{entry.ipa}/</Text> : null}

        <View style={styles.actions}>
          <SpeakButtons text={entry.speak} label="🔊 Aussprache" primary />
          {entry.type === 'Verb' ? (
            <Pressable onPress={openConjugation} style={styles.conjBtn}>
              <Text style={styles.conjBtnText}>Konjugation ›</Text>
            </Pressable>
          ) : null}
        </View>

        {entry.type || entry.reflexive || entry.plural || entry.rektion ? (
          <View style={styles.chips}>
            {entry.type ? <Text style={styles.chip}>{entry.type}</Text> : null}
            {entry.rektion ? <Text style={[styles.chip, styles.chipActive]}>{entry.rektion}</Text> : null}
            {entry.reflexive ? <Text style={[styles.chip, styles.chipGreen]}>reflexives Verb</Text> : null}
            {entry.plural ? <Text style={[styles.chip, styles.chipGreen]}>Plural: {entry.pluralFull}</Text> : null}
          </View>
        ) : null}

        {forms && (forms.praet || forms.perfekt || forms.aux) ? (
          <Text style={styles.forms} selectable>
            {forms.praet ? (
              <>
                <Text style={styles.formsLabel}>Präteritum: </Text>
                {forms.praet}
                {'   '}
              </>
            ) : null}
            {forms.perfekt ? (
              <>
                <Text style={styles.formsLabel}>Perfekt: </Text>
                {forms.perfekt}
                {'   '}
              </>
            ) : null}
            {forms.aux ? (
              <>
                <Text style={styles.formsLabel}>Hilfsverb: </Text>
                {forms.aux}
              </>
            ) : null}
          </Text>
        ) : null}

        {entry.synonyms.length ? (
          <View style={styles.relRow}>
            <Text style={styles.formsLabel}>Synonyme</Text>
            <View style={styles.chips}>
              {entry.synonyms.map((s, i) => (
                <Pressable
                  key={i}
                  onPress={() => {
                    const cleaned = cleanChip(s);
                    if (cleaned) setPopupWord(cleaned);
                  }}>
                  <Text style={[styles.chip, styles.chipLtr]}>{s}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {entry.antonyms.length ? (
          <View style={styles.relRow}>
            <Text style={styles.formsLabel}>Antonyme</Text>
            <View style={styles.chips}>
              {entry.antonyms.map((s, i) => (
                <Pressable
                  key={i}
                  onPress={() => {
                    const cleaned = cleanChip(s);
                    if (cleaned) setPopupWord(cleaned);
                  }}>
                  <Text style={[styles.chip, styles.chipLtr]}>{s}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {!hasSenses && !hasFaSrc && entry.persian ? <Text style={styles.persian}>{entry.persian}</Text> : null}

        {entry.formOf ? (
          <Text style={styles.formOfNote} selectable>
            «{entry.formOf.form}» صورتِ صرف‌شده‌ی «{entry.formOf.base}» است — {entry.formOf.grammar}
          </Text>
        ) : null}

        {entry.also ? (
          <Text style={styles.formOfNote} selectable>
            همچنین {alsoTypeLabel}: {entry.also.article ? `${entry.also.article} ` : ''}
            {entry.also.word}
            {entry.also.persian ? ` — ${entry.also.persian}` : ''}
          </Text>
        ) : null}
      </View>

      {hasFaSrc && entry.faSrc ? (
        <View style={styles.section}>
          <FaSrcSensesView word={entry.word} faSrc={entry.faSrc} rektion={entry.rektion} onWord={openWord} />
        </View>
      ) : hasSenses ? (
        <View style={styles.section}>
          <SensesView word={entry.word} />
        </View>
      ) : null}

      {/* مدخل موقتِ محلی: یا معنی کامل در راه است، یا نرسیده و تلاش دوباره می‌خواهد.
          برای مدخل واقعیِ سرور هیچ‌کدام از این دو ردیف نشان داده نمی‌شود. */}
      {entry.local && loadingFull ? (
        <View style={styles.toppingRow}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.toppingText}>⏳ در حال آوردن معنی کامل…</Text>
        </View>
      ) : null}
      {entry.local && !loadingFull && onRetry ? (
        <Pressable onPress={onRetry} style={styles.toppingRow}>
          <Text style={styles.toppingText}>⚠️ معنی کامل نرسید — برای تلاش دوباره بزن</Text>
        </Pressable>
      ) : null}

      {/* با منبع فارسی، تعریف‌های آلمانی در بخش تاشو می‌آیند (همان معنی‌های Duden با فارسیِ اختیاری) */}
      {hasFaSrc && dudenSenses.length ? (
        <View style={styles.section}>
          <DudenSensesSection senses={dudenSenses} source={entry.source} onWord={openWord} />
        </View>
      ) : entry.definitions.length ? (
        <Section title="Definitionen" styles={styles}>
          {entry.definitions.map((d, i) => (
            <TranslatableText key={i} text={d} number={i + 1} onWord={openWord} style={styles.line} />
          ))}
        </Section>
      ) : null}

      {/* مثال‌ها: گروه اصلی مثال‌های ساخته‌شده برای سطح و تعداد کاربر است؛
          زیر آن تا ۲ مثال از دیکشنری می‌آید. اگر ساخت مثال ناموفق بود،
          مثال‌های دیکشنری تا سقف تعداد خواسته‌شده نشان داده می‌شوند.
          همه با آیکون 🌐 ترجمه‌ی فارسی دارند. */}
      {generated.length + dictShown.length > 0 || topping ? (
        <Section title="Beispiele" styles={styles}>
          {generated.length ? (
            <>
              <View style={styles.ltr}>
                <Text style={styles.subHeader}>
                  Niveau {exLevel} · {exCount} Beispiele
                </Text>
              </View>
              {generated.map((g, i) => (
                <TranslatableText
                  key={`gen-${i}`}
                  text={g.de}
                  prefetchedPersian={g.fa}
                  onWord={openWord}
                  style={styles.line}
                />
              ))}
            </>
          ) : null}
          {dictShown.length ? (
            <>
              <View style={styles.ltr}>
                <Text style={styles.subHeader}>Aus dem Wörterbuch</Text>
              </View>
              {dictShown.map((x, i) => (
                <TranslatableText
                  key={`pool-${i}`}
                  text={x.de}
                  prefetchedPersian={x.fa}
                  onWord={openWord}
                  style={styles.line}
                />
              ))}
              {dictShown.some((x) => x.tatoeba) ? (
                <Text style={styles.sourceNote}>مثال‌های واقعی از Tatoeba (CC BY)</Text>
              ) : null}
            </>
          ) : null}
          {topping && generated.length + dictShown.length === 0 ? (
            <View style={styles.toppingRow}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={styles.toppingText}>✨ در حال ساخت مثال…</Text>
            </View>
          ) : null}
        </Section>
      ) : null}

      {onAdd ? (
        <View style={styles.addBox}>
          {added ? (
            <Text style={styles.addedText}>✅ به جعبه‌ی لایتنر اضافه شد</Text>
          ) : (
            <>
              <Text style={styles.addTitle}>📦 افزودن به لایتنر — مرور اول بعد از:</Text>
              <View style={styles.chips}>
                {([1, 3, 7] as const).map((d) => (
                  <Pressable key={d} onPress={() => setInterval(d)}>
                    <Text style={[styles.chip, interval === d && styles.chipActive]}>
                      {d === 1 ? 'هر روز' : d === 3 ? 'هر ۳ روز' : 'هر هفته'}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Pressable onPress={add} style={[styles.addBtn, busy && { opacity: 0.6 }]}>
                <Text style={styles.addBtnText}>{busy ? '…' : 'افزودن به لایتنر'}</Text>
              </Pressable>
            </>
          )}
        </View>
      ) : null}

      <WordPopup
        word={popupWord}
        onClose={() => setPopupWord(null)}
        onOpenFull={
          onLookupWord
            ? () => {
                const w = popupWord;
                setPopupWord(null);
                if (w) onLookupWord(w);
              }
            : undefined
        }
      />
    </View>
  );
}

function makeStyles(colors: ThemeColors, isDark: boolean) {
  // پایه‌ی کارت شیشه‌ای؛ در تم روشن سایه‌ی ملایم هم می‌گیرد، در تیره نه.
  const glassBase: ViewStyle = {
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderRadius: colors.radius,
    padding: 16,
    ...(isDark
      ? {}
      : {
          shadowColor: '#1E1B4B',
          shadowOpacity: 0.08,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 6 },
          elevation: 3,
        }),
  };

  return StyleSheet.create({
    ltr: { direction: 'ltr' },
    word: { fontSize: 32, fontWeight: '800', color: colors.ink, writingDirection: 'ltr', textAlign: 'left', lineHeight: 40 },
    article: { color: colors.primary },
    ipa: { fontSize: 16, color: colors.secondary, writingDirection: 'ltr', textAlign: 'left', marginTop: 2 },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12, marginBottom: 10 },
    conjBtn: {
      borderWidth: 1,
      borderColor: colors.primary,
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: 999,
    },
    conjBtnText: { color: colors.primaryDeep, fontSize: 13, fontWeight: '700' },
    forms: { fontSize: 13.5, lineHeight: 22, color: colors.ink, marginTop: 10, writingDirection: 'ltr', textAlign: 'left' },
    relRow: { marginTop: 10, gap: 6 },
  formsLabel: { color: colors.secondary },
    // کارت شیشه‌ایِ اصلی (چیپ‌ها + معنی فارسی)
    glass: { ...glassBase, marginTop: 14 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      backgroundColor: colors.chipTint,
      color: colors.chipTintText,
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: 999,
      fontSize: 13,
      overflow: 'hidden',
    },
    chipGreen: { backgroundColor: colors.chipGreen, color: colors.chipGreenText },
    chipLtr: { writingDirection: 'ltr' },
    chipActive: { backgroundColor: colors.primary, color: '#fff' },
    persian: { fontSize: 22, fontWeight: '800', color: colors.ink, marginTop: 12, writingDirection: 'rtl', textAlign: 'right' },
    formOfNote: { fontSize: 13, lineHeight: 20, color: colors.secondary, marginTop: 10, writingDirection: 'rtl', textAlign: 'right' },
    reflexiveRow: { flexDirection: 'row', marginTop: 10 },
    section: { ...glassBase, marginTop: 14 },
    sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.primaryDeep, marginBottom: 6, textAlign: 'left', writingDirection: 'ltr' },
    subHeader: { fontSize: 13, fontWeight: '700', color: colors.secondary, marginTop: 6, marginBottom: 2, textAlign: 'left', writingDirection: 'ltr' },
    sourceNote: { fontSize: 11, color: colors.secondary, marginTop: 4 },
    toppingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
    toppingText: { fontSize: 13, color: colors.secondary },
    line: { fontSize: 15, lineHeight: 24, color: colors.ink },
    addBox: { ...glassBase, marginTop: 14 },
    addTitle: { fontSize: 14, fontWeight: '700', color: colors.ink, marginBottom: 8 },
    addBtn: {
      backgroundColor: colors.primary,
      borderRadius: 14,
      paddingVertical: 12,
      alignItems: 'center',
      marginTop: 12,
    },
    addBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
    addedText: { fontSize: 15, fontWeight: '700', color: colors.success, textAlign: 'center' },
  });
}
