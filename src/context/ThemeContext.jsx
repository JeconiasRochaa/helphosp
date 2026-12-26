import { flushSync } from 'react-dom';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';

/**
 * Tema: 'auto' (acompanha o aparelho — padrão), 'light' ou 'dark'.
 * `tema` é sempre o tema efetivo ('light'|'dark'); `preferencia` é o que foi escolhido.
 */
const Ctx = createContext({ tema: 'light', preferencia: 'auto', alternar: () => {}, setPreferencia: () => {} });
export const useTheme = () => useContext(Ctx);

const mq = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null);
const sistema = () => (mq()?.matches ? 'dark' : 'light');

export function ThemeProvider({ children }) {
  const [pref, setPref] = useState(() => { try { const t = localStorage.getItem('theme'); return t === 'light' || t === 'dark' ? t : 'auto'; } catch { return 'auto'; } });
  const [sis, setSis] = useState(sistema);
  useEffect(() => {
    const m = mq(); if (!m) return undefined;
    const f = () => setSis(m.matches ? 'dark' : 'light');
    m.addEventListener ? m.addEventListener('change', f) : m.addListener(f);
    return () => (m.removeEventListener ? m.removeEventListener('change', f) : m.removeListener(f));
  }, []);
  const tema = pref === 'auto' ? sis : pref;
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', tema);
    document.documentElement.style.colorScheme = tema;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', tema === 'dark' ? '#0f1219' : '#0b2340');
  }, [tema]);
  /** Troca com efeito de "espalhar" a partir do ponto clicado (View Transitions; sem suporte, troca direto). */
  const setPreferencia = useCallback((p, ev) => {
    const alvo = p === 'auto' ? sistema() : p;
    const el = ev?.currentTarget; const r = el?.getBoundingClientRect?.();
    const x = r ? r.left + r.width / 2 : window.innerWidth / 2; const y = r ? r.top + r.height / 2 : 0;
    const reduz = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const aplicar = () => { document.documentElement.setAttribute('data-theme', alvo); document.documentElement.style.colorScheme = alvo; flushSync(() => setPref(p)); };
    if (alvo !== tema && document.startViewTransition && !reduz) {
      const t = document.startViewTransition(aplicar);
      t.ready.then(() => {
        const raio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
        document.documentElement.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] }, { duration: 650, easing: 'ease-in-out', pseudoElement: '::view-transition-new(root)' });
      }).catch(() => {});
    } else aplicar();
    setPref(p); try { if (p === 'auto') localStorage.removeItem('theme'); else localStorage.setItem('theme', p); } catch { /* */ } }, [tema]);
  const alternar = useCallback((ev) => setPreferencia(tema === 'dark' ? 'light' : 'dark', ev && ev.currentTarget ? ev : undefined), [tema, setPreferencia]);
  return <Ctx.Provider value={{ tema, preferencia: pref, alternar, setPreferencia }}>{children}</Ctx.Provider>;
}
