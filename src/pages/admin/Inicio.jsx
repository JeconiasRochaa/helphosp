import { ShieldPlus } from 'lucide-react';
import { useConfig } from '@/context/ConfigContext';

/** Tela inicial: somente a logo do sistema, centralizada. O nome "HelpHosp" no menu lateral volta para cá. */
export default function Inicio() {
  const { logos } = useConfig();
  return (
    <div className="inicio-solo">
      {logos?.sistema ? <img className="inicio-logo-img" src={logos.sistema} alt="HelpHosp" /> : <div className="inicio-logo"><ShieldPlus size={54} color="#fff" strokeWidth={1.8} /></div>}
    </div>
  );
}
