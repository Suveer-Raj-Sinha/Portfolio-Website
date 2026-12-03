import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function SectionBridge() {
  const bridgeRef = useRef<HTMLDivElement | null>(null);
  const horizonRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const beamRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = bridgeRef.current;
    if (!el) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: el,
          start: 'top 95%',
          end: 'bottom 5%',
          scrub: 0.6,
        },
      });

      // 1. Horizontal ember horizon sweeps open across the seam
      if (horizonRef.current) {
        tl.fromTo(
          horizonRef.current,
          { scaleX: 0.08, opacity: 0 },
          { scaleX: 1, opacity: 1, duration: 0.5, ease: 'power2.out' },
          0,
        ).to(
          horizonRef.current,
          { opacity: 0.25, duration: 0.5, ease: 'power2.in' },
          0.5,
        );
      }

      // 2. Center geometric ring expands & rotates
      if (ringRef.current) {
        tl.fromTo(
          ringRef.current,
          { scale: 0.4, rotate: -45, opacity: 0 },
          { scale: 1.15, rotate: 45, opacity: 0.9, duration: 0.55, ease: 'power2.out' },
          0,
        ).to(
          ringRef.current,
          { scale: 1.6, opacity: 0, duration: 0.45, ease: 'power2.in' },
          0.55,
        );
      }

      // 3. Vertical light conduit draws down into Manifesto
      if (beamRef.current) {
        tl.fromTo(
          beamRef.current,
          { scaleY: 0, opacity: 0.3 },
          { scaleY: 1, opacity: 1, duration: 1, ease: 'none' },
          0,
        );
      }
    }, el);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={bridgeRef} aria-hidden="true" className="section-bridge">
      {/* Deep obsidian dissolve overlapping both Hero bottom & Manifesto top */}
      <div className="section-bridge-void" />

      {/* Expanding horizontal ember horizon line */}
      <div ref={horizonRef} className="section-bridge-horizon" />

      {/* Center geometric reticle node */}
      <div ref={ringRef} className="section-bridge-ring">
        <span className="section-bridge-dot" />
      </div>

      {/* Vertical light thread */}
      <div className="section-bridge-track">
        <div ref={beamRef} className="section-bridge-beam" />
      </div>
    </div>
  );
}