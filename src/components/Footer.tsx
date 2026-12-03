import { Magnetic } from './Magnetic';
import { playHoverSound, playSelectSound } from '../utils/audio';

export function Footer() {
  const scrollToTop = () => {
    playSelectSound();
    const hero = document.getElementById('hero');
    if (hero) {
      hero.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <footer className="relative z-20 w-full max-w-[1340px] mx-auto pt-4 pb-2 border-t border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-text-muted/75">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-center sm:text-left">
        <span className="h-px w-5 bg-accent hidden sm:inline-block" />
        <p className="mono-label text-[10px] tracking-[0.2em] uppercase">
          © {new Date().getFullYear()} SUVEER RAJ SINHA
        </p>
        <span className="hidden sm:inline text-white/15">//</span>
        <p className="mono-label text-[10px] tracking-[0.2em] uppercase text-text-muted/55">
          REACT • THREE.JS • GSAP • TAILWIND
        </p>
      </div>

      <Magnetic
        as="button"
        type="button"
        onClick={scrollToTop}
        onMouseEnter={playHoverSound}
        className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-lg border border-white/12 bg-[#0a0705] hover:border-accent text-[#ebe4d8]/85 hover:text-accent transition-colors group cursor-pointer"
        aria-label="Back to top"
      >
        <span className="mono-label text-[10px] font-semibold tracking-[0.2em] uppercase">
          RETURN TO TOP
        </span>
        <span className="w-5 h-5 rounded flex items-center justify-center bg-[#050302] border border-white/12 group-hover:border-accent/60 text-accent transition-transform duration-200 group-hover:-translate-y-0.5">
          <svg
            aria-hidden="true"
            className="w-3 h-3"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2.5"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 10l7-7m0 0l7 7m-7-7v18" />
          </svg>
        </span>
      </Magnetic>
    </footer>
  );
}