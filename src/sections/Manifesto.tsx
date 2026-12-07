import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Reveal } from '../components/Reveal';
import { SplitText } from '../components/SplitText';
import { useDeviceCapability } from '../hooks/useDeviceCapability';
import Manifesto3DBackground from '../components/manifesto3d/Manifesto3DBackground';

gsap.registerPlugin(ScrollTrigger);

const DOMAINS = [
  'Full-Stack Development',
  'AI & Machine Learning',
  'Cloud Engineering',
  '3D & WebGL',
  'Interactive Experiences',
];

const CYCLE_WORDS = [
  'FULL-STACK',
  'AI-POWERED',
  'IMMERSIVE',
];

export function Manifesto() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const cycleRef = useRef<HTMLSpanElement | null>(null);
  const { prefersReducedMotion, ready } = useDeviceCapability();
  const [accentHex, setAccentHex] = useState('#f08a2e');

  // Sync 3D sphere colors with the active theme.
  // Your stylesheet defines --color-accent (not --accent), so read that first.
  useEffect(() => {
    const readThemeColor = () => {
      const styles = getComputedStyle(document.documentElement);
      const val =
        styles.getPropertyValue('--color-accent').trim() ||
        styles.getPropertyValue('--accent').trim();
      if (val) setAccentHex(val);
    };

    readThemeColor();
    const observer = new MutationObserver(readThemeColor);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['style', 'class', 'data-theme'],
    });
    return () => observer.disconnect();
  }, []);

  // Smooth scroll-linked cross-fade & lift between Hero -> Manifesto -> Next Section
  useEffect(() => {
    if (!ready || prefersReducedMotion || !sectionRef.current || !contentRef.current) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        contentRef.current,
        { opacity: 0.25, y: 36 },
        {
          opacity: 1,
          y: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 85%',
            end: 'top 25%',
            scrub: 0.6,
          },
        },
      );
    }, sectionRef);

    return () => ctx.revert();
  }, [ready, prefersReducedMotion]);

  // Cycling discipline word
  useEffect(() => {
    if (!ready || !cycleRef.current) return;
    const el = cycleRef.current;

    if (prefersReducedMotion) {
      el.textContent = CYCLE_WORDS[0];
      gsap.set(el, { autoAlpha: 1, y: 0 });
      return;
    }

    let idx = 0;
    el.textContent = CYCLE_WORDS[0];
    gsap.set(el, { autoAlpha: 0, y: 12 });

    const ctx = gsap.context(() => {
      const step = () => {
        gsap.timeline()
          .to(el, {
            autoAlpha: 1,
            y: 0,
            duration: 0.45,
            ease: 'power2.out',
          })
          .to(el, {
            autoAlpha: 0,
            y: -10,
            duration: 0.35,
            ease: 'power2.in',
            delay: 1.8,
            onComplete() {
              idx = (idx + 1) % CYCLE_WORDS.length;
              el.textContent = CYCLE_WORDS[idx];
              gsap.set(el, { y: 12 });
              step();
            },
          });
      };

      step();
    });

    return () => ctx.revert();
  }, [ready, prefersReducedMotion]);

  return (
    <section
      ref={sectionRef}
      id="manifesto"
      // aspect-video + overflow-hidden removed: they forced a 16:9 box and clipped
      // the 3D sphere at the section edges. overflow-x-clip stops sideways scroll
      // while letting the sphere bleed up/down into neighbouring sections.
      className="manifesto-section relative w-full min-h-svh overflow-x-clip flex flex-col justify-between gap-5 md:gap-10 lg:gap-0 px-5 sm:px-10 lg:pl-36 lg:pr-20 pt-20 pb-6 sm:pt-24 md:pb-12 lg:py-14"
    >
      {/* Real-time 3D hollow geometric spheres */}
      <Manifesto3DBackground accentColor={accentHex} />

      {/* Blueprint hairline grid removed: it drew boxy lines that broke continuity */}

      {/* Top Section Index */}
      <div className="relative z-10 flex items-center gap-4">
        <span className="mono-label text-[11px] sm:text-xs tracking-[0.3em] uppercase text-text-muted">
          <span className="text-accent">02</span> — THE MANIFESTO
        </span>
        <span className="manifesto-accent-line" />
      </div>

      {/* Center Split */}
      <div
        ref={contentRef}
        className="relative z-10 my-auto grid grid-cols-1 lg:grid-cols-12 items-end gap-5 md:gap-7 lg:gap-10"
      >
        <div className="lg:col-span-8">
          <h2 className="manifesto-display uppercase leading-[0.88] tracking-tight text-[clamp(2.5rem,11vw,3.8rem)] md:text-[clamp(3rem,min(9vw,7.5svh),5.8rem)] lg:text-[clamp(2.8rem,6vw,6rem)]">
            <SplitText as="span" trigger="scroll" stagger={0.03} duration={0.7}>
              {"I don’t just build"}
            </SplitText>{' '}
            <span className="text-accent">websites.</span>{' '}
            <SplitText as="span" trigger="scroll" stagger={0.03} duration={0.7}>
              {"I build experiences that feel alive."}
            </SplitText>
          </h2>

          {/* Animated Cycling Focus Word (strictly clipped inside row) */}
          <div
            aria-hidden="true"
            data-extra="2"
            className="mt-4 lg:mt-7 flex items-center gap-3 sm:gap-3.5 h-9 overflow-hidden"
          >
            <span className="mono-label text-[11px] uppercase tracking-[0.28em] text-text-muted">
              Focus //
            </span>
            <div className="relative h-8 overflow-hidden flex items-center">
              <span
                ref={cycleRef}
                className="manifesto-display text-2xl sm:text-3xl md:text-4xl lg:text-3xl text-accent tracking-wider leading-none"
                style={{ opacity: 0 }}
              >
                {CYCLE_WORDS[0]}
              </span>
            </div>
          </div>

          <p className="sr-only">
            Focus areas: {CYCLE_WORDS.join(', ')}
          </p>
        </div>

        {/* Right Philosophy Copy + Domain Pills */}
        <div className="lg:col-span-4 space-y-5">
          <Reveal delay={0.1}>
            <div className="space-y-3 text-[0.95rem] md:text-[1.1rem] lg:text-[0.95rem] leading-[1.65] text-text-muted manifesto-copy">
              <p>
                I believe technology should be more than functional. It should be{' '}
                <span className="text-accent font-medium">intuitive, expressive</span>, and{' '}
                <span className="text-accent font-medium">memorable.</span>
              </p>
              <p data-extra="1">
                Bringing together code, data, and the real world — every interaction should have a reason to exist.
              </p>
            </div>
          </Reveal>

          <div data-extra="2">
          <Reveal delay={0.18} className="flex flex-wrap gap-1.5 sm:gap-2">
            {DOMAINS.map((domain) => (
              <span
                key={domain}
                className="mono-label manifesto-pill border border-line-strong rounded-full px-2.5 sm:px-3 py-1 text-text-muted text-[10.5px] sm:text-[11px] md:text-xs lg:text-[11px]"
              >
                {domain}
              </span>
            ))}
          </Reveal>
          </div>
        </div>
      </div>

      {/* Bottom Tagline */}
      <div data-extra="2" className="relative z-10 hidden md:flex items-center gap-4">
        <span className="h-px w-6 bg-accent" />
        <span className="mono-label text-[11px] uppercase tracking-[0.28em] text-text-muted">
          Built with intention.
        </span>
      </div>

      {/* Right-Edge Vertical Counter */}
      <div
        aria-hidden="true"
        className="manifesto-vertical-index mono-label hidden md:flex items-center gap-3 text-[11px] tracking-[0.3em] text-text-muted"
      >
        <span>
          <span className="text-accent">02</span> / 07
        </span>
      </div>
    </section>
  );
}