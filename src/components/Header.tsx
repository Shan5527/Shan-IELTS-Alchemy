import { LayoutGrid, RotateCcw, Users } from 'lucide-react';
import collegeLogoUrl from '../../images/logo_main.svg';
import type { CollaboratorRole, HostConnectionHealth, SessionMode } from '../collaboration/types';

interface HeaderProps {
  view: 'home' | 'workspace';
  onGoHome: () => void;
  onReset: () => void;
  onOpenCollaborate: () => void;
  collabMode: SessionMode;
  collabRole: CollaboratorRole;
  collabParticipantCount: number;
  collabHealth: HostConnectionHealth;
  disabled?: boolean;
}

export function Header({
  view,
  onGoHome,
  onReset,
  onOpenCollaborate,
  collabMode,
  collabRole,
  collabParticipantCount,
  collabHealth,
  disabled = false,
}: HeaderProps) {
  return (
    <header className="border-b border-[#202923]/12 bg-[#F5F2EA]">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-2.5 px-3.5 py-3 sm:gap-5 sm:px-8 sm:py-3.5">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-5">
          <button
            type="button"
            onClick={onGoHome}
            aria-label="Return to IELTS Alchemy Weekday Studio home"
            className="flex min-w-0 items-center gap-2.5 text-left sm:gap-4"
          >
            <img
              src={collegeLogoUrl}
              alt="EGS Pillay Engineering College"
              referrerPolicy="no-referrer"
              className="h-6 w-auto shrink-0 object-contain sm:h-10"
            />

            <span
              aria-hidden="true"
              className="h-5 w-px shrink-0 bg-[#202923]/20 sm:h-7"
            />

            <div className="flex min-w-0 items-baseline gap-3">
              <span
                className="shrink-0 whitespace-nowrap text-base font-semibold tracking-tight text-[#202923] sm:text-2xl"
                style={{ fontFamily: 'var(--font-brand)' }}
              >
                IELTS <span className="text-[#2E5A44]">Alchemy</span>
              </span>

              <span
                aria-hidden="true"
                className="hidden h-3.5 w-px shrink-0 bg-[#202923]/18 lg:inline-block"
              />

              <span
                className="hidden whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.14em] text-[#202923]/65 lg:inline-block"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                LexiMotion · Weekday Production Studio
              </span>
            </div>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {view === 'workspace' && (
            <button
              type="button"
              onClick={onGoHome}
              disabled={disabled}
              className="inline-flex items-center gap-1.5 border border-[#202923]/20 bg-white px-2.5 py-1.5 text-xs font-medium text-[#202923] transition-colors hover:border-[#2E5A44] hover:text-[#2E5A44] disabled:opacity-45 sm:px-3.5 sm:py-2"
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">All Series</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenCollaborate}
            data-testid="collaborate-btn"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold tracking-wide transition-colors sm:px-4 sm:py-2 ${
              collabMode !== 'solo'
                ? 'bg-[#2E5A44] text-[#F5F2EA] hover:bg-[#202923]'
                : 'bg-[#202923] text-[#F5F2EA] hover:bg-[#2E5A44]'
            }`}
          >
            {collabMode !== 'solo' && (
              <span
                className={`h-2 w-2 ${
                  collabHealth === 'connected'
                    ? 'bg-[#D9AC62]'
                    : collabHealth === 'reconnecting'
                      ? 'bg-amber-300'
                      : 'bg-red-400'
                }`}
              />
            )}
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {collabMode === 'solo'
                ? 'Collaborate'
                : `${collabRole} · ${collabParticipantCount}`}
            </span>
          </button>

          {view === 'workspace' && (
            <button
              type="button"
              onClick={onReset}
              disabled={disabled}
              className="inline-flex items-center gap-1.5 border border-[#202923]/20 bg-white px-2.5 py-1.5 text-xs font-medium tracking-wide text-[#202923] transition-colors hover:border-[#202923]/45 hover:bg-[#EBE6D9]/50 disabled:cursor-not-allowed disabled:opacity-45 sm:px-3.5 sm:py-2"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
