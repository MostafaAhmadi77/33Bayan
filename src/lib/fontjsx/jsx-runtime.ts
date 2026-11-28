// runtime سفارشی JSX: فقط Text و TextInput را با نسخه‌ی دارای فونت عوض می‌کند
import * as R from 'react/jsx-runtime';

import { swap } from './font';

export const Fragment = R.Fragment;
export function jsx(type: unknown, props: unknown, key?: unknown) {
  return (R.jsx as Function)(swap(type), props, key);
}
export function jsxs(type: unknown, props: unknown, key?: unknown) {
  return (R.jsxs as Function)(swap(type), props, key);
}
