import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useDeviceCapability } from '../hooks/useDeviceCapability';

interface ProjectViewportProps {
  image: string;
  name: string;
  /** changes when the project changes: triggers the warp-in transition */
  activeKey: string;
  badge?: { text: string; color: 'emerald' | 'amber' | 'cyan' };
  sector: string;
  onSelect?: () => void;
}

const DOT: Record<string, string> = {
  emerald: 'bg-emerald-400',
  amber: 'bg-amber-400',
  cyan: 'bg-cyan-400',
};

/** The "observatory window": bezel readouts above, the screenshot inside a framed viewport. */
export function ProjectViewport({ image, name, activeKey, badge, sector, onSelect }: ProjectViewportProps) {
  const tiltRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const sweepRef = useRef<HTMLDivElement | null>(null);
  const { prefersReducedMotion } = useDeviceCapability();

  // Warp-in whenever the project changes
  useEffect(() => {
    if (prefersReducedMotion || !imgRef.current) return;
    const tl = gsap.timeline();
    tl.fromTo(
      imgRef.current,
      { opacity: 0, scale: 1.12, filter: 'blur(10px)' },
      { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.75, ease: 'power3.out' },
      0,
    );
    if (sweepRef.current) {
      tl.fromTo(
        sweepRef.current,
        { yPercent: -110, opacity: 0.9 },
        { yPercent: 110, opacity: 0, duration: 0.8, ease: 'power2.inOut' },
        0,
      );
    }
    return () => {
      tl.kill();
    };
  }, [activeKey, prefersReducedMotion]);

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || !tiltRef.current) return;
    const r = tiltRef.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    gsap.to(tiltRef.current, {
      rotateY: x * 5,
      rotateX: -y * 5,
      transformPerspective: 1200,
      duration: 0.35,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  };
  const onLeave = () => {
    if (prefersReducedMotion || !tiltRef.current) return;
    gsap.to(tiltRef.current, { rotateX: 0, rotateY: 0, duration: 0.6, ease: 'power3.out', overwrite: 'auto' });
  };

  const tick = 'absolute w-4 h-4 pointer-events-none border-accent';

  return (
    <div>
      {/* Bezel readouts */}
      <div className="flex items-center justify-between pb-2.5 font-mono text-[10px] tracking-[0.2em] text-text-dim">
        <span className="flex items-center gap-2">
          <span className={`w-1.5 h-1.5 rounded-full animate-pulse ${DOT[badge?.color ?? 'amber']}`} />
          <span className="text-text-muted">{badge?.text ?? 'PROJECT'}</span>
        </span>
        <span>SECTOR {sector}</span>
      </div>

      <div
        ref={tiltRef}
        role={onSelect ? 'button' : undefined}
        tabIndex={onSelect ? 0 : undefined}
        aria-label={onSelect ? `Open architecture specs for ${name}` : undefined}
        onClick={onSelect}
        onKeyDown={(e) => {
          if (onSelect && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onSelect();
          }
        }}
        onMouseMove={onMove}
        onMouseLeave={onLeave}
        className={`group relative aspect-video rounded-xl border border-line-strong bg-ink/70 overflow-hidden will-change-transform ${
          onSelect ? 'cursor-pointer' : ''
        }`}
        style={{
          transformStyle: 'preserve-3d',
          boxShadow:
            '0 30px 80px -30px rgba(0,0,0,0.8), 0 0 70px -20px color-mix(in srgb, var(--color-accent) 35%, transparent)',
        }}
      >
        <img
          ref={imgRef}
          key={image}
          src={image}
          alt={`${name} screenshot`}
          className="absolute inset-0 w-full h-full object-cover object-top select-none"
          draggable={false}
        />

        {/* Scanlines + vignette */}
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.12]"
          style={{
            background:
              'repeating-linear-gradient(to bottom, rgba(255,255,255,0.5) 0px, rgba(255,255,255,0.5) 1px, transparent 1px, transparent 4px)',
          }}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: 'radial-gradient(ellipse at center, transparent 60%, rgba(0,0,0,0.45) 100%)' }}
        />

        {/* Warp sweep */}
        <div
          ref={sweepRef}
          className="absolute inset-x-0 top-0 h-1/3 pointer-events-none opacity-0"
          style={{
            background:
              'linear-gradient(to bottom, transparent, color-mix(in srgb, var(--color-accent) 40%, transparent), transparent)',
          }}
        />

        {/* Corner ticks */}
        <span className={`${tick} top-2 left-2 border-t border-l`} />
        <span className={`${tick} top-2 right-2 border-t border-r`} />
        <span className={`${tick} bottom-2 left-2 border-b border-l`} />
        <span className={`${tick} bottom-2 right-2 border-b border-r`} />

        {onSelect && (
          <div className="absolute bottom-4 right-4 px-3 py-1.5 rounded-full bg-ink/90 backdrop-blur-md border border-line/80 text-[10px] font-mono tracking-wider text-accent opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300">
            OPEN ARCHITECTURE SPECS →
          </div>
        )}
      </div>
    </div>
  );
}
