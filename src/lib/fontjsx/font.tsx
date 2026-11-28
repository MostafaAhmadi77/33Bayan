// فونت Vazirmatn برای همه‌ی متن‌ها (مثل ماکت ۲۸ نوامبر ۲۰۲۶).
// وزن متن (fontWeight) به فایل متناظر نگاشت می‌شود چون اندروید با فونت سفارشی
// وزن را خودش نمی‌سازد. Text تو در تو بدون وزن، فونت والد را به ارث می‌برد.
import { createContext, createElement, forwardRef, useContext } from 'react';
import { Platform, StyleSheet, Text, TextInput } from 'react-native';

const InText = createContext(false);

function family(weight: unknown): string {
  const w = weight === 'bold' ? 700 : weight === 'normal' || weight == null ? 400 : Number(weight) || 400;
  if (w >= 700) return 'Vazirmatn-Bold';
  if (w >= 500) return 'Vazirmatn-Medium';
  return 'Vazirmatn-Regular';
}

function fontStyle(style: unknown, nested: boolean) {
  const flat = (StyleSheet.flatten(style as never) ?? {}) as { fontFamily?: string; fontWeight?: unknown };
  if (flat.fontFamily) return null;
  if (nested && flat.fontWeight == null) return null;
  return {
    fontFamily: family(flat.fontWeight),
    // روی اندروید وزن را صفر می‌کنیم تا روی فایل Bold دوباره بولد مصنوعی نشود
    ...(Platform.OS === 'android' ? { fontWeight: 'normal' as const } : null),
  };
}

export const FontText = forwardRef<unknown, { style?: unknown; children?: React.ReactNode }>(
  function FontText(props, ref) {
    const nested = useContext(InText);
    const extra = fontStyle(props.style, nested);
    return createElement(
      Text,
      { ...props, ref, style: extra ? [props.style, extra] : props.style } as never,
      createElement(InText.Provider, { value: true }, props.children),
    );
  },
);

export const FontTextInput = forwardRef<unknown, { style?: unknown }>(function FontTextInput(props, ref) {
  const extra = fontStyle(props.style, false);
  return createElement(TextInput, { ...props, ref, style: extra ? [props.style, extra] : props.style } as never);
});

export function swap(type: unknown): unknown {
  if (type === Text) return FontText;
  if (type === TextInput) return FontTextInput;
  return type;
}
