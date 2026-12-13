import React from 'react';
import { HandHeart, CreditCard, Wallet, Copy, Check, ExternalLink, ShieldCheck } from 'lucide-react';
import { SUPPORT_LINKS, copyText, trackSupportEvent } from '../services/support';

const LinkCard: React.FC<{
  href: string;
  title: string;
  subtitle: string;
  Icon: React.FC<{ className?: string }>;
  onOpen: () => void;
}> = ({ href, title, subtitle, Icon, onOpen }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    onClick={onOpen}
    className="bg-zinc-950/80 hover:bg-white/[0.04] border border-white/[0.06] hover:border-accent-400/40 rounded-xl p-3 flex items-center gap-3 transition-colors"
  >
    <span className="w-9 h-9 rounded-lg bg-accent-500/15 border border-accent-400/30 flex items-center justify-center shrink-0">
      <Icon className="w-4 h-4 text-accent-300" />
    </span>
    <span className="min-w-0 flex-1">
      <span className="block text-sm font-semibold text-white">{title}</span>
      <span className="block text-xs text-zinc-400">{subtitle}</span>
    </span>
    <ExternalLink className="w-4 h-4 text-zinc-500 shrink-0" />
  </a>
);

export const SupportView: React.FC = () => {
  const [pixCopied, setPixCopied] = React.useState(false);

  React.useEffect(() => {
    trackSupportEvent('support_view');
  }, []);

  React.useEffect(() => {
    if (!pixCopied) return;
    const t = window.setTimeout(() => setPixCopied(false), 2500);
    return () => window.clearTimeout(t);
  }, [pixCopied]);

  const copyPix = async () => {
    trackSupportEvent('donate_copy_pix');
    if (await copyText(SUPPORT_LINKS.pixKey)) setPixCopied(true);
  };

  return (
    <div className="space-y-4 max-w-2xl">
      <div className="bg-surface border border-white/[0.06] rounded-2xl p-4 space-y-2">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <HandHeart className="w-4 h-4 text-accent-400" />
          <span>Apoie o MtgaTutor</span>
        </div>
        <p className="text-xs text-zinc-400">
          Apoiar o MtgaTutor é 100% voluntário. Doações não desbloqueiam funções, conteúdo ou recompensas: o app continua gratuito e completo para todo mundo, com ou sem apoio.
        </p>
        <p className="text-xs text-zinc-400">
          Se o app te ajuda a montar decks e economizar curingas, você pode contribuir com a continuidade do desenvolvimento.
        </p>
        <p className="text-xs text-zinc-400">
          Patreon, Stripe e Pix são só formas diferentes de doar para a mesma pessoa: Marco Almeida, o desenvolvedor do MtgaTutor, que também mantém outros apps gratuitos (como o YomuDoom). Por isso as páginas de pagamento mostram o nome dele.
        </p>
      </div>

      <div className="bg-surface border border-white/[0.06] rounded-2xl p-4 space-y-2">
        <LinkCard
          href={SUPPORT_LINKS.patreon}
          title="Apoio mensal — Patreon"
          subtitle="Assinatura mensal, sem recompensas. Abre no navegador."
          Icon={HandHeart}
          onOpen={() => trackSupportEvent('donate_click_patreon')}
        />
        <LinkCard
          href={SUPPORT_LINKS.stripe}
          title="Doação única — Stripe"
          subtitle="Escolha qualquer valor. Abre no navegador."
          Icon={CreditCard}
          onOpen={() => trackSupportEvent('donate_click_stripe')}
        />
        <button
          type="button"
          onClick={copyPix}
          className="w-full text-left bg-zinc-950/80 hover:bg-white/[0.04] border border-white/[0.06] hover:border-accent-400/40 rounded-xl p-3 flex items-center gap-3 transition-colors"
        >
          <span className="w-9 h-9 rounded-lg bg-accent-500/15 border border-accent-400/30 flex items-center justify-center shrink-0">
            <Wallet className="w-4 h-4 text-accent-300" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-white">Pix — Brasil</span>
            <span translate="no" className="notranslate block text-xs font-mono text-zinc-300 break-all">
              {SUPPORT_LINKS.pixKey}
            </span>
          </span>
          {pixCopied ? (
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <Copy className="w-4 h-4 text-zinc-500 shrink-0" />
          )}
        </button>
        <p role="status" aria-live="polite" className="text-xs text-emerald-400 min-h-4">
          {pixCopied ? 'Chave Pix copiada.' : ''}
        </p>
      </div>

      <div className="flex items-start gap-2 text-[11px] text-zinc-500 px-1">
        <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5" />
        <p>
          Patreon e Stripe abrem no navegador e seguem a política de cada serviço. O app só conta, de forma anônima e agregada, quantas vezes esta tela e os botões de apoio são usados — sem nenhum dado pessoal.
        </p>
      </div>
    </div>
  );
};
