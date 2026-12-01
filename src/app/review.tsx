// پنل بازبینی گزارش‌های «معنی اشتباهه» (فقط برای مدیر، با توکن).
// آدرس وب: /review — در اپ از پایین صفحه‌ی پروفایل.
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ScreenScroll } from '@/components/screen';
import { BackRow } from '@/components/training-ui';
import { listReports, setReportStatus, type SenseReport } from '@/lib/api';
import { getReviewToken, setReviewToken } from '@/lib/storage';
import { useAppTheme } from '@/lib/theme-context';

type Filter = 'new' | 'fixed' | 'ignored';
const FILTERS: { k: Filter; fa: string }[] = [
  { k: 'new', fa: 'جدید' },
  { k: 'fixed', fa: 'درست‌شده' },
  { k: 'ignored', fa: 'ردشده' },
];

function ago(ts: number) {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 60) return `${m} دقیقه پیش`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} ساعت پیش`;
  return `${Math.round(h / 24)} روز پیش`;
}

export default function ReviewScreen() {
  const { colors } = useAppTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [token, setToken] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [filter, setFilter] = useState<Filter>('new');
  const [items, setItems] = useState<SenseReport[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getReviewToken().then((t) => setToken(t || ''));
  }, []);

  const load = useCallback(async () => {
    if (!token) return;
    setBusy(true);
    setError('');
    try {
      const r = await listReports(token, filter);
      setItems(r.reports);
    } catch (e) {
      setItems(null);
      setError(String(e).includes('401') ? 'توکن درست نیست.' : 'سرور در دسترس نیست.');
    } finally {
      setBusy(false);
    }
  }, [token, filter]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const act = async (it: SenseReport, status: Filter) => {
    if (!token) return;
    setItems((xs) => xs?.filter((x) => x.key !== it.key) ?? null);
    await setReportStatus(token, it.key, status).catch(() => load());
  };

  if (token === null) return <ScreenScroll><ActivityIndicator /></ScreenScroll>;

  return (
    <ScreenScroll>
      <BackRow label="بازگشت" />
      <Text style={styles.title}>⚑ گزارش‌های معنی</Text>

      {!token || error === 'توکن درست نیست.' ? (
        <View style={styles.card}>
          <Text style={styles.text}>برای دیدن گزارش‌ها توکن مدیر را وارد کن.</Text>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="توکن"
            placeholderTextColor={colors.secondary}
            autoCapitalize="none"
            secureTextEntry
            style={styles.input}
          />
          {error ? <Text style={styles.err}>{error}</Text> : null}
          <Pressable
            style={styles.primary}
            onPress={async () => {
              const t = input.trim();
              if (!t) return;
              await setReviewToken(t);
              setError('');
              setToken(t);
            }}>
            <Text style={styles.primaryText}>ورود</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <View style={styles.tabs}>
            {FILTERS.map((f) => (
              <Pressable
                key={f.k}
                onPress={() => setFilter(f.k)}
                style={[styles.tab, filter === f.k && styles.tabOn]}>
                <Text style={[styles.tabText, filter === f.k && styles.tabTextOn]}>{f.fa}</Text>
              </Pressable>
            ))}
          </View>

          {busy && !items ? <ActivityIndicator color={colors.primary} /> : null}
          {error ? <Text style={styles.err}>{error}</Text> : null}
          {items && !items.length ? <Text style={styles.text}>گزارشی نیست.</Text> : null}

          {items?.map((it) => (
            <View key={it.key} style={styles.card}>
              <View style={styles.head}>
                <Text style={styles.word} selectable>
                  {it.word}
                </Text>
                <Text style={styles.meta}>
                  معنی {it.index + 1} · {it.count} گزارش · {ago(it.lastTs)}
                </Text>
              </View>
              {it.fa ? <Text style={styles.fa}>{it.fa}</Text> : null}
              {it.de ? <Text style={styles.de}>{it.de}</Text> : null}
              {it.notes?.map((n, i) => (
                <Text key={i} style={styles.note}>
                  💬 {n}
                </Text>
              ))}
              <View style={styles.row}>
                {filter !== 'fixed' ? (
                  <Pressable style={styles.okBtn} onPress={() => act(it, 'fixed')}>
                    <Text style={styles.okText}>درست شد</Text>
                  </Pressable>
                ) : null}
                {filter !== 'ignored' ? (
                  <Pressable style={styles.ghost} onPress={() => act(it, 'ignored')}>
                    <Text style={styles.ghostText}>رد</Text>
                  </Pressable>
                ) : null}
                {filter !== 'new' ? (
                  <Pressable style={styles.ghost} onPress={() => act(it, 'new')}>
                    <Text style={styles.ghostText}>برگرداندن</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ))}
        </>
      )}
    </ScreenScroll>
  );
}

function makeStyles(c: ReturnType<typeof useAppTheme>['colors']) {
  return StyleSheet.create({
    title: { fontSize: 24, fontWeight: '800', color: c.ink, marginBottom: 14 },
    text: { fontSize: 14, color: c.secondary, lineHeight: 22 },
    err: { color: c.danger, fontWeight: '700', marginVertical: 6 },
    card: {
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 16,
      padding: 14,
      marginBottom: 12,
      gap: 8,
    },
    input: {
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 12,
      padding: 10,
      color: c.ink,
      fontSize: 15,
    },
    primary: { backgroundColor: c.primary, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
    primaryText: { color: '#fff', fontWeight: '800' },
    tabs: { flexDirection: 'row', gap: 8, marginBottom: 14 },
    tab: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: c.border },
    tabOn: { backgroundColor: c.primary, borderColor: c.primary },
    tabText: { color: c.ink, fontWeight: '700' },
    tabTextOn: { color: '#fff' },
    head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
    word: { fontSize: 19, fontWeight: '800', color: c.primaryDeep, writingDirection: 'ltr' },
    meta: { fontSize: 12, color: c.secondary },
    fa: { fontSize: 16, fontWeight: '700', color: c.ink },
    de: { fontSize: 14, color: c.secondary, writingDirection: 'ltr', textAlign: 'left' },
    note: { fontSize: 14, color: c.ink, lineHeight: 22 },
    row: { flexDirection: 'row', gap: 8, marginTop: 4 },
    okBtn: { backgroundColor: c.success, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
    okText: { color: '#fff', fontWeight: '800' },
    ghost: { borderWidth: 1, borderColor: c.border, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
    ghostText: { color: c.ink, fontWeight: '700' },
  });
}
