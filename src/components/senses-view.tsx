// فهرست معنی‌به‌معنی (طراحی ۲۸ نوامبر ۲۰۲۶، از روی یادداشت‌های کاربر):
// عنوان آلمانی «Bedeutungen»، شماره‌ی دایره‌ای، نوار معنی‌ها که هنگام اسکرول
// بالای صفحه می‌چسبد، و برای هر معنی: فرمول کاربرد + معنی فارسی روبه‌رویش + مثال.
import { useContext, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useDataVersion } from '@/lib/data-store';
import { lookupSenses, REG_DE, type Sense } from '@/lib/senses';
import { useAppTheme } from '@/lib/theme-context';

import { ReportButton } from './report-button';
import { ScreenScrollContext } from './screen';

type ThemeColors = ReturnType<typeof useAppTheme>['colors'];
type Styles = ReturnType<typeof makeStyles>;
const SHOW = 6;

/** عنوان کوتاه معنی برای نوار و سرخط: تکه‌ی اول تا اولین ویرگول */
export function shortFa(fa: string): string {
  return fa.split(/[،,؛;]/)[0].trim() || fa;
}

function circled(i: number): string {
  return i < 20 ? String.fromCharCode(0x2460 + i) : `${i + 1}.`;
}

type Measurable = { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void };

function ChipBar({
  senses,
  active,
  onPick,
  styles,
  sticky,
}: {
  senses: Sense[];
  active: number;
  onPick: (i: number) => void;
  styles: Styles;
  sticky?: boolean;
}) {
  return (
    <View style={sticky ? styles.stickyBar : styles.inlineBar}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {senses.map((s, i) => (
          <Pressable key={i} onPress={() => onPick(i)}>
            <Text style={[styles.chip, i === active && styles.chipActive]} numberOfLines={1}>
              {circled(i)} {shortFa(s.fa)}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

export function SensesView({ word }: { word: string }) {
  const { colors } = useAppTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const dv = useDataVersion();
  const senses = useMemo(() => lookupSenses(word), [word, dv]);
  const ctx = useContext(ScreenScrollContext);
  const [all, setAll] = useState(false);
  const [active, setActive] = useState(0);
  const [stuck, setStuck] = useState(false);
  const barRef = useRef<ComponentRef<typeof View>>(null);
  const senseRefs = useRef<(ComponentRef<typeof View> | null)[]>([]);
  const lastCheck = useRef(0);

  useEffect(() => {
    setAll(false);
    setActive(0);
  }, [word]);

  // هنگام اسکرول: آیا نوار درون‌خطی از بالای صفحه رد شده؟ کدام معنی الان بالاست؟
  useEffect(() => {
    if (!ctx || senses.length < 2) return;
    const check = () => {
      const now = Date.now();
      if (now - lastCheck.current < 90) return;
      lastCheck.current = now;
      const top = ctx.viewTop.current;
      (barRef.current as unknown as Measurable | null)?.measureInWindow((_x, y, _w, h) => {
        setStuck(y + h < top + 2);
      });
      const refs = senseRefs.current.filter(Boolean) as unknown as Measurable[];
      const ys: number[] = [];
      let left = refs.length;
      refs.forEach((r, i) =>
        r.measureInWindow((_x, y) => {
          ys[i] = y;
          left -= 1;
          if (left === 0) {
            let a = 0;
            ys.forEach((yy, j) => {
              if (yy <= top + 90) a = j;
            });
            setActive(a);
          }
        }),
      );
    };
    return ctx.subscribe(check);
  }, [ctx, senses.length]);

  const pick = (i: number) => {
    const go = () =>
      (senseRefs.current[i] as unknown as Measurable | null)?.measureInWindow((_x, y) => {
        if (!ctx) return;
        ctx.scrollTo(ctx.scrollY.current + y - ctx.viewTop.current - 64);
        setActive(i);
      });
    if (i >= SHOW && !all) {
      setAll(true);
      setTimeout(go, 60);
    } else go();
  };

  // نوار چسبان را به لایه‌ی بالای صفحه بده
  useEffect(() => {
    if (!ctx) return;
    ctx.setOverlay(
      stuck && senses.length > 1 ? (
        <ChipBar senses={senses} active={active} onPick={pick} styles={styles} sticky />
      ) : null,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx, stuck, active, senses, styles, all]);
  useEffect(() => () => ctx?.setOverlay(null), [ctx]);

  if (!senses.length) return null;
  const list = all ? senses : senses.slice(0, SHOW);
  return (
    <View>
      <View style={styles.ltr}>
        <Text style={styles.title}>
          Bedeutungen <Text style={styles.count}>({senses.length})</Text>
        </Text>
      </View>

      {senses.length > 1 ? (
        <View ref={barRef} collapsable={false}>
          <ChipBar senses={senses} active={-1} onPick={pick} styles={styles} />
        </View>
      ) : null}

      {list.map((s, i) => {
        const head = shortFa(s.fa);
        return (
          <View
            key={i}
            ref={(r) => {
              senseRefs.current[i] = r;
            }}
            collapsable={false}
            style={[styles.row, i === 0 && styles.rowFirst]}>
            <View style={styles.headRow}>
              <View style={styles.num}>
                <Text style={styles.numText}>{i + 1}</Text>
              </View>
              <Text style={styles.fa} selectable>
                {head}
              </Text>
              <ReportButton word={word} index={i} fa={s.fa} de={s.fr} />
            </View>

            <View style={styles.tags}>
              {s.r ? (
                <Text style={[styles.tag, styles.tagRefl]}>sich ({s.r === 'akk' ? 'Akk.' : 'Dat.'})</Text>
              ) : null}
              {s.p ? <Text style={styles.tag}>{s.p.replace('+', ' + ')}</Text> : null}
              {s.g ? <Text style={[styles.tag, styles.tagReg]}>{REG_DE[s.g] ?? s.g}</Text> : null}
              {s.d ? <Text style={styles.tag}>{s.d}</Text> : null}
            </View>

            {s.fr || s.ex || s.fa !== head ? (
              <View style={styles.box}>
                {s.fr || s.fa !== head ? (
                  <View style={styles.frow}>
                    {s.fr ? (
                      <Text style={styles.fde} selectable>
                        {s.fr}
                      </Text>
                    ) : (
                      <View style={{ flex: 1 }} />
                    )}
                    <Text style={styles.ffa} selectable>
                      {s.fa}
                    </Text>
                  </View>
                ) : null}
                {s.ex ? (
                  <View style={styles.exBox}>
                    <Text style={styles.ex} selectable>
                      {s.ex}
                    </Text>
                    {s.exf ? (
                      <Text style={styles.exf} selectable>
                        {s.exf}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        );
      })}

      {senses.length > SHOW ? (
        <Pressable onPress={() => setAll((v) => !v)} style={styles.ltr}>
          <Text style={styles.more}>{all ? 'weniger' : `alle ${senses.length} Bedeutungen`}</Text>
        </Pressable>
      ) : null}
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
    inlineBar: { marginBottom: 4 },
    stickyBar: {
      backgroundColor: colors.background,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
      paddingVertical: 8,
      shadowColor: '#000',
      shadowOpacity: 0.25,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
      elevation: 6,
    },
    chipRow: { gap: 8, paddingHorizontal: 16 },
    chip: {
      backgroundColor: colors.chipTint,
      color: colors.chipTintText,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 999,
      fontSize: 13,
      overflow: 'hidden',
    },
    chipActive: { backgroundColor: colors.primary, color: '#fff', fontWeight: '800' },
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
    fa: { flex: 1, fontSize: 17, fontWeight: '800', color: colors.ink, lineHeight: 26, writingDirection: 'rtl', textAlign: 'left' },
    tags: { direction: 'ltr', flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4, marginLeft: 38 },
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
    tagRefl: { backgroundColor: colors.primary, color: '#fff' },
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
    frow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      paddingHorizontal: 10,
      paddingVertical: 8,
      backgroundColor: colors.chipTint,
    },
    fde: { flex: 1, fontSize: 14, fontWeight: '700', color: colors.success, writingDirection: 'ltr', textAlign: 'left' },
    ffa: { flex: 1, fontSize: 13.5, color: colors.primaryDeep, writingDirection: 'rtl', textAlign: 'right' },
    exBox: { paddingHorizontal: 10, paddingVertical: 8 },
    ex: { fontSize: 14, color: colors.ink, writingDirection: 'ltr', textAlign: 'left' },
    exf: { fontSize: 13, color: colors.secondary, marginTop: 3, lineHeight: 20, writingDirection: 'rtl', textAlign: 'right' },
    more: { color: colors.primary, fontWeight: '700', marginTop: 8, textAlign: 'left' },
  });
}
