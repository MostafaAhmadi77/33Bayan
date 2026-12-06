// معانی فارسیِ منبع فارسی (fa-source، از سرور v13) — معنی‌به‌معنی:
// شماره، معادل فارسیِ اصلی (درشت)، معادل‌های دیگر، Rektion، مترادف/متضاد،
// و برای هر معنی ۱ تا ۲ مثال آلمانی با ترجمه‌ی فارسی‌اش.
// به‌علاوه‌ی بخش تاشوی «تعریف آلمانی (Duden)» برای معنی‌های آلمانی سرور.
// هم‌سبک با SensesView (همان دایره‌ی شماره، چیپ‌ها و جعبه‌ی مثال).
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { FaSrc, FaSrcEntry, FaSrcSense, DictSense } from '@/lib/api';
import { useAppTheme } from '@/lib/theme-context';

import { ReportButton } from './report-button';
import { TappableSentence } from './tappable-sentence';

type ThemeColors = ReturnType<typeof useAppTheme>['colors'];
type Styles = ReturnType<typeof makeStyles>;

/** چند معنی اول همیشه باز؛ بقیه با «alle … Bedeutungen» */
const SHOW = 6;
/** حداکثر مثال برای هر معنی */
const MAX_EX = 2;

const POS_DE: Record<string, string> = {
  Substantiv: 'Substantiv',
  Verb: 'Verb',
  Adjektiv: 'Adjektiv',
  Adverb: 'Adverb',
};

/** معنی‌های قابل نمایش منبع فارسی (با فارسی)؛ اگر داده خراب بود، آرایه‌ی خالی */
export function faSrcEntries(faSrc: FaSrc | null | undefined): FaSrcEntry[] {
  if (!faSrc || !Array.isArray(faSrc.entries)) return [];
  return faSrc.entries
    .map((e) => ({
      ...e,
      senses: Array.isArray(e?.senses) ? e.senses.filter((s) => s && typeof s.fa === 'string' && s.fa.trim()) : [],
    }))
    .filter((e) => e.senses.length > 0);
}

/** متن داخل پرانتز جزو کلمه‌ی مترادف نیست */
function cleanChip(s: string): string {
  return s.replace(/\([^)]*\)/g, '').trim();
}

/** مثال‌ها: اول آن‌هایی که ترجمه‌ی فارسی دارند و کوتاه‌ترند */
function pickExamples(s: FaSrcSense) {
  const all = (Array.isArray(s.examples) ? s.examples : []).filter((x) => x && typeof x.de === 'string' && x.de.trim());
  const withFa = all.filter((x) => x.fa);
  return (withFa.length ? withFa : all).slice(0, MAX_EX);
}

function SenseRow({
  word,
  sense,
  index,
  first,
  onWord,
  styles,
}: {
  word: string;
  sense: FaSrcSense;
  /** شماره‌ی تختِ معنی (از ۰) — کلید گزارش «معنی اشتباهه» */
  index: number;
  first: boolean;
  onWord?: (w: string) => void;
  styles: Styles;
}) {
  const { colors } = useAppTheme();
  const [showUsage, setShowUsage] = useState(false);
  const alts = (Array.isArray(sense.faAlt) ? sense.faAlt : []).filter(Boolean);
  const syn = (Array.isArray(sense.synonyms) ? sense.synonyms : []).filter(Boolean).slice(0, 5);
  const ant = (Array.isArray(sense.antonyms) ? sense.antonyms : []).filter(Boolean).slice(0, 4);
  const examples = pickExamples(sense);
  const usage = sense.usage?.text ? sense.usage : null;
  const tapWord = (w: string) => {
    const c = cleanChip(w);
    if (c && onWord) onWord(c);
  };

  return (
    <View style={[styles.row, first && styles.rowFirst]}>
      <View style={styles.headRow}>
        <View style={styles.num}>
          <Text style={styles.numText}>{index + 1}</Text>
        </View>
        <Text style={styles.fa} selectable>
          {sense.fa}
        </Text>
        <ReportButton word={word} index={index} fa={sense.fa} de={examples[0]?.de} />
      </View>

      {alts.length ? (
        <Text style={styles.alt} selectable>
          همچنین: {alts.join('، ')}
        </Text>
      ) : null}

      {syn.length || ant.length ? (
        <View style={styles.tags}>
          {syn.map((w, i) => (
            <Pressable key={`s${i}`} onPress={() => tapWord(w)}>
              <Text style={styles.tag}>≈ {w}</Text>
            </Pressable>
          ))}
          {ant.map((w, i) => (
            <Pressable key={`a${i}`} onPress={() => tapWord(w)}>
              <Text style={[styles.tag, styles.tagAnt]}>≠ {w}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {examples.length ? (
        <View style={styles.box}>
          {examples.map((ex, i) => (
            <View key={i} style={[styles.exBox, i > 0 && styles.exSep]}>
              {onWord ? (
                <TappableSentence text={ex.de} onWord={onWord} style={styles.ex} wordColor={colors.ink} bullet={false} />
              ) : (
                <Text style={styles.ex} selectable>
                  {ex.de}
                </Text>
              )}
              {ex.fa ? (
                <Text style={styles.exf} selectable>
                  {ex.fa}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}

      {usage ? (
        <View>
          <Pressable onPress={() => setShowUsage((v) => !v)} hitSlop={6}>
            <Text style={styles.usageToggle}>{showUsage ? '▾' : '◂'} نکته‌ی کاربرد</Text>
          </Pressable>
          {showUsage ? (
            <Text style={styles.usage} selectable>
              {usage.text}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export function FaSrcSensesView({
  word,
  faSrc,
  rektion,
  onWord,
}: {
  word: string;
  faSrc: FaSrc;
  /** Rektion کلیِ مدخل (روی سرخط نشان داده می‌شود؛ اینجا فقط اگر با مدخل منبع فارسی فرق داشت) */
  rektion?: string | null;
  onWord?: (w: string) => void;
}) {
  const { colors } = useAppTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const entries = useMemo(() => faSrcEntries(faSrc), [faSrc]);
  const [all, setAll] = useState(false);

  // شماره‌ی تختِ اولین معنیِ هر مدخل (شماره‌گذاری پیوسته بین مدخل‌ها)
  const starts = entries.map((_, ei) => entries.slice(0, ei).reduce((n, e) => n + e.senses.length, 0));
  const total = entries.reduce((n, e) => n + e.senses.length, 0);
  if (!total) return null;
  const multi = entries.length > 1;

  return (
    <View>
      <View style={styles.ltr}>
        <Text style={styles.title}>
          Bedeutungen <Text style={styles.count}>({total})</Text>
        </Text>
      </View>

      {entries.map((e, ei) => {
        const start = starts[ei];
        const visible = all ? e.senses : e.senses.slice(0, Math.max(0, SHOW - start));
        if (!visible.length) return null;
        const showRektion = !!e.rektion && (multi || e.rektion !== rektion);
        return (
          <View key={ei} style={ei > 0 && styles.entryGap}>
            {multi || showRektion ? (
              <View style={styles.entryHead}>
                {multi ? (
                  <Text style={styles.posChip}>
                    {e.article && e.wordType === 'Substantiv' ? `${e.article} ` : ''}
                    {e.headword}
                    {e.wordType ? ` · ${POS_DE[e.wordType] ?? e.wordType}` : ''}
                  </Text>
                ) : null}
                {showRektion ? <Text style={[styles.posChip, styles.rektionChip]}>{e.rektion}</Text> : null}
              </View>
            ) : null}
            {visible.map((s, si) => (
              <SenseRow
                key={`${ei}-${si}`}
                word={word}
                sense={s}
                index={start + si}
                first={si === 0 && !(multi || showRektion)}
                onWord={onWord}
                styles={styles}
              />
            ))}
          </View>
        );
      })}

      {total > SHOW ? (
        <Pressable onPress={() => setAll((v) => !v)} style={styles.ltr}>
          <Text style={styles.more}>{all ? 'weniger' : `alle ${total} Bedeutungen`}</Text>
        </Pressable>
      ) : null}
      <Text style={styles.sourceNote}>معادل‌های فارسی از دیکشنری منبع فارسی (fa-source)</Text>
    </View>
  );
}

/** بخش تاشوی «تعریف آلمانی (Duden)» — معنی‌های آلمانیِ سرور، با فارسی اگر بود */
export function DudenSensesSection({
  senses,
  source,
  onWord,
}: {
  senses: DictSense[];
  source?: string | null;
  onWord?: (w: string) => void;
}) {
  const { colors } = useAppTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [open, setOpen] = useState(false);
  const list = senses.filter((s) => s && typeof s.de === 'string' && s.de.trim());
  if (!list.length) return null;
  const label = source === 'duden' ? 'Duden' : source === 'wiktionary' ? 'Wiktionary' : 'Duden';

  return (
    <View>
      <Pressable onPress={() => setOpen((v) => !v)} style={styles.collapseHead} hitSlop={6}>
        <Text style={styles.collapseTitle}>
          تعریف آلمانی ({label}) <Text style={styles.count}>({list.length})</Text>
        </Text>
        <Text style={styles.collapseIcon}>{open ? '▾' : '◂'}</Text>
      </Pressable>
      {open
        ? list.map((s, i) => (
            <View key={i} style={[styles.row, i === 0 && styles.rowFirst]}>
              <View style={styles.headRow}>
                <View style={[styles.num, styles.numSoft]}>
                  <Text style={styles.numSoftText}>{i + 1}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  {onWord ? (
                    <TappableSentence text={s.de} onWord={onWord} style={styles.de} wordColor={colors.ink} bullet={false} />
                  ) : (
                    <Text style={styles.de} selectable>
                      {s.de}
                    </Text>
                  )}
                </View>
              </View>
              {s.usage || s.grammar ? (
                <View style={styles.tags}>
                  {s.usage ? <Text style={[styles.tag, styles.tagReg]}>{s.usage}</Text> : null}
                  {s.grammar ? <Text style={styles.tag}>{s.grammar}</Text> : null}
                </View>
              ) : null}
              {s.fa ? (
                <Text style={styles.deFa} selectable>
                  {s.fa}
                  {s.faGloss ? ` (${s.faGloss})` : ''}
                </Text>
              ) : null}
              {Array.isArray(s.examples) && s.examples[0] ? (
                <Text style={styles.deEx} selectable>
                  „{s.examples[0]}“
                </Text>
              ) : null}
            </View>
          ))
        : null}
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    ltr: { direction: 'ltr' },
    title: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.primaryDeep,
      textAlign: 'left',
      writingDirection: 'ltr',
      marginBottom: 8,
    },
    count: { color: colors.secondary, fontWeight: '600' },
    entryGap: { marginTop: 10 },
    entryHead: { direction: 'ltr', flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 2 },
    posChip: {
      backgroundColor: colors.chipTint,
      color: colors.chipTintText,
      paddingHorizontal: 10,
      paddingVertical: 3,
      borderRadius: 999,
      fontSize: 12.5,
      fontWeight: '700',
      overflow: 'hidden',
      writingDirection: 'ltr',
    },
    rektionChip: { backgroundColor: colors.primary, color: '#fff' },
    row: {
      paddingTop: 14,
      paddingBottom: 6,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
    },
    rowFirst: { borderTopWidth: 0, paddingTop: 8 },
    headRow: { direction: 'ltr', flexDirection: 'row', alignItems: 'center', gap: 10 },
    num: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    numText: { color: '#fff', fontWeight: '800', fontSize: 14 },
    numSoft: { backgroundColor: colors.chipTint, width: 24, height: 24, borderRadius: 12 },
    numSoftText: { color: colors.chipTintText, fontWeight: '800', fontSize: 12 },
    fa: { flex: 1, fontSize: 18, fontWeight: '800', color: colors.ink, lineHeight: 28, writingDirection: 'rtl', textAlign: 'left' },
    alt: {
      fontSize: 13.5,
      color: colors.secondary,
      marginTop: 2,
      marginLeft: 38,
      lineHeight: 21,
      writingDirection: 'rtl',
      textAlign: 'left',
    },
    tags: { direction: 'ltr', flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6, marginLeft: 38 },
    tag: {
      backgroundColor: colors.chipTint,
      color: colors.chipTintText,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 999,
      fontSize: 12,
      overflow: 'hidden',
      writingDirection: 'ltr',
    },
    tagAnt: { backgroundColor: colors.soft, color: colors.secondary },
    tagReg: { backgroundColor: colors.chipGreen, color: colors.chipGreenText },
    box: {
      direction: 'ltr',
      marginTop: 8,
      marginLeft: 38,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      overflow: 'hidden',
    },
    exBox: { paddingHorizontal: 10, paddingVertical: 8 },
    exSep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
    ex: { fontSize: 14, lineHeight: 21, color: colors.ink, writingDirection: 'ltr', textAlign: 'left' },
    exf: { fontSize: 13, color: colors.secondary, marginTop: 3, lineHeight: 20, writingDirection: 'rtl', textAlign: 'right' },
    usageToggle: { fontSize: 12.5, color: colors.primary, fontWeight: '700', marginTop: 6, marginLeft: 38, textAlign: 'left' },
    usage: {
      fontSize: 13,
      lineHeight: 21,
      color: colors.secondary,
      marginTop: 4,
      marginLeft: 38,
      writingDirection: 'rtl',
      textAlign: 'right',
    },
    more: { color: colors.primary, fontWeight: '700', marginTop: 8, textAlign: 'left' },
    sourceNote: { fontSize: 11, color: colors.secondary, marginTop: 8 },
    collapseHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      paddingVertical: 2,
    },
    collapseTitle: { fontSize: 15, fontWeight: '800', color: colors.primaryDeep },
    collapseIcon: { fontSize: 14, color: colors.secondary },
    de: { fontSize: 14.5, lineHeight: 22, color: colors.ink, writingDirection: 'ltr', textAlign: 'left' },
    deFa: {
      fontSize: 13.5,
      lineHeight: 21,
      color: colors.primaryDeep,
      marginTop: 4,
      marginLeft: 34,
      writingDirection: 'rtl',
      textAlign: 'right',
    },
    deEx: { fontSize: 13, lineHeight: 20, color: colors.secondary, marginTop: 3, marginLeft: 34, writingDirection: 'ltr', textAlign: 'left', fontStyle: 'italic' },
  });
}
