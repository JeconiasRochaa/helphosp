import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { collection, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { ExternalLink, LogIn, ShieldPlus, Snowflake } from 'lucide-react';
import { db } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { useConfig } from '@/context/ConfigContext';
import { slaEstado } from '@/lib/sla';
import { instalado } from '@/lib/pwa';
import { notify } from '@/lib/notify';
import { toDate } from '@/lib/format';
import VoltarBtn from '@/components/VoltarBtn';
import NotificationBell from '@/components/ui/NotificationBell';
import { useNatal } from '@/pages/admin/tv/EfeitosNatal';
import { CabecalhoNatal, NatalCtx, useNatalPortal } from '@/components/PortalNatal';

const CHAVE_NATAL = 'helphosp:portal:natal';

const Ctx = createContext({ chamados: [], loading: true, erro: null });
export const useMeusChamados = () => useContext(Ctx);

/**
 * Chamados DESTE aparelho (deviceUid == uid anônimo do Firebase Auth).
 * As regras do Firestore impedem ler chamados de outros aparelhos — a privacidade não depende da tela.
 * Também avisa (toast + sino + push) quando o status muda ou a equipe responde.
 */
function MeusChamadosProvider({ children }) {
  const { user, isStaff } = useAuth();
  const [state, setState] = useState({ chamados: [], loading: true, erro: null });
  const anterior = useRef(null);

  useEffect(() => {
    if (!user || isStaff) return undefined;
    anterior.current = null;
    const q = query(collection(db, 'chamados'), where('deviceUid', '==', user.uid));
    return onSnapshot(q, (snap) => {
      const lista = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => toDate(b.data_abertura) - toDate(a.data_abertura));
      setState({ chamados: lista, loading: false, erro: null });
      if (anterior.current && !snap.metadata.hasPendingWrites) {
        lista.forEach((c) => {
          const antes = anterior.current.get(c.id);
          if (!antes) return;
          if (antes.status !== c.status) {
            const concl = c.status === 'Concluído'; const inic = c.status === 'Em Andamento';
            notify.evento({ categoria: 'chamado', nivel: concl ? 'success' : 'info', titulo: concl ? 'Seu chamado foi concluído' : inic ? 'Seu chamado foi iniciado' : 'Chamado atualizado',
              mensagem: concl ? `${c.protocolo} — ${c.titulo}. Atendimento finalizado.` : inic ? `${c.protocolo} — a equipe já começou o atendimento${c.tecnico ? ` (${c.tecnico})` : ''}.` : `${c.protocolo} — agora está "${c.status}"`, link: `/meus-chamados/${c.id}`, acaoTexto: 'Ver chamado', chave: `st-${c.id}-${c.status}`, som: concl ? 'concluido' : 'novo' });
          }
          const t = toDate(c.ultimo_comentario_em).getTime();
          if (c.ultimo_comentario_por === 'equipe' && t && t !== antes.t) {
            notify.evento({ categoria: 'mensagem', nivel: 'info', titulo: `Mensagem da equipe${c.ultimo_comentario_autor ? ` (${c.ultimo_comentario_autor})` : ''}`, mensagem: c.ultimo_comentario_texto ? `${c.protocolo}: ${String(c.ultimo_comentario_texto).slice(0, 120)}` : `${c.protocolo} — ${c.titulo}`,
              link: `/meus-chamados/${c.id}`, acaoTexto: 'Ler resposta', chave: `msg-${c.id}-${t}` });
          }
        });
      }
      anterior.current = new Map(lista.map((c) => [c.id, { status: c.status, t: toDate(c.ultimo_comentario_em).getTime() }]));
    }, (erro) => { console.error(erro); setState({ chamados: [], loading: false, erro }); });
  }, [user?.uid, isStaff]); // eslint-disable-line react-hooks/exhaustive-deps

  return <Ctx.Provider value={useMemo(() => state, [state])}>{children}</Ctx.Provider>;
}

export default function PortalShell() {
  const { isStaff } = useAuth();
  const loc = useLocation();
  const natal = useNatal(CHAVE_NATAL);
  useEffect(() => { notify.navegar = null; }, []);
  return (
    <MeusChamadosProvider>
     <NatalCtx.Provider value={natal}>
      <div className={`portal${natal.ativo ? ' portal--natal' : ''}${loc.pathname !== '/' ? ' portal--sub' : ''}`}>
        <div className="portal-navbar">
          <div className="portal-nav">
            <div className="portal-nav-l"><VoltarNavegador /></div>
            <Link to="/" className="portal-logo" aria-label="HelpHosp — início">
              <div className="sb-logo"><ShieldPlus size={22} color="#fff" /></div>
            </Link>
            <div className="portal-nav-r">
              <span className="portal-bell"><SinoPortal /></span>
              <a href="/login" className="link-discreto link-icone" aria-label="Acesso técnico" title="Acesso técnico"><LogIn size={14} /></a>
            </div>
          </div>
        </div>
        <div className="portal-hero" style={loc.pathname === '/' ? undefined : { paddingBottom: 70 }}>
          {natal.ativo && <CabecalhoNatal />}
          <div className="portal-wrap">
            <div className="portal-nav-spacer" />
            <Hero />
          </div>
        </div>
        <div className="portal-main">{loc.pathname !== '/' && <VoltarBtn fallback={loc.pathname.split('/').length > 2 ? loc.pathname.replace(/\/[^/]+$/, '') : '/'} />}<Outlet /></div>
      </div>
     </NatalCtx.Provider>
    </MeusChamadosProvider>
  );
}

/** Sino do portal: bolinha vermelha quando há chamado em aberto (laranja) ou atrasado (vermelha pulsante). */
function SinoPortal() {
  const { chamados } = useMeusChamados();
  const { sla } = useConfig();
  const abertos = chamados.filter((c) => c.status !== 'Concluído');
  const alerta = abertos.some((c) => slaEstado(c, sla) === 'critical') ? 'atrasado' : abertos.length ? 'aberto' : null;
  return <NotificationBell alerta={alerta} />;
}

/**
 * Link compartilhado: o chamado abre direto aqui. Dentro de navegadores embutidos (WhatsApp, Instagram…)
 * ou do app instalado, a barra superior mostra uma setinha opcional para abrir no navegador.
 */
function VoltarNavegador() {
  const embutido = typeof navigator !== 'undefined' && /FBAN|FBAV|Instagram|WhatsApp|Line\/|Messenger|wv\)/i.test(navigator.userAgent);
  if (!embutido && !instalado()) return null;
  const abrir = () => { const u = window.location.href; const w = window.open(u, '_blank', 'noopener'); if (!w) window.location.assign(u); };
  return <button type="button" className="icon-btn" onClick={abrir} aria-label="Abrir no navegador" title="Abrir no navegador"><ExternalLink size={16} /></button>;
}

function Hero() {
  const loc = useLocation();
  const { ativo } = useNatalPortal();
  if (loc.pathname !== '/') return null;
  return (
    <div style={{ color: '#fff', padding: '40px 0 6px' }}>
      {ativo && <span className="pn-selo"><Snowflake size={13} /> Feliz Natal e Boas Festas</span>}
      <h1 style={{ fontSize: 'clamp(26px,5vw,40px)', fontWeight: 800, letterSpacing: '-.03em', lineHeight: 1.15 }}>Como podemos ajudar hoje?</h1>
      <p style={{ opacity: .75, marginTop: 10, maxWidth: 520 }}>Abra um chamado para a equipe de TI ou Manutenção e acompanhe o andamento em tempo real.</p>
    </div>
  );
}
