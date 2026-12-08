import { createContext, useContext, useEffect, useRef } from 'react';
import { Pisca } from '@/pages/admin/tv/EfeitosNatal';
import { Neve } from '@/pages/admin/tv/natal/neve';
import { Ceu } from '@/pages/admin/tv/natal/estrelas';
import { Renas } from '@/pages/admin/tv/natal/rena';
import '@/styles/portal-natal.css';

/** Estado do Natal no portal (liga/desliga), compartilhado entre o cabeçalho e as telas. */
export const NatalCtx = createContext({ ativo: false, alternar: () => {} });
export const useNatalPortal = () => useContext(NatalCtx);

/** Estrelas cintilantes + neve suave, restritas ao cabeçalho (nunca passam por cima do formulário). */
function CeuNeve() {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current; const host = cv.parentElement; const ctx = cv.getContext('2d');
    const reduzido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const neve = new Neve(); const ceu = new Ceu();
    let w = 0, h = 0, raf = 0, ultimo = performance.now(), t = 0;
    const pintar = () => {
      ctx.clearRect(0, 0, w, h);
      ceu.desenhar(ctx, t); neve.desenhar(ctx, 'fundo', .9); neve.desenhar(ctx, 'frente', .55);
    };
    const ajustar = () => {
      w = host.clientWidth; h = host.clientHeight; if (!w || !h) return;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      neve.ajustar(w, h, reduzido); neve.base = reduzido ? 90 : 420; neve._recriar();
      ceu.ajustar(w, h);
      ceu.estrelas = Array.from({ length: Math.round((w * h) / 1e6 * 110) }, () => ({ x: Math.random() * w, y: Math.random() * h * .85, r: .4 + Math.random() * .9, a: .25 + Math.random() * .55, f: .6 + Math.random() * 1.6, p: Math.random() * 6.28 }));
      if (reduzido) pintar();
    };
    const quadro = (agora) => {
      raf = requestAnimationFrame(quadro);
      const dt = Math.min(.05, (agora - ultimo) / 1000); ultimo = agora; t += dt;
      ceu.atualizar(dt); neve.atualizar(dt, t); pintar();
    };
    ajustar();
    if (!reduzido) raf = requestAnimationFrame(quadro);
    const ro = new ResizeObserver(ajustar); ro.observe(host);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);
  return <canvas ref={ref} className="pn-canvas" aria-hidden="true" />;
}

/** Renas galopando sobre a borda dos cartões. Canvas próprio (sem máscara) para os cascos não esmaecerem. */
function RenasPortal() {
  const ref = useRef(null);
  useEffect(() => {
    const reduzido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduzido) return undefined;
    const cv = ref.current; const host = cv.parentElement; const ctx = cv.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const renas = new Renas();
    let w = 0, h = 0, raf = 0, ultimo = performance.now(), t = 0;
    const ajustar = () => {
      w = host.clientWidth; h = host.clientHeight; if (!w || !h) return;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // o "chão" é a borda superior do primeiro cartão da tela (os cascos tocam a neve acumulada nele)
      const alvo = document.querySelector('.portal-main .card, .portal-main .action-card');
      const topo = (alvo || document.querySelector('.portal-main'))?.getBoundingClientRect().top ?? h;
      const chao = Math.min(h - 4, Math.max(60, topo - host.getBoundingClientRect().top - 4));
      const esc = Math.min(.55, Math.max(.34, (w / 1440) * .5));
      renas.ajustar(w, h, { chao, esc, vel: 190 * (esc / .5), intervalo: [5, 12] });
    };
    const quadro = (agora) => {
      raf = requestAnimationFrame(quadro);
      const dt = Math.min(.05, (agora - ultimo) / 1000); ultimo = agora; t += dt;
      ctx.clearRect(0, 0, w, h); renas.atualizar(dt, t, 1); renas.desenhar(ctx);
    };
    ajustar(); raf = requestAnimationFrame(quadro);
    const ro = new ResizeObserver(ajustar); ro.observe(host);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);
  return <canvas ref={ref} className="pn-renas" aria-hidden="true" />;
}

function Bola({ id, fio, r, c1, c2, faixa }) {
  const w = r * 2 + 8, h = fio + r * 2 + 12, cx = w / 2, cy = fio + 9 + r;
  return (
    <svg className="pn-bola" width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <defs><radialGradient id={`pb-${id}`} cx=".34" cy=".3" r=".85"><stop offset="0" stopColor={c1} /><stop offset="1" stopColor={c2} /></radialGradient></defs>
      <line x1={cx} y1="0" x2={cx} y2={fio + 3} stroke="rgba(255,255,255,.4)" strokeWidth="1" />
      <rect x={cx - 3.6} y={fio + 2} width="7.2" height="7" rx="1.6" fill="#d9b25a" />
      <circle cx={cx} cy={cy} r={r} fill={`url(#pb-${id})`} />
      {faixa && <path d={`M${cx - r * .9},${cy - r * .12} Q${cx},${cy + r * .38} ${cx + r * .9},${cy - r * .12}`} stroke="#f0d078" strokeWidth="2.4" fill="none" opacity=".9" />}
      <ellipse cx={cx - r * .34} cy={cy - r * .4} rx={r * .22} ry={r * .12} fill="#fff" opacity=".65" transform={`rotate(-32 ${cx - r * .34} ${cy - r * .4})`} />
    </svg>
  );
}

/** Enfeites do cabeçalho do portal: aurora suave, céu com neve, pisca-pisca e bolas penduradas. */
export function CabecalhoNatal() {
  return (<>
    <div className="natal-aurora pn-aurora" aria-hidden="true"><i /><i /></div>
    <CeuNeve />
    <RenasPortal />
    <Pisca />
    <div className="pn-enfeites" aria-hidden="true">
      <Bola id="a" fio={34} r={15} c1="#ff6b6b" c2="#9b1224" faixa />
      <Bola id="b" fio={62} r={19} c1="#f7dc8a" c2="#b78a22" />
      <Bola id="c" fio={26} r={13} c1="#bcd6ff" c2="#3d6fbf" faixa />
      <Bola id="d" fio={48} r={16} c1="#ff6b6b" c2="#9b1224" />
    </div>
  </>);
}

/** Faixa de boas-festas no topo de formulários (bengala listrada + mensagem). */
export function FaixaNatal() {
  const { ativo } = useNatalPortal();
  if (!ativo) return null;
  return (
    <div className="pn-faixa" role="note">
      <span className="pn-bengala" aria-hidden="true" />
      <svg className="pn-azevinho" width="34" height="30" viewBox="0 0 34 30" aria-hidden="true">
        <path d="M17 16c-3-5-9-6-14-3 2 5 8 7 14 3z" fill="#1f8a4c" /><path d="M17 16c3-5 9-6 14-3-2 5-8 7-14 3z" fill="#2aa35c" />
        <circle cx="13" cy="18" r="3.6" fill="#d7263d" /><circle cx="20.5" cy="19" r="3.6" fill="#e63950" /><circle cx="17" cy="22.5" r="3.6" fill="#c21d34" />
        <circle cx="12" cy="17" r=".9" fill="#fff" opacity=".7" /><circle cx="19.6" cy="18" r=".9" fill="#fff" opacity=".7" />
      </svg>
      <div><strong>Boas festas!</strong><span>A equipe HelpHosp deseja a você um Natal de paz, saúde e muita alegria.</span></div>
    </div>
  );
}
