import { useEffect } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/**
 * Makes every <section> inside <main> fit exactly one screen — no scrolling inside a section.
 *
 * For each section, in order:
 *   1. shrink the whole section a little (zoom) down to LEVELS[0].min
 *   2. hide optional content tagged  data-extra="1"  /  data-extra="2"  (see fit.css)
 *   3. shrink further, down to LEVELS[2].min
 * If it STILL does not fit, the section keeps natural height (data-fit="overflow") and the
 * page scrolls through it instead of clipping anything.
 *
 * Re-runs on resize, rotation, font load and after clicks (expanding things).
 * Manual trigger:  window.dispatchEvent(new Event('section:refit'))
 */

// CSS zoom can misbehave with fixed/3D layers in some browsers, so it is OFF by default.
// With it off, a section fits by hiding extras + tightening spacing (see fit.css).
const USE_ZOOM = false;

const LEVELS = [{ min: 0.9 }, { min: 0.82 }, { min: 0.7 }];
const OVERFLOW_ZOOM = 0.8; // used only when nothing fits
const TOLERANCE = 3; // px

function readTarget(): number {
  // 100svh = the smallest visible height, so it does not jump when mobile browser bars hide/show.
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;left:0;top:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
  document.body.appendChild(probe);
  const h = probe.getBoundingClientRect().height;
  probe.remove();
  return h || window.innerHeight;
}

function natural(el: HTMLElement): number {
  el.style.setProperty('height', 'auto', 'important');
  el.style.setProperty('min-height', '0', 'important');
  return el.getBoundingClientRect().height;
}

function finish(el: HTMLElement, zoom: number, target: number, state: 'ok' | 'overflow') {
  el.style.zoom = zoom === 1 ? '' : String(zoom);
  const px = `${Math.round((target / zoom) * 100) / 100}px`;
  el.style.setProperty('min-height', px, 'important');
  if (state === 'ok') el.style.setProperty('height', px, 'important');
  else el.style.setProperty('height', 'auto', 'important');
  el.dataset.fit = state;
  el.dataset.fitZoom = zoom.toFixed(2);
}

export function fitSection(el: HTMLElement, target: number) {
  const canZoom = USE_ZOOM && 'zoom' in document.documentElement.style;
  let lastLevel = 0;

  for (let level = 0; level < LEVELS.length; level++) {
    lastLevel = level;
    el.dataset.fitLevel = String(level);
    el.style.zoom = '';
    let zoom = 1;
    let h = natural(el);
    if (h <= target + TOLERANCE) return finish(el, 1, target, 'ok');
    if (!canZoom) continue;

    const minZoom = LEVELS[level].min;
    for (let i = 0; i < 6; i++) {
      zoom = Math.max(minZoom, Math.min(1, (zoom * target) / h * 0.985));
      el.style.zoom = String(zoom);
      h = natural(el);
      if (h <= target + TOLERANCE) return finish(el, zoom, target, 'ok');
      if (zoom <= minZoom) break;
    }
  }

  el.dataset.fitLevel = String(lastLevel);
  el.style.zoom = canZoom ? String(OVERFLOW_ZOOM) : '';
  return finish(el, canZoom ? OVERFLOW_ZOOM : 1, target, 'overflow');
}

export function useSectionFit(enabled = true) {
  useEffect(() => {
    if (!enabled) return;

    let raf = 0;
    let timer = 0;

    const run = () => {
      const target = readTarget();
      document
        .querySelectorAll<HTMLElement>('main > section:not([data-fit-skip])')
        .forEach((s) => fitSection(s, target));
      try {
        ScrollTrigger.refresh();
      } catch {
        /* ScrollTrigger not in use */
      }
    };

    const schedule = (delay = 0) => {
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
      timer = window.setTimeout(() => {
        raf = requestAnimationFrame(run);
      }, delay);
    };

    let lastW = window.innerWidth;
    const onResize = () => {
      // ignore pure height changes caused by mobile browser bars
      if (window.innerWidth === lastW && Math.abs(readTarget() - lastTarget) < 80) return;
      lastW = window.innerWidth;
      schedule(120);
    };
    let lastTarget = readTarget();
    const onResizeTracked = () => {
      onResize();
      lastTarget = readTarget();
    };

    const onClick = () => schedule(450);
    const onRefit = () => schedule(0);

    schedule(0);
    schedule(900); // after entrance animations / images
    schedule(2600);
    document.fonts?.ready.then(() => schedule(0));
    window.addEventListener('load', onRefit);
    window.addEventListener('resize', onResizeTracked);
    window.addEventListener('orientationchange', onRefit);
    window.addEventListener('section:refit', onRefit);
    document.addEventListener('click', onClick, true);

    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
      window.removeEventListener('load', onRefit);
      window.removeEventListener('resize', onResizeTracked);
      window.removeEventListener('orientationchange', onRefit);
      window.removeEventListener('section:refit', onRefit);
      document.removeEventListener('click', onClick, true);
      document
        .querySelectorAll<HTMLElement>('main > section')
        .forEach((s) => {
          s.style.removeProperty('height');
          s.style.removeProperty('min-height');
          s.style.zoom = '';
          delete s.dataset.fit;
          delete s.dataset.fitLevel;
          delete s.dataset.fitZoom;
        });
    };
  }, [enabled]);
}