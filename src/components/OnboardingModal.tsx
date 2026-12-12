import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Cloud, Compass, Library, Monitor, Sparkles, WifiOff, X } from 'lucide-react';
import { useModalScrollLock } from '../hooks/useModalScrollLock';
import { LanguageSegmented } from './LanguageSwitcher';

const ONBOARDING_KEY = 'mtgatutor_onboarding_done_v1';

export function isOnboardingDone(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_KEY) === '1';
  } catch {
    return true;
  }
}

function markOnboardingDone(): void {
  try {
    localStorage.setItem(ONBOARDING_KEY, '1');
  } catch {
    // sem storage: só não lembra
  }
}

export type OnboardingAction = 'sync' | 'collection' | 'explore';

interface Step {
  Icon: React.ComponentType<{ className?: string }>;
  tone: string;
  title: string;
  text: string;
  bullets: { Icon: React.ComponentType<{ className?: string }>; text: string }[];
}

const STEPS: Step[] = [
  {
    Icon: Sparkles,
    tone: 'from-accent-500/30 to-amber-500/10 text-accent-300',
    title: 'Bem-vindo ao MtgaTutor',
    text: 'Seu assistente de MTG Arena: decks, coleção, curingas e lore num lugar só.',
    bullets: [
      { Icon: Compass, text: 'Ache decks do Moxfield e veja quanto falta para montar cada um.' },
      { Icon: Library, text: 'Acompanhe sua coleção e o progresso de cada set, como no Arena.' },
      { Icon: Sparkles, text: 'Saiba onde gastar curingas e ouro para completar seus decks.' },
    ],
  },
  {
    Icon: Monitor,
    tone: 'from-sky-500/30 to-cyan-500/10 text-sky-300',
    title: 'Traga sua coleção do PC',
    text: 'O app lê a coleção direto do MTG Arena instalado no seu computador.',
    bullets: [
      { Icon: Monitor, text: 'No Arena do PC: Opções → Conta → ative "Detailed Logs (Plugin Support)".' },
      { Icon: Monitor, text: 'Na pasta pc-sync, rode o Iniciar-Sync.bat. Ele mostra um IP (ex.: 192.168.0.10:4747).' },
      { Icon: Cloud, text: 'No celular, na mesma rede Wi-Fi, vá em Sync & Offline e digite esse IP.' },
      { Icon: Library, text: 'Coleção, curingas, decks e partidas chegam de uma vez. Depois é só tocar em Atualizar.' },
    ],
  },
  {
    Icon: WifiOff,
    tone: 'from-emerald-500/30 to-teal-500/10 text-emerald-300',
    title: 'Funciona sem internet',
    text: 'Baixe o catálogo de cartas e as imagens uma vez e use o app em qualquer lugar.',
    bullets: [
      { Icon: WifiOff, text: 'Em Sync & Offline, escolha a qualidade das imagens e baixe o pacote.' },
      { Icon: Sparkles, text: 'O app mostra o tamanho estimado antes de começar o download.' },
    ],
  },
  {
    Icon: Compass,
    tone: 'from-violet-500/30 to-fuchsia-500/10 text-violet-300',
    title: 'Por onde começar',
    text: 'Tudo fica no menu lateral (no celular, na barra de baixo e em "Mais").',
    bullets: [
      { Icon: Compass, text: 'Explorar: decks populares, filtrados pelo que você já tem.' },
      { Icon: Library, text: 'Coleção: suas cartas, filtros avançados e progresso por set.' },
      { Icon: Sparkles, text: 'Dá para rever este tour em Ferramentas → Tour do app.' },
    ],
  },
];

interface OnboardingModalProps {
  onClose: (action?: OnboardingAction) => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({ onClose }) => {
  useModalScrollLock(true);
  const [step, setStep] = useState(0);
  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  const finish = (action?: OnboardingAction) => {
    markOnboardingDone();
    onClose(action);
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div className="w-full sm:max-w-md bg-zinc-950 border border-white/10 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)]">
        <div className="flex items-center justify-between px-5 pt-4">
          <div className="flex gap-1.5" aria-label={`Passo ${step + 1} de ${STEPS.length}`}>
            {STEPS.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setStep(i)}
                aria-label={`Ir para o passo ${i + 1}`}
                className={`h-1.5 rounded-full transition-all ${
                  i === step ? 'w-6 bg-accent-400' : i < step ? 'w-1.5 bg-accent-400/50' : 'w-1.5 bg-zinc-700'
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => finish()}
            className="flex items-center gap-1 text-xs font-semibold text-zinc-400 hover:text-zinc-200 px-2 py-1 rounded-lg"
          >
            Pular
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div key={step} className="px-6 pt-5 pb-4">
          {step === 0 && <LanguageSegmented className="mb-4" />}
          <div
            className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${current.tone} border border-white/10 flex items-center justify-center mb-4`}
          >
            <current.Icon className="w-7 h-7" />
          </div>
          <h2 id="onboarding-title" className="text-xl font-extrabold text-white leading-tight">
            {current.title}
          </h2>
          <p className="text-sm text-zinc-400 mt-1.5">{current.text}</p>

          <ul className="mt-4 space-y-2.5">
            {current.bullets.map((b, i) => (
              <li key={i} className="flex gap-3 items-start p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.05]">
                <b.Icon className="w-4 h-4 mt-0.5 shrink-0 text-zinc-300" />
                <span className="text-[13px] text-zinc-200 leading-snug">{b.text}</span>
              </li>
            ))}
          </ul>

          {step === 1 && (
            <button
              type="button"
              onClick={() => finish('sync')}
              className="mt-3 w-full text-sm font-semibold text-sky-300 hover:text-sky-200 py-2 rounded-xl border border-sky-500/30 bg-sky-500/10"
            >
              Abrir Sync & Offline agora
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 px-5 pb-5">
          {step > 0 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="flex items-center justify-center gap-1 h-11 px-4 rounded-xl text-sm font-semibold text-zinc-300 bg-white/[0.05] hover:bg-white/[0.08]"
            >
              <ArrowLeft className="w-4 h-4" />
              Voltar
            </button>
          ) : null}
          {isLast ? (
            <div className="flex-1 flex gap-2">
              <button
                type="button"
                onClick={() => finish('explore')}
                className="flex-1 h-11 rounded-xl text-sm font-semibold text-zinc-200 bg-white/[0.06] hover:bg-white/[0.1]"
              >
                Explorar
              </button>
              <button
                type="button"
                onClick={() => finish('sync')}
                className="flex-1 h-11 rounded-xl text-sm font-bold text-zinc-950 bg-accent-400 hover:bg-accent-300"
              >
                Sincronizar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="flex-1 flex items-center justify-center gap-1 h-11 rounded-xl text-sm font-bold text-zinc-950 bg-accent-400 hover:bg-accent-300"
            >
              Próximo
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
