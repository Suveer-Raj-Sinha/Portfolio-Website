import { useEffect, useMemo, useRef, useState } from 'react';
import { ProjectDrawer } from '../components/ProjectDrawer';
import { ProjectViewport } from '../components/ProjectViewport';
import {
  projects,
  featuredProjects,
  PROJECT_CATEGORIES,
  ALL_PROJECT_TECHNOLOGIES,
  type Project,
  type ProjectCategory,
} from '../data/projects';
import { playSelectSound } from '../utils/audio';

interface ProjectsPageProps {
  onNavigateHome?: () => void;
}

type SortKey = 'featured' | 'newest' | 'az';

const CATS = PROJECT_CATEGORIES.filter((c) => c !== 'All');
const techOf = (p: Project) => p.technologies ?? p.tech;
const num = (n: number) => String(n).padStart(2, '0');

const STATUS_COLOR: Record<string, string> = {
  emerald: '#34d399',
  amber: 'var(--color-accent)',
  cyan: '#22d3ee',
};
const colorOf = (p: Project) => STATUS_COLOR[p.statusBadge?.color ?? 'amber'];

/* ═══════════════════════════ FEATURED BANNER ═══════════════════════════ */

function FeaturedBanner({ onOpen }: { onOpen: (p: Project) => void }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const total = featuredProjects.length;
  const p = featuredProjects[i % total];

  useEffect(() => {
    if (paused || total < 2) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => setI((n) => (n + 1) % total), 7000);
    return () => window.clearInterval(id);
  }, [paused, total, i]);

  if (!p) return null;
  const tags = techOf(p);

  return (
    <section
      aria-label="Featured builds"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="rounded-2xl border border-line/60 bg-black/35 backdrop-blur-sm p-5 lg:p-7"
    >
      <div className="grid lg:grid-cols-12 gap-6 lg:gap-10 items-center">
        <div className="lg:col-span-7 min-w-0">
          <ProjectViewport
            image={p.image}
            name={p.name}
            activeKey={p.id}
            badge={p.statusBadge}
            sector={`${num((i % total) + 1)} / ${num(total)}`}
            onSelect={() => onOpen(p)}
          />
        </div>

        <div className="lg:col-span-5 min-w-0">
          <p className="font-mono text-[10px] tracking-[0.25em] text-accent mb-3">FEATURED BUILD // SPEC {p.index}</p>
          <h2 className="font-semibold tracking-tight text-3xl lg:text-4xl">{p.name}</h2>
          <p className="mt-1.5 font-mono text-xs text-text-muted tracking-wide">{p.category}</p>
          <p className="mt-4 text-sm text-text-muted leading-relaxed line-clamp-4">{p.description}</p>

          <div className="mt-5 flex flex-wrap gap-1.5">
            {tags.map((t) => (
              <span key={t} className="mono-label text-[11px] border border-line rounded-full px-2.5 py-0.5">
                {t}
              </span>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onOpen(p)}
              className="bg-accent text-ink font-semibold px-5 py-2.5 rounded-full text-xs hover:bg-accent-hover transition-colors cursor-pointer"
            >
              Architecture Specs →
            </button>
            {p.liveUrl && (
              <a
                href={p.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="border border-line-strong px-4 py-2.5 rounded-full text-xs text-text hover:border-accent hover:text-accent transition-colors"
              >
                Live demo ↗
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Progress segments */}
      <div className="mt-6 flex items-center gap-2" role="tablist" aria-label="Choose featured build">
        {featuredProjects.map((fp, idx) => {
          const on = idx === i % total;
          return (
            <button
              key={fp.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => {
                playSelectSound();
                setI(idx);
              }}
              className="group flex-1 text-left cursor-pointer"
            >
              <span className={`block h-0.5 rounded-full transition-colors ${on ? 'bg-accent' : 'bg-line-strong group-hover:bg-text-dim'}`} />
              <span
                className={`mt-2 block font-mono text-[10px] tracking-wider ${
                  on ? 'text-accent' : 'text-text-dim group-hover:text-text-muted'
                }`}
              >
                {num(idx + 1)} · {fp.name.toUpperCase()}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* ═══════════════════════════ STACK COVERAGE MATRIX ═══════════════════════════ */

function StackMatrix({
  visible,
  selected,
  onToggleTech,
  onOpen,
}: {
  visible: Set<string>;
  selected: string[];
  onToggleTech: (t: string) => void;
  onOpen: (p: Project) => void;
}) {
  const [all, setAll] = useState(false);
  const rows = useMemo(
    () =>
      ALL_PROJECT_TECHNOLOGIES.map((t) => ({
        t,
        n: projects.filter((p) => techOf(p).includes(t)).length,
      })).sort((a, b) => b.n - a.n || a.t.localeCompare(b.t)),
    [],
  );
  const shown = all ? rows : rows.slice(0, 10);
  const cols = `minmax(130px,200px) repeat(${projects.length}, minmax(0,1fr)) 40px`;

  return (
    <div className="rounded-2xl border border-line/60 bg-black/35 backdrop-blur-sm p-4 lg:p-5 overflow-x-auto">
      <div className="min-w-[560px]">
        <div className="grid items-end gap-2 pb-3 border-b border-line/50" style={{ gridTemplateColumns: cols }}>
          <span className="font-mono text-[10px] tracking-[0.2em] text-text-dim">STACK COVERAGE</span>
          {projects.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onOpen(p)}
              title={`Open ${p.name}`}
              className={`font-mono text-[10px] tracking-wider text-center truncate cursor-pointer transition-colors ${
                visible.has(p.id) ? 'text-text hover:text-accent' : 'text-text-dim/50'
              }`}
            >
              {p.name}
            </button>
          ))}
          <span className="font-mono text-[10px] text-text-dim text-right">#</span>
        </div>

        {shown.map(({ t, n }) => {
          const sel = selected.includes(t);
          return (
            <div
              key={t}
              className={`grid items-center gap-2 py-1.5 border-b border-line/20 ${sel ? 'bg-accent/10' : ''}`}
              style={{ gridTemplateColumns: cols }}
            >
              <button
                type="button"
                onClick={() => onToggleTech(t)}
                className={`text-left font-mono text-xs truncate cursor-pointer transition-colors ${
                  sel ? 'text-accent' : 'text-text-muted hover:text-text'
                }`}
              >
                {t}
              </button>
              {projects.map((p) => {
                const has = techOf(p).includes(t);
                return (
                  <span key={p.id} className="flex justify-center">
                    <span
                      className={`block rounded-full ${has ? 'w-2.5 h-2.5' : 'w-1 h-1 bg-line-strong'}`}
                      style={has ? { background: colorOf(p), opacity: visible.has(p.id) ? 1 : 0.25 } : undefined}
                    />
                  </span>
                );
              })}
              <span className="font-mono text-[10px] text-text-dim text-right">{n}</span>
            </div>
          );
        })}

        {rows.length > 10 && (
          <button
            type="button"
            onClick={() => setAll((a) => !a)}
            className="mt-3 font-mono text-[11px] text-text-muted hover:text-accent cursor-pointer"
          >
            {all ? 'Show fewer ▴' : `Show all ${rows.length} ▾`}
          </button>
        )}
      </div>
    </div>
  );
}

/* ═════════════════════════════ PROJECT CARD ═════════════════════════════ */

function Card({ p, onOpen }: { p: Project; onOpen: () => void }) {
  const tags = techOf(p);
  return (
    <article className="group flex flex-col h-full rounded-2xl border border-line/60 hover:border-accent/50 bg-black/35 backdrop-blur-sm overflow-hidden transition-colors duration-300">
      <button
        type="button"
        onClick={onOpen}
        className="relative block aspect-video overflow-hidden text-left cursor-pointer"
        aria-label={`Open architecture specs for ${p.name}`}
      >
        <img
          src={p.image}
          alt={`${p.name} screenshot`}
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
        />
        <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
        <span className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between font-mono text-[10px] tracking-wider">
          <span className="flex items-center gap-1.5 text-text">
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: colorOf(p) }} />
            {p.statusBadge?.text ?? p.status.toUpperCase()}
          </span>
          <span className="text-text-muted">SPEC // {p.index}</span>
        </span>
      </button>

      <div className="flex flex-col flex-1 p-5">
        <p className="font-mono text-[10px] tracking-wider text-text-dim mb-1 line-clamp-1">{p.category}</p>
        <h3 className="text-xl font-semibold tracking-tight">{p.name}</h3>
        <p className="mt-2 text-sm text-text-muted leading-relaxed line-clamp-3">{p.description}</p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {tags.slice(0, 4).map((t) => (
            <span key={t} className="mono-label text-[11px] border border-line rounded-full px-2.5 py-0.5">
              {t}
            </span>
          ))}
          {tags.length > 4 && (
            <span className="mono-label text-[11px] text-text-dim px-1.5 py-0.5">+{tags.length - 4}</span>
          )}
        </div>

        <div className="mt-auto pt-5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpen}
            className="bg-accent text-ink font-semibold px-4 py-2 rounded-full text-xs hover:bg-accent-hover transition-colors cursor-pointer"
          >
            Architecture Specs →
          </button>
          {p.liveUrl && (
            <a
              href={p.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="border border-line-strong px-3.5 py-2 rounded-full text-xs text-text hover:border-accent hover:text-accent transition-colors"
            >
              Live ↗
            </a>
          )}
          <a
            href={p.codeUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${p.name} source code`}
            className="ml-auto w-9 h-9 rounded-full border border-line hover:border-accent text-text-muted hover:text-accent transition-colors inline-flex items-center justify-center"
          >
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
            </svg>
          </a>
        </div>
      </div>
    </article>
  );
}

/* ═══════════════════════════════ PAGE ═══════════════════════════════ */

export function ProjectsPage({ onNavigateHome }: ProjectsPageProps) {
  const [category, setCategory] = useState<ProjectCategory>('All');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('featured');
  const [techs, setTechs] = useState<string[]>([]);
  const [stackOpen, setStackOpen] = useState(false);
  const [matrixOpen, setMatrixOpen] = useState(false);
  const [active, setActive] = useState<Project | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  // "/" focuses search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key === '/' && t && t.tagName !== 'INPUT' && t.tagName !== 'TEXTAREA') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const counts = useMemo(() => {
    const c: Record<string, number> = { All: projects.length };
    CATS.forEach((cat) => {
      c[cat] = projects.filter((p) => p.categories.includes(cat)).length;
    });
    return c;
  }, []);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = projects.filter((p) => {
      if (category !== 'All' && !p.categories.includes(category)) return false;
      if (techs.length && !techs.every((t) => techOf(p).includes(t))) return false;
      if (q) {
        const hay = [p.name, p.category, p.description, ...techOf(p), ...(p.keywords ?? [])]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    list.sort((a, b) => {
      if (sort === 'az') return a.name.localeCompare(b.name);
      if (sort === 'newest') return Number(b.index) - Number(a.index);
      return (
        Number(b.featured) - Number(a.featured) ||
        (a.featuredOrder ?? 99) - (b.featuredOrder ?? 99) ||
        Number(a.index) - Number(b.index)
      );
    });
    return list;
  }, [category, query, techs, sort]);

  const visibleIds = useMemo(() => new Set(visible.map((p) => p.id)), [visible]);
  const filtersActive = category !== 'All' || query.trim() !== '' || techs.length > 0;

  const reset = () => {
    setCategory('All');
    setQuery('');
    setTechs([]);
  };
  const open = (p: Project) => {
    playSelectSound();
    setActive(p);
  };
  const toggleTech = (t: string) =>
    setTechs((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));

  const chip = (on: boolean) =>
    `px-3.5 py-1.5 rounded-full border font-mono text-xs transition-colors cursor-pointer whitespace-nowrap ${
      on
        ? 'bg-accent text-ink border-accent font-semibold'
        : 'border-line text-text-muted hover:border-accent/60 hover:text-text'
    }`;

  return (
    <main className="relative min-h-screen px-6 lg:px-24 xl:px-32 pt-28 pb-24">
      <div className="mx-auto w-full max-w-[1400px]">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={onNavigateHome}
              className="font-mono text-xs tracking-wider text-text-muted hover:text-accent transition-colors cursor-pointer mb-4 inline-flex items-center gap-2"
            >
              <span aria-hidden="true">←</span> Back to showcase
            </button>
            <div className="flex items-center gap-4">
              <span className="font-mono text-xs tracking-[0.25em] text-accent">ARCHIVE</span>
              <span
                className="h-px w-24"
                style={{ background: 'linear-gradient(90deg, var(--color-accent), transparent)', opacity: 0.55 }}
              />
            </div>
            <h1 className="mt-3 font-semibold tracking-tight text-[clamp(2.25rem,5vw,3.75rem)] leading-none">
              All projects
              <span className="ml-4 align-middle font-mono text-sm font-normal text-text-muted border border-line rounded-full px-3 py-1">
                {num(projects.length)} builds
              </span>
            </h1>
          </div>
        </div>

        {/* Featured banner */}
        <div className="mt-8">
          <FeaturedBanner onOpen={open} />
        </div>

        {/* Filters */}
        <div className="mt-6 rounded-2xl border border-line/60 bg-black/35 backdrop-blur-sm p-4 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="relative flex-1 min-w-[220px]">
              <span className="sr-only">Search projects</span>
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-accent text-xs" aria-hidden="true">
                &gt;_
              </span>
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search projects…"
                className="w-full bg-ink/60 border border-line rounded-full pl-11 pr-10 py-2 text-sm text-text placeholder:text-text-dim focus:outline-none focus:border-accent"
              />
              <kbd className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono text-text-dim border border-line rounded px-1.5">
                /
              </kbd>
            </label>

            <button
              type="button"
              onClick={() => setStackOpen((o) => !o)}
              aria-expanded={stackOpen}
              className={chip(stackOpen || techs.length > 0)}
            >
              Stack{techs.length ? ` (${techs.length})` : ''} {stackOpen ? '▴' : '▾'}
            </button>

            <label className="flex items-center gap-2 font-mono text-xs text-text-muted">
              <span>Sort</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                className="bg-ink/60 border border-line rounded-full px-3 py-1.5 text-text focus:outline-none focus:border-accent cursor-pointer"
              >
                <option value="featured">Featured</option>
                <option value="newest">Newest</option>
                <option value="az">A – Z</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setCategory('All')} className={chip(category === 'All')}>
              All <span className="opacity-70">{counts.All}</span>
            </button>
            {CATS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory((cur) => (cur === c ? 'All' : c))}
                className={chip(category === c)}
              >
                {c} <span className="opacity-70">{counts[c]}</span>
              </button>
            ))}
          </div>

          {stackOpen && (
            <div className="pt-3 border-t border-line/50">
              <div className="flex flex-wrap gap-1.5">
                {ALL_PROJECT_TECHNOLOGIES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleTech(t)}
                    className={`px-2.5 py-1 rounded-full border font-mono text-[11px] cursor-pointer transition-colors ${
                      techs.includes(t)
                        ? 'bg-accent/20 border-accent text-accent'
                        : 'border-line text-text-muted hover:border-accent/60'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Stack coverage (collapsible) */}
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setMatrixOpen((o) => !o)}
            aria-expanded={matrixOpen}
            className="font-mono text-xs tracking-wider text-text-muted hover:text-accent cursor-pointer inline-flex items-center gap-2"
          >
            <span className="text-accent">{matrixOpen ? '−' : '+'}</span> Stack coverage matrix
          </button>
          {matrixOpen && (
            <div className="mt-3">
              <StackMatrix visible={visibleIds} selected={techs} onToggleTech={toggleTech} onOpen={open} />
            </div>
          )}
        </div>

        {/* Result count */}
        <div className="mt-6 mb-4 flex items-center justify-between font-mono text-xs tracking-wider text-text-muted">
          <span>
            SHOWING <span className="text-accent">{visible.length}</span> OF {projects.length}
          </span>
          {filtersActive && (
            <button type="button" onClick={reset} className="text-text-muted hover:text-accent cursor-pointer">
              Clear filters ✕
            </button>
          )}
        </div>

        {/* Grid */}
        {visible.length ? (
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-6 items-stretch">
            {visible.map((p) => (
              <Card key={p.id} p={p} onOpen={() => open(p)} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-line-strong py-20 text-center">
            <p className="font-mono text-sm text-text-muted">NO PROJECTS MATCH THESE FILTERS</p>
            <button
              type="button"
              onClick={reset}
              className="mt-4 bg-accent text-ink font-semibold px-5 py-2 rounded-full text-xs cursor-pointer"
            >
              Clear filters
            </button>
          </div>
        )}
      </div>

      <ProjectDrawer project={active} onClose={() => setActive(null)} />
    </main>
  );
}