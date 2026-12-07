import type { MouseEvent } from 'react';
import { Reveal } from '../components/Reveal';
import { Magnetic } from '../components/Magnetic';
import { KineticSandbox } from '../components/KineticSandbox';
import { profile, soundtracks } from '../data/profile';
import { triggerOpenTerminal } from '../utils/events';
import { showToast } from '../hooks/useToast';
import {
  playHoverSound,
  playSelectSound,
  playSuccessSound,
} from '../utils/audio';

function moveMagnetic(e: MouseEvent<HTMLElement>) {
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();

  const x = e.clientX - rect.left - rect.width / 2;
  const y = e.clientY - rect.top - rect.height / 2;

  el.style.transform = `translate(${x * 0.14}px, ${y * 0.14}px)`;
}

function resetMagnetic(e: MouseEvent<HTMLElement>) {
  e.currentTarget.style.transform = 'translate(0, 0)';
}

const magneticProps = {
  onMouseMove: moveMagnetic,
  onMouseLeave: resetMagnetic,
};

export function About() {
  return (
    <section
      id="about"
      className="relative min-h-svh overflow-x-clip px-5 sm:px-10 lg:pl-40 lg:pr-24 pt-20 pb-6 md:pt-24 lg:pb-8 flex flex-col"
    >
      <div className="relative z-10 mx-auto w-full max-w-[1500px] flex-1 min-h-0 flex flex-col">

        {/* EYEBROW (same pattern as the other sections) */}
        <Reveal>
          <div className="flex items-center gap-4">
            <span className="font-mono text-xs tracking-[0.25em] text-accent">
              05
            </span>
            <span className="font-mono text-xs tracking-[0.25em] text-text-muted">
              — A LITTLE ABOUT ME
            </span>
            <span
              className="h-px w-40"
              style={{
                background:
                  'linear-gradient(90deg, var(--color-accent), transparent)',
                opacity: 0.55,
              }}
            />
          </div>
        </Reveal>

        {/* MAIN COMPOSITION */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-6 lg:gap-8 xl:gap-12 items-center py-3 lg:py-6">

          {/* LEFT — INTRODUCTION */}
          <div className="lg:col-span-7 flex flex-col justify-center min-w-0">
            <Reveal delay={0.1}>
              <h2 className="font-semibold uppercase tracking-[-0.065em] leading-[0.88] text-[clamp(2.6rem,min(14vw,7.5svh),4.5rem)] md:text-[clamp(3rem,min(11vw,8svh),6rem)] lg:text-[clamp(3.5rem,7.2vw,8rem)]">
                <span className="block text-text">I THINK.</span>
                <span className="block text-text">I EXPLORE.</span>
                <span className="block text-accent">I CREATE.</span>
              </h2>

              <div className="mt-4 lg:mt-8 max-w-xl">
                <p className="text-text-muted text-sm sm:text-base xl:text-lg leading-relaxed">
                  I'm a full-stack developer and creative engineer
                  interested in building things that go beyond the
                  ordinary web experience.
                </p>

                <p data-extra="2" className="mt-3 lg:mt-4 text-text-muted text-sm sm:text-base leading-relaxed">
                  From real-time applications and geospatial systems
                  to interactive 3D environments, I enjoy exploring
                  the intersection of engineering and creativity.
                </p>
              </div>
            </Reveal>
          </div>

          {/* RIGHT — PERSONAL ELEMENTS (glass panels so text stays readable over the galaxy) */}
          <div className="lg:col-span-5 min-w-0 flex flex-col gap-3 lg:gap-4">

            {/* MUSIC */}
            <Reveal delay={0.2}>
              <div className="rounded-xl border border-line/60 bg-black/35 backdrop-blur-sm p-4 lg:p-5">
                <div className="flex items-center justify-between mb-2 lg:mb-3">
                  <div>
                    <span className="font-mono text-[10px] tracking-[0.2em] text-accent">
                      01 / PERSONAL SOUNDTRACK
                    </span>
                    <h3 className="text-xl sm:text-2xl font-medium text-text mt-1">
                      On Repeat.
                    </h3>
                  </div>

                  <span className="text-2xl text-accent">♫</span>
                </div>

                <div>
                  {soundtracks.map((track, i) => (
                    <a
                      key={track.title}
                      href={track.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => playSelectSound()}
                      onMouseEnter={() => playHoverSound()}
                      className="group flex items-center gap-4 py-2.5 lg:py-3 border-t border-line/40 hover:border-accent/60 transition-colors"
                    >
                      <span className="font-mono text-[10px] text-text-dim">
                        0{i + 1}
                      </span>

                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-text group-hover:text-accent transition-colors truncate">
                          {track.title}
                        </p>
                        <p className="text-xs text-text-dim mt-1 truncate">
                          {track.artist}
                        </p>
                      </div>

                      <span className="text-accent opacity-50 group-hover:opacity-100 group-hover:translate-x-1 transition-all">
                        ↗
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            </Reveal>

            {/* CURRENT OBSESSION */}
            <div data-extra="1">
            <Reveal delay={0.3}>
              <div className="rounded-xl border border-line/60 bg-black/35 backdrop-blur-sm p-4 lg:p-5">
                <div className="flex justify-between items-start mb-3 lg:mb-4">
                  <div>
                    <span className="font-mono text-[10px] tracking-[0.2em] text-accent">
                      02 / CURRENT OBSESSION
                    </span>
                    <h3 className="text-xl sm:text-2xl font-medium text-text mt-1">
                      In the works.
                    </h3>
                  </div>

                  <span className="font-mono text-[9px] text-emerald-400 border border-emerald-400/30 px-2 py-1">
                    ACTIVE
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[1fr_160px] gap-5 items-center">
                  <p className="text-sm leading-relaxed text-text-muted">
                    Real-time particle kinematics, GPU computing
                    and shader-driven visual experiments.
                  </p>

                  <div className="min-w-0 hidden sm:block">
                    <KineticSandbox />
                  </div>
                </div>
              </div>
            </Reveal>
            </div>
          </div>
        </div>

        {/* BOTTOM BAR: no hairline, nothing to form a seam */}
        <Reveal delay={0.4}>
          <div className="flex flex-wrap items-center justify-between gap-3 lg:gap-5">

            <div data-extra="2" className="hidden sm:flex items-center gap-4">
              <span className="h-px w-12 bg-accent" />
              <span className="font-mono text-[10px] tracking-[0.2em] text-text-dim">
                ALWAYS BUILDING SOMETHING
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 w-full sm:flex sm:flex-wrap sm:items-center sm:gap-3 sm:w-auto">

              {/* RESUME */}
              <Magnetic
                href={profile.resumeUrl}
                download
                onClick={() => {
                  playSuccessSound();
                  showToast(
                    'INITIALIZING RESUME DOWNLOAD // RESUME.PDF',
                    'success'
                  );
                }}
                onMouseEnter={() => playHoverSound()}
                className="col-span-2 justify-center inline-flex items-center gap-2 px-5 py-2.5 lg:py-3 rounded-full bg-accent text-ink text-xs font-semibold hover:bg-accent-dim transition-colors"
              >
                <span>↓</span>
                DOWNLOAD RESUME
              </Magnetic>

              {/* TERMINAL */}
              <button
                type="button"
                {...magneticProps}
                onClick={() => {
                  playSelectSound();
                  triggerOpenTerminal('cat bio.txt');
                  showToast('LAUNCHING TERMINAL // cat bio.txt', 'accent');
                }}
                onMouseEnter={() => playHoverSound()}
                className="justify-center inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 lg:py-3 rounded-full border border-line-strong text-text font-mono text-xs hover:border-accent hover:text-accent transition-all duration-200"
              >
                <span className="text-accent">&gt;_</span>
                CAT BIO.TXT
              </button>

              {/* CONTACT */}
              <a
                href="#contact"
                {...magneticProps}
                onClick={() => playSelectSound()}
                onMouseEnter={() => playHoverSound()}
                className="justify-center inline-flex items-center gap-2 px-4 py-2.5 lg:py-3 font-mono text-xs text-text-muted hover:text-accent transition-all duration-200"
              >
                LET'S TALK <span className="text-accent">↗</span>
              </a>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}