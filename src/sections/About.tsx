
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
      className="relative h-svh min-h-0 overflow-hidden px-6 lg:pl-40 lg:pr-24 py-7 flex flex-col"
    >
      <div className="relative z-10 mx-auto w-full max-w-[1500px] flex-1 min-h-0 flex flex-col">

        {/* TOP IDENTIFIER */}
        <Reveal>
          <div className="flex items-center justify-between border-b border-line/50 pb-4">
            <div className="flex items-center gap-3">
              <span className="w-2 h-2 rounded-full bg-accent shadow-[0_0_10px_var(--accent)]" />
              <span className="font-mono text-xs tracking-[0.2em] text-text">
                PERSONAL / PROFILE
              </span>
            </div>

            <span className="font-mono text-[10px] tracking-widest text-text-dim">
              SRS — 2026
            </span>
          </div>
        </Reveal>

        {/* MAIN COMPOSITION */}
        <div className="flex-1 min-h-0 grid lg:grid-cols-12 gap-8 xl:gap-12 items-center py-8">

          {/* LEFT — INTRODUCTION */}
          <div className="lg:col-span-7 flex flex-col justify-center min-w-0">
            <Reveal delay={0.1}>
              <span className="font-mono text-xs tracking-[0.25em] text-accent">
                A LITTLE ABOUT ME
              </span>

              <h2 className="mt-6 font-semibold uppercase tracking-[-0.065em] leading-[0.88] text-[clamp(3.5rem,7.2vw,8rem)]">
                <span className="block text-text">I THINK.</span>
                <span className="block text-text">I EXPLORE.</span>
                <span className="block text-accent">I CREATE.</span>
              </h2>

              <div className="mt-8 max-w-xl">
                <p className="text-text-muted text-sm sm:text-base xl:text-lg leading-relaxed">
                  I'm a full-stack developer and creative engineer
                  interested in building things that go beyond the
                  ordinary web experience.
                </p>

                <p className="mt-4 text-text-muted text-sm sm:text-base leading-relaxed">
                  From real-time applications and geospatial systems
                  to interactive 3D environments, I enjoy exploring
                  the intersection of engineering and creativity.
                </p>
              </div>

              <div className="mt-9 flex items-center gap-4">
                <span className="h-px w-12 bg-accent" />
                <span className="font-mono text-[10px] tracking-[0.2em] text-text-dim">
                  ALWAYS BUILDING SOMETHING
                </span>
              </div>
            </Reveal>
          </div>

          {/* RIGHT — PERSONAL ELEMENTS */}
          <div className="lg:col-span-5 min-w-0 flex flex-col gap-5">

            {/* MUSIC */}
            <Reveal delay={0.2}>
              <div className="relative border-t border-line-strong pt-4">
                <div className="flex items-center justify-between mb-5">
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

                <div className="space-y-2">
                  {soundtracks.map((track, i) => (
                    <a
                      key={track.title}
                      href={track.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => playSelectSound()}
                      onMouseEnter={() => playHoverSound()}
                      className="group flex items-center gap-4 py-3 border-b border-line/40 hover:border-accent/60 transition-colors"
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
            <Reveal delay={0.3}>
              <div className="border-t border-line-strong pt-4">
                <div className="flex justify-between items-start mb-4">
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

                <div className="grid grid-cols-[1fr_130px] sm:grid-cols-[1fr_160px] gap-5 items-center">
                  <p className="text-sm leading-relaxed text-text-muted">
                    Real-time particle kinematics, GPU computing
                    and shader-driven visual experiments.
                  </p>

                  <div className="min-w-0">
                    <KineticSandbox />
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </div>

        {/* BOTTOM ACTIONS */}
        <Reveal delay={0.4}>
          <div className="flex flex-wrap items-center justify-between gap-5 border-t border-line/50 pt-5 pb-1">

            <div className="flex items-center gap-3">
              <span className="font-mono text-[10px] text-text-dim tracking-widest">
                END OF PROFILE
              </span>
              <span className="w-8 h-px bg-accent/60" />
            </div>

            <div className="flex flex-wrap items-center gap-3">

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
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-accent text-ink text-xs font-semibold hover:bg-accent-dim transition-colors"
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
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-line-strong text-text font-mono text-xs hover:border-accent hover:text-accent transition-all duration-200"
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
                className="inline-flex items-center gap-2 px-4 py-3 font-mono text-xs text-text-muted hover:text-accent transition-all duration-200"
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
