// دکمه‌ی «معنی اشتباهه» کنار هر معنی: یک پنجره‌ی کوچک با توضیح اختیاری، و ارسال به سرور.
// روی وب هم کار می‌کند (از Alert استفاده نمی‌کنیم چون روی وب نمایش داده نمی‌شود).
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { reportSense } from '@/lib/api';
import { getReported, markReported } from '@/lib/storage';
import { useAppTheme } from '@/lib/theme-context';

type Props = { word: string; index: number; fa: string; de?: string };

const keyOf = (word: string, index: number) => `${word.trim().toLowerCase()}|${index}`;

export function ReportButton({ word, index, fa, de }: Props) {
  const { colors } = useAppTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  const [sent, setSent] = useState(false);

  useEffect(() => {
    let alive = true;
    getReported().then((s) => alive && setSent(s.has(keyOf(word, index))));
    return () => {
      alive = false;
    };
  }, [word, index]);

  const close = () => {
    setOpen(false);
    setNote('');
    if (state !== 'sending') setState('idle');
  };

  const send = async () => {
    setState('sending');
    try {
      await reportSense({ word, index, fa, de, note: note.trim() || undefined });
      await markReported(keyOf(word, index));
      setSent(true);
      setState('done');
      setTimeout(close, 1200);
    } catch {
      setState('error');
    }
  };

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        hitSlop={10}
        accessibilityLabel="گزارش معنی اشتباه"
        style={({ pressed }) => [styles.flag, pressed && { opacity: 0.5 }]}>
        <Text style={[styles.flagText, sent && styles.flagSent]}>{sent ? '✓' : '⚑'}</Text>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <Pressable style={styles.backdrop} onPress={close}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <Text style={styles.title}>این معنی اشتباهه؟</Text>
            <Text style={styles.sub}>
              <Text style={styles.word}>{word}</Text> · معنی {index + 1}: {fa}
            </Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="معنی درست یا توضیح (اختیاری)"
              placeholderTextColor={colors.secondary}
              style={styles.input}
              multiline
              maxLength={300}
            />
            {state === 'done' ? (
              <Text style={styles.ok}>ممنون! گزارش ثبت شد.</Text>
            ) : state === 'error' ? (
              <Text style={styles.err}>ارسال نشد. اینترنت رو چک کن و دوباره بزن.</Text>
            ) : null}
            <View style={styles.row}>
              <Pressable onPress={send} disabled={state === 'sending' || state === 'done'} style={styles.primary}>
                {state === 'sending' ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryText}>ارسال گزارش</Text>
                )}
              </Pressable>
              <Pressable onPress={close} style={styles.secondary}>
                <Text style={styles.secondaryText}>بی‌خیال</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

function makeStyles(colors: ReturnType<typeof useAppTheme>['colors']) {
  return StyleSheet.create({
    flag: { paddingHorizontal: 4, paddingVertical: 2 },
    flagText: { fontSize: 16, color: colors.secondary },
    flagSent: { color: colors.success },
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.45)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 20,
    },
    sheet: {
      width: '100%',
      maxWidth: 420,
      backgroundColor: colors.background,
      borderRadius: 18,
      padding: 18,
      gap: 10,
    },
    title: { fontSize: 18, fontWeight: '800', color: colors.ink },
    sub: { fontSize: 14, color: colors.secondary, lineHeight: 22 },
    word: { fontWeight: '800', color: colors.ink, writingDirection: 'ltr' },
    input: {
      minHeight: 70,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      padding: 10,
      color: colors.ink,
      textAlignVertical: 'top',
      textAlign: 'right',
      fontSize: 15,
    },
    ok: { color: colors.success, fontWeight: '700' },
    err: { color: colors.danger, fontWeight: '700' },
    row: { flexDirection: 'row', gap: 10, marginTop: 4 },
    primary: {
      flex: 1,
      backgroundColor: colors.primary,
      borderRadius: 12,
      paddingVertical: 12,
      alignItems: 'center',
    },
    primaryText: { color: '#fff', fontWeight: '800', fontSize: 15 },
    secondary: {
      paddingHorizontal: 16,
      borderRadius: 12,
      paddingVertical: 12,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
    },
    secondaryText: { color: colors.ink, fontWeight: '700', fontSize: 15 },
  });
}
