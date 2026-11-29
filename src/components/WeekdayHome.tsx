import { ArrowRight, Users } from 'lucide-react';
import {
  SERIES_REGISTRY,
  WEEKDAY_ORDER,
} from '../weekdaySeries/seriesRegistry';
import type { WeekdayId } from '../weekdaySeries/types';

interface WeekdayHomeProps {
  activeSeriesId: WeekdayId | null;
  onSelectSeries: (seriesId: WeekdayId) => void;
  onOpenCollaborate: (initialTab?: 'host' | 'join') => void;
}

function SeriesEmblem({ seriesId, accent, highlight }: { seriesId: WeekdayId; accent: string; highlight: string }) {
  switch (seriesId) {
    case 'monday':
      // Editorial before -> after typographic scale bars
      return (
        <svg viewBox="0 0 120 48" className="h-11 w-28" aria-hidden="true">
          <rect x="2" y="14" width="38" height="6" fill="currentColor" opacity="0.22" />
          <line x1="2" y1="17" x2="40" y2="17" stroke={accent} strokeWidth="1.5" />
          <path d="M48 24 L62 24 M57 19 L62 24 L57 29" fill="none" stroke={accent} strokeWidth="2" />
          <rect x="70" y="10" width="46" height="12" fill={accent} />
          <rect x="70" y="28" width="32" height="6" fill={highlight} />
        </svg>
      );
    case 'tuesday':
      // Escalating pronunciation waveform bars (0.75x -> 1.0x -> 1.5x)
      return (
        <svg viewBox="0 0 120 48" className="h-11 w-28" aria-hidden="true">
          {[10, 18, 28, 20, 36, 26, 40, 22, 34, 16].map((h, i) => (
            <rect
              key={i}
              x={4 + i * 11.5}
              y={24 - h / 2}
              width="6"
              height={h}
              fill={i >= 6 ? accent : i >= 3 ? highlight : 'currentColor'}
              opacity={i < 3 ? 0.28 : 0.92}
            />
          ))}
        </svg>
      );
    case 'wednesday':
      // Conversational exchange speech frames
      return (
        <svg viewBox="0 0 120 48" className="h-11 w-28" aria-hidden="true">
          <rect x="4" y="6" width="66" height="16" fill="none" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.5" />
          <line x1="12" y1="14" x2="54" y2="14" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2" />
          <rect x="38" y="26" width="76" height="18" fill={accent} />
          <line x1="48" y1="35" x2="100" y2="35" stroke="#F5F2EA" strokeWidth="2" />
        </svg>
      );
    case 'thursday':
      // Spot-the-mistake diagnosis mark (X -> Check)
      return (
        <svg viewBox="0 0 120 48" className="h-11 w-28" aria-hidden="true">
          <rect x="4" y="10" width="46" height="28" fill="none" stroke={accent} strokeWidth="1.5" strokeDasharray="3 3" />
          <path d="M21 18 L33 30 M33 18 L21 30" stroke={accent} strokeWidth="2.2" />
          <path d="M56 24 L64 24" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
          <rect x="70" y="10" width="46" height="28" fill={highlight} />
          <path d="M84 25 L91 31 L104 18" fill="none" stroke="#F5F2EA" strokeWidth="2.4" />
        </svg>
      );
    case 'friday':
      // Ascending fluency staircase & speech flow arc
      return (
        <svg viewBox="0 0 120 48" className="h-11 w-28" aria-hidden="true">
          <rect x="6" y="32" width="22" height="10" fill="currentColor" opacity="0.2" />
          <rect x="34" y="22" width="26" height="20" fill={accent} opacity="0.72" />
          <rect x="66" y="10" width="48" height="32" fill={accent} />
          <path d="M12 26 Q 55 4, 108 16" fill="none" stroke={highlight} strokeWidth="2" />
        </svg>
      );
  }
}

export function WeekdayHome({
  activeSeriesId,
  onSelectSeries,
  onOpenCollaborate,
}: WeekdayHomeProps) {
  return (
    <section className="mx-auto w-full max-w-[1400px] px-5 py-10 sm:px-8 lg:py-12">
      {/* Editorial Hero Header */}
      <div className="mb-10 border-b border-[#202923]/14 pb-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p
              className="font-mono text-[11px] tracking-[0.18em] uppercase text-[#2E5A44]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              IELTS ALCHEMY · WEEKDAY CONTENT PRODUCTION STUDIO
            </p>
            <h1
              className="mt-2.5 text-4xl font-bold tracking-tight text-[#202923] sm:text-5xl lg:text-[54px] lg:leading-[1.05]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              What should we create today?
            </h1>
            <p className="mt-3 text-base text-[#202923]/72 sm:text-lg">
              Five days. Five ways to master English. One creative studio.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenCollaborate('host')}
              className="inline-flex items-center gap-2 bg-[#202923] px-4 py-2.5 text-xs font-medium tracking-wide text-[#F5F2EA] transition-colors hover:bg-[#2E5A44] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44]"
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Start Team Room</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenCollaborate('join')}
              className="inline-flex items-center gap-2 border border-[#202923]/22 bg-white px-4 py-2.5 text-xs font-medium tracking-wide text-[#202923] transition-colors hover:border-[#2E5A44] hover:text-[#2E5A44] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44]"
            >
              <span>Join with Invite Code</span>
            </button>
          </div>
        </div>
      </div>

      {/* Five Distinct Interactive Weekday Cards */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-5">
        {WEEKDAY_ORDER.map((id, idx) => {
          const cfg = SERIES_REGISTRY[id];
          const isCurrent = activeSeriesId === id;
          return (
            <article
              key={id}
              data-testid={`weekday-card-${id}`}
              className={`group flex flex-col justify-between border bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-22px_rgba(32,41,35,0.45)] ${
                isCurrent
                  ? 'border-[#202923] ring-1 ring-[#202923]'
                  : 'border-[#202923]/16 hover:border-[#202923]/45'
              }`}
            >
              <div>
                {/* Distinct Top Series Accent Band */}
                <div
                  className="h-1.5 w-full"
                  style={{ backgroundColor: cfg.palette.accent }}
                />

                <div
                  className="border-b border-[#202923]/10 px-5 py-4"
                  style={{ backgroundColor: cfg.palette.surface }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="font-mono text-[11px] font-medium tracking-[0.16em] uppercase"
                      style={{
                        fontFamily: 'var(--font-mono)',
                        color: cfg.palette.accent,
                      }}
                    >
                      0{idx + 1} · {cfg.weekday}
                    </span>
                    <span
                      className="font-mono text-[10px] tracking-[0.08em] uppercase text-[#202923]/60"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {cfg.formatBadge}
                    </span>
                  </div>

                  <div className="mt-4 flex items-center justify-between">
                    <SeriesEmblem
                      seriesId={id}
                      accent={cfg.palette.accent}
                      highlight={cfg.palette.highlight}
                    />
                  </div>
                </div>

                <div className="p-5">
                  <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-[#202923]/55">
                    {cfg.category}
                  </p>
                  <h2
                    className="mt-1 text-xl font-semibold tracking-tight text-[#202923]"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {cfg.seriesName}
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-[#202923]/75">
                    {cfg.description}
                  </p>
                </div>
              </div>

              <div className="border-t border-[#202923]/10 px-5 py-4">
                <button
                  type="button"
                  onClick={() => onSelectSeries(id)}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-semibold tracking-wide text-[#F5F2EA] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44]"
                  style={{ backgroundColor: cfg.palette.ink }}
                >
                  <span>Start Creating</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Compact Studio Capabilities Strip */}
      <div className="mt-10 grid grid-cols-1 gap-4 border-t border-[#202923]/12 pt-6 text-xs text-[#202923]/70 sm:grid-cols-3">
        <div>
          <p
            className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#2E5A44]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            Tailored Workflows
          </p>
          <p className="mt-1 leading-relaxed">
            Each weekday loads its own script structure, conditional form fields, hook templates, and visual identity.
          </p>
        </div>
        <div>
          <p
            className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#2E5A44]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            9:16 Reels Engine
          </p>
          <p className="mt-1 leading-relaxed">
            Compose scenes, edit subtitles, synthesize AI narration, and export 1080×1920 30 FPS videos locally in your browser.
          </p>
        </div>
        <div>
          <p
            className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#2E5A44]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            Serverless Peer-to-Peer Rooms
          </p>
          <p className="mt-1 leading-relaxed">
            Create a temporary WebRTC room where the Host browser coordinates live edits, roles, and reviews—then vanishes on close.
          </p>
        </div>
      </div>
    </section>
  );
}
