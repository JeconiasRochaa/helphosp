import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Neve } from './natal/neve';
import { Renas } from './natal/rena';
import { Ceu } from './natal/estrelas';
import './natal.css';

const CHAVE = 'helphosp:tv:natal';

/** Temporada automática: 1º de dezembro a 6 de janeiro. */
export const emTemporada = (d = new Date()) => d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);

/** Liga/desliga os efeitos. Prioridade: ?fx=on|off na URL → botão (salvo no aparelho) → temporada automática. */
export function useNatal(chave = CHAVE) {
  const [sp] = useSearchParams();
  const forca = sp.get('fx');
  const [pref, setPref] = useState(() => { try { return localStorage.getItem(chave); } catch { return null; } });
  const ativo = forca === 'on' ? true : forca === 'off' ? false : pref === 'on' ? true : pref === 'off' ? false : emTemporada();
  const alternar = () => { const n = ativo ? 'off' : 'on'; setPref(n); try { localStorage.setItem(chave, n); } catch { /* */ } };
  return { ativo, alternar };
}

/** Laço de animação compartilhado: DPR limitado, redimensiona, pausa em aba oculta e reduz a qualidade se a TV engasgar. */
function useCanvas(montar, escala = 1) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current; const ctx = cv.getContext('2d');
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5) * escala, w = 0, h = 0, raf = 0, ultimo = performance.now(), t = 0, acum = 0, quadros = 0, rt = 0;
    const cena = montar({ ctx, tam: () => [w, h] });
    const ajustar = () => {
      w = window.innerWidth; h = window.innerHeight; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); cena.ajustar(w, h);
    };
    const quadro = (agora) => {
      raf = requestAnimationFrame(quadro);
      const dt = Math.min(.05, (agora - ultimo) / 1000); ultimo = agora; t += dt;
      acum += dt; quadros++;
      if (acum >= 3) { // TV box fraca? reduz densidade e resolução em vez de travar
        if (quadros / acum < 26 && cena.degradar) { if (cena.degradar() && dpr > 1) { dpr = escala; ajustar(); } }
        acum = 0; quadros = 0;
      }
      cena.quadro(dt, t);
    };
    const redim = () => { clearTimeout(rt); rt = setTimeout(ajustar, 150); };
    ajustar(); raf = requestAnimationFrame(quadro); window.addEventListener('resize', redim);
    return () => { cancelAnimationFrame(raf); clearTimeout(rt); window.removeEventListener('resize', redim); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return ref;
}

/** Atrás dos cartões: aurora boreal, estrelas cintilantes e estrela cadente. */
function Fundo() {
  const ref = useCanvas(({ ctx }) => {
    const ceu = new Ceu(); let acum = 1, dim = [0, 0];
    return {
      ajustar: (w, h) => { dim = [w, h]; ceu.ajustar(w, h); acum = 1; },
      quadro: (dt, t) => { ceu.atualizar(dt); acum += dt; if (acum < .05) return; acum = 0; ctx.clearRect(0, 0, dim[0], dim[1]); ceu.desenhar(ctx, t); },
    };
  }, .5);
  return (<>
    <div className="natal-fx natal-aurora" aria-hidden="true"><i /><i /></div>
    <canvas ref={ref} className="natal-fx natal-fundo" aria-hidden="true" />
  </>);
}

/** Na frente: neve em 3 profundidades + renas correndo entre as camadas + gelo nas bordas. `intensidade` baixa (<1) acalma tudo. */
function Frente({ intensidade = 1 }) {
  const alvo = useRef(intensidade); alvo.current = intensidade;
  const ref = useCanvas(({ ctx }) => {
    const reduzido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const neve = new Neve(), renas = new Renas(); let suave = 1, qual = 1, tam = [0, 0];
    return {
      ajustar: (w, h) => { tam = [w, h]; neve.ajustar(w, h, reduzido); renas.ajustar(w, h); },
      degradar: () => { if (qual <= .4) return false; qual *= .72; neve.definirQualidade(qual); return true; },
      quadro: (dt, t) => {
        ctx.clearRect(0, 0, tam[0], tam[1]);
        suave += (alvo.current - suave) * Math.min(1, dt * .8);   // transição suave quando entra/sai alerta de atraso
        const m = .35 + .65 * suave;
        neve.atualizar(dt, t);
        neve.desenhar(ctx, 'fundo', m);
        if (!reduzido) { renas.atualizar(dt, t, suave); renas.desenhar(ctx); }
        neve.desenhar(ctx, 'frente', m);
      },
    };
  });
  return (<>
    <canvas ref={ref} className="natal-fx natal-frente" aria-hidden="true" />
  </>);
}

const CORES = ['#ff5a5f', '#ffd166', '#4fd1c5', '#7ee081', '#b794f6', '#6ea8ff'];
/** Fio de pisca-pisca no topo da tela (SVG, 3 padrões de brilho). */
export function Pisca() {
  const [larg, setLarg] = useState(() => window.innerWidth);
  useEffect(() => { let t; const f = () => { clearTimeout(t); t = setTimeout(() => setLarg(window.innerWidth), 150); }; window.addEventListener('resize', f); return () => { clearTimeout(t); window.removeEventListener('resize', f); }; }, []);
  const { fios, lampadas } = useMemo(() => {
    const seg = Math.max(4, Math.round(larg / 170)), sw = larg / seg, fios = [], lampadas = []; let k = 0;
    for (let i = 0; i < seg; i++) {
      const x0 = i * sw, x1 = x0 + sw, xm = (x0 + x1) / 2;
      fios.push(`M${x0},3 Q${xm},21 ${x1},3`);
      for (let j = 1; j <= 5; j++) {
        const u = j / 6, a = (1 - u) ** 2, b = 2 * (1 - u) * u, c = u * u;
        const x = a * x0 + b * xm + c * x1, y = a * 3 + b * 21 + c * 3;
        lampadas.push({ x, y, cor: CORES[k % CORES.length], g: k % 6 }); k++;
      }
    }
    return { fios, lampadas };
  }, [larg]);
  return (
    <svg className="natal-fx natal-pisca" width={larg} height="34" viewBox={`0 0 ${larg} 34`} aria-hidden="true">
      <defs>{CORES.map((c, i) => (
        <radialGradient id={`np-h${i}`} key={c}><stop offset="0" stopColor={c} stopOpacity=".75" /><stop offset="1" stopColor={c} stopOpacity="0" /></radialGradient>))}
      </defs>
      {fios.map((d, i) => <path key={i} d={d} fill="none" stroke="#0b1b33" strokeWidth="1.6" />)}
      {[0, 1, 2, 3, 4, 5].map((g) => (
        <g key={g} className={`np-l p${g % 3}`} style={{ animationDelay: `${(g >> 1) * .8}s` }}>
          {lampadas.filter((l) => l.g === g).map((l, i) => (
            <g key={i}>
              <circle cx={l.x} cy={l.y + 7} r="11" fill={`url(#np-h${CORES.indexOf(l.cor)})`} />
              <rect x={l.x - 1.2} y={l.y} width="2.4" height="3" fill="#0b1b33" />
              <ellipse cx={l.x} cy={l.y + 7} rx="2.8" ry="4.2" fill={l.cor} />
              <ellipse cx={l.x - .8} cy={l.y + 5.6} rx=".8" ry="1.3" fill="#fff" opacity=".7" />
            </g>))}
        </g>))}
    </svg>
  );
}

/** camada: 'fundo' (1º filho de .tv) · 'frente' e 'pisca' (últimos filhos). */
export default function EfeitosNatal({ camada, intensidade = 1 }) {
  if (camada === 'fundo') return <Fundo />;
  if (camada === 'pisca') return <Pisca />;
  return <Frente intensidade={intensidade} />;
}
