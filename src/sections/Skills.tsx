import { SplitText } from '../components/SplitText';
import { SkillGraph } from '../components/SkillGraph';
import { ALL_TECHNOLOGIES } from '../data/technologies';

export function Skills() {
  return (
    <section
      id="skills"
      // Removed: lg:aspect-video, lg:max-h-screen, overflow-hidden, bg-ink.
      // The 16:9 box made the section shorter than the screen on tall/narrow windows
      // and clipped the orbit; the solid background drew a visible block.
      // overflow-x-clip prevents sideways scroll but lets glows bleed up/down.
      // NOTE: the padding classes were corrupted ("spt-20", "lg:pb-6m:px-10") - restored here.
      className="skills-section relative w-full min-h-svh overflow-x-clip flex flex-col justify-between px-5 sm:px-10 lg:pl-36 lg:pr-20 pt-20 pb-6 md:pt-24 lg:pt-20 lg:pb-6"
    >
      {/* Atmosphere, top/bottom seams and blueprint hairlines removed:
          the shared page background + moving glow now handle all of that. */}

      {/* Main Split Stage: Left Editorial HUD + Right Orbital Core */}
      <div className="relative z-10 my-auto w-full flex-1 flex flex-col justify-center min-h-0 gap-3 lg:gap-0">
        <div className="w-full max-w-[1340px] mx-auto mb-1 lg:mb-4 flex items-end justify-between gap-4 pointer-events-none">
          <div>
            <div className="flex items-center gap-3 mb-2 lg:mb-1">
              <span className="mono-label text-[10px] sm:text-[11px] tracking-[0.3em] uppercase text-text-muted">
                <span className="text-accent">03</span> — TECHNICAL ARCHITECTURE
              </span>
              <span className="skills-accent-line" />
            </div>

            <h2 className="skills-display uppercase leading-[0.88] tracking-tight text-[clamp(2rem,8.6vw,3.2rem)] lg:text-[clamp(2.1rem,4.2vw,4rem)]">
              <SplitText as="span" trigger="scroll" stagger={0.03} duration={0.65}>
                {'SYSTEMS &'}
              </SplitText>{' '}
              <span className="text-accent">CRAFT.</span>
            </h2>
          </div>

          <span className="hidden xl:inline mono-label text-[10px] tracking-[0.24em] uppercase text-text-muted/60 pb-1">
            [ SELECT ORBITAL DOMAIN OR INSPECT NODE ]
          </span>
        </div>

        <SkillGraph />
      </div>

      {/* Bottom Telemetry Strip */}
      <div data-extra="2" className="relative z-20 hidden md:flex items-center justify-between pt-5 lg:pt-3 pointer-events-none">
        <div className="flex items-center gap-3">
          <span className="h-px w-6 bg-accent" />
          <span className="mono-label text-[10px] sm:text-[11px] uppercase tracking-[0.24em] sm:tracking-[0.28em] text-text-muted">
            <span className="sm:hidden">SYS_MAP // TECH TREE</span>
            <span className="hidden sm:inline">SYS_MAP // ONE COMPREHENSIVE TECHNOLOGY TREE</span>
          </span>
        </div>

        <span className="hidden md:inline mono-label text-[10px] tracking-[0.24em] uppercase text-text-muted/65">
          6 BRANCHES • <span className="text-accent">{ALL_TECHNOLOGIES.length} NODES</span>
        </span>
      </div>

      {/* Right-Edge Vertical Counter */}
      <div
        aria-hidden="true"
        className="skills-vertical-index mono-label hidden md:flex items-center gap-3 text-[11px] tracking-[0.3em] text-text-muted"
      >
        <span>
          <span className="text-accent">03</span> / 07
        </span>
      </div>
    </section>
  );
}