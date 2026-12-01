// 1) src/lib/api.ts
export async function reportSense(r: {
  word: string;
  index: number;
  fa: string;
  note?: string;
}) {
  const res = await fetch(`${BASE_URL}/api/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...r, at: Date.now() }),
  });
  return res.ok;
}

// 2) src/components/report-button.tsx
import { useState } from 'react';
import { Alert, Pressable, Text } from 'react-native';
import { reportSense } from '@/lib/api';

export function ReportButton({ word, index, fa }: { word: string; index: number; fa: string }) {
  const [sent, setSent] = useState(false);
  const send = async () => {
    const ok = await reportSense({ word, index, fa }).catch(() => false);
    setSent(ok);
    Alert.alert(ok ? 'ممنون، گزارش ثبت شد' : 'ارسال نشد، اینترنت رو چک کن');
  };
  return (
    <Pressable onPress={send} disabled={sent} hitSlop={8}>
      <Text style={{ fontSize: 13, opacity: sent ? 0.4 : 0.8 }}>{sent ? '✓' : '⚑'}</Text>
    </Pressable>
  );
}

// 3) src/components/senses-view.tsx, inside list.map -> styles.headRow
<View style={styles.headRow}>
  <View style={styles.num}>
    <Text style={styles.numText}>{i + 1}</Text>
  </View>
  <Text style={styles.fa} selectable>{head}</Text>
  <ReportButton word={word} index={i} fa={s.fa} />
</View>

// 4) bale-german-dictionary-bot/api/report.js (Vercel)
// Save each report to a store (Upstash Redis / Vercel KV),
// key: report:<word>:<index>, value: count + last note.
// GET /api/report?token=... returns the list for the review page.
