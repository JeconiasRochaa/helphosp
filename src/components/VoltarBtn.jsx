import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

/** Botão pequeno "Voltar" (vidro). Volta no histórico; se a página foi aberta direto, vai para `fallback`. */
export default function VoltarBtn({ fallback = '/', rotulo = 'Voltar', className = '' }) {
  const nav = useNavigate();
  const voltar = () => { if (window.history.state && window.history.state.idx > 0) nav(-1); else nav(fallback, { replace: true }); };
  return <button type="button" className={`btn-voltar ${className}`} onClick={voltar} aria-label={rotulo}><ArrowLeft size={14} /><span>{rotulo}</span></button>;
}
