import { useEffect, useState } from 'react';
import { loadTheme, saveTheme, type ThemePref } from '../lib/storage';

function resolve(pref: ThemePref): 'light' | 'dark' {
  if (pref === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return pref;
}

/** Manages the light/dark theme, honouring system preference when set to `system`. */
export function useTheme() {
  const [pref, setPref] = useState<ThemePref>(() => loadTheme());

  useEffect(() => {
    const resolved = resolve(pref);
    document.documentElement.dataset.theme = resolved;
    saveTheme(pref);
  }, [pref]);

  useEffect(() => {
    if (pref !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      document.documentElement.dataset.theme = resolve('system');
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [pref]);

  const resolved = resolve(pref);
  const toggle = () => setPref(resolved === 'dark' ? 'light' : 'dark');

  return { pref, resolved, setPref, toggle };
}
