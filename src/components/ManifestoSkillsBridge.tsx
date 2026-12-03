import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function ManifestoSkillsBridge() {
  const bridgeRef = useRef<HTMLDivElement | null>(null);
  const horizonRef = useRef<HTMLDivElement | null>(null);
  const nodeRef = useRef<HTMLDivElement | null>(null);
  const beamRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = bridgeRef.current;
    if (!el) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: el,
          start: 'top 92%',
          end: 'bottom 8%',
          scrub: 0.6,
        },
      });

      // 1. Subtle architectural horizon sweeps across the seam
      if (horizonRef.current) {
        tl.fromTo(
          horizonRef.current,
          { scaleX: 0.12, opacity: 0 },
          { scaleX: 1, opacity: 0.85, duration: 0.5, ease: 'power2.out' },
          0,
        ).to(
          horizonRef.current,
          { opacity: 0.2, duration: 0.5, ease: 'power2.in' },
          0.5,
        );
      }

      // 2. Orbital waypoint pulse shifts from left sphere axis toward right astrolabe axis
      if (nodeRef.current) {
        tl.fromTo(
          nodeRef.current,
          { xPercent: -120, scale: 0.5, opacity: 0 },
          { xPercent: 120, scale: 1.05, opacity: 0.95, duration: 0.85, ease: 'power1.inOut' },
          0.05,
        ).to(
          nodeRef.current,
          { opacity: 0, scale: 0.7, duration: 0.15 },
          0.9,
        );
      }

      // 3. Vertical telemetry thread drops down toward Skills
      if (beamRef.current) {
        tl.fromTo(
          beamRef.current,
          { scaleY: 0, opacity: 0.25 },
          { scaleY: 1, opacity: 1, duration: 1, ease: 'none' },
          0,
        );
      }
    }, el);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={bridgeRef} aria-hidden="true" className="ms-bridge">
      {/* Soft obsidian dissolve overlapping Manifesto's bottom sphere & Skills' top edge */}
      <div className="ms-bridge-void" />

      {/* Extra-soft radial mask on the bottom-left where Manifesto's 3D sphere sits */}
      <div className="ms-bridge-sphere-mask" />

      {/* Horizontal architectural horizon line */}
      <div ref={horizonRef} className="ms-bridge-horizon" />

      {/* Traveling orbital telemetry node */}
      <div ref={nodeRef} className="ms-bridge-node">
        <span className="ms-bridge-node-core" />
      </div>

      {/* Vertical conduit thread */}
      <div className="ms-bridge-track">
        <div ref={beamRef} className="ms-bridge-beam" />
      </div>
    </div>
  );
}