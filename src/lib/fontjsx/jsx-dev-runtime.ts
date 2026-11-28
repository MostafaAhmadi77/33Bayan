import * as R from 'react/jsx-dev-runtime';

import { swap } from './font';

export const Fragment = R.Fragment;
export function jsxDEV(type: unknown, ...rest: unknown[]) {
  return (R.jsxDEV as Function)(swap(type), ...rest);
}
