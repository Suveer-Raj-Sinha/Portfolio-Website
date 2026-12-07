
import { useState, useEffect, useRef, useCallback } from 'react';
import { Reveal } from '../components/Reveal';
import { Magnetic } from '../components/Magnetic';
import { ProjectViewport } from '../components/ProjectViewport';
import { ProjectDrawer } from '../components/ProjectDrawer';
import { projects, featuredProjects, type Project } from '../data/projects';
import { playSelectSound } from '../utils/audio';
import { showToast } from '../hooks/useToast';

interface ProjectsProps {
  onNavigateProjects?: () => void;
}

export function Projects({ onNavigateProjects }: ProjectsProps) {
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const [active, setActive] = useState(0);
  const sectionRef = useRef<HTMLElement | null>(null);
  const inView = useRef(false);
  const total = featuredProjects.length;
  const touchX = useRef<number | null>(null);

  const go = useCallback(
    (i: number) => setActive(((i % total) + total) % total),
    [total],
  );

  const onTouchStart = (e: React.TouchEvent) => {
    touchX.current = e.touches[0].clientX;
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;

    if (Math.abs(dx) > 50) {
      playSelectSound();
      go(active + (dx < 0 ? 1 : -1));
    }
  };

  useEffect(() => {
    const nudges = [
      { x: 0, y: 0 },
      { x: -0.08, y: -0.1 },
      { x: 0.07, y: 0.08 },
    ];

    window.dispatchEvent(
      new CustomEvent('galaxy:nudge', {
        detail: nudges[active % nudges.length],
      }),
    );

    return () => {
      window.dispatchEvent(
        new CustomEvent('galaxy:nudge', {
          detail: { x: 0, y: 0 },
        }),
      );
    };
  }, [active]);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const io = new IntersectionObserver(
      ([e]) => (inView.current = e.isIntersecting),
      { threshold: 0.6 },
    );

    io.observe(el);

    const onKey = (e: KeyboardEvent) => {
      if (!inView.current || activeProject) return;

      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;

      if (e.key === 'ArrowRight') setActive((a) => (a + 1) % total);
      if (e.key === 'ArrowLeft') setActive((a) => (a - 1 + total) % total);
    };

    window.addEventListener('keydown', onKey);

    return () => {
      io.disconnect();
      window.removeEventListener('keydown', onKey);
    };
  }, [activeProject, total]);

  const handleGoToArchive = (e: React.MouseEvent) => {
    e.preventDefault();

    if (onNavigateProjects) {
      onNavigateProjects();
    } else {
      window.history.pushState(null, '', '/projects');
      window.dispatchEvent(new CustomEvent('app:route-change'));
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  };

  useEffect(() => {
    const handleOpenProject = (e: Event) => {
      const custom = e as CustomEvent<{ identifier: string | number }>;
      const target = custom.detail?.identifier;
      if (!target) return;

      const targetStr = String(target).toLowerCase().trim();
      const targetClean = targetStr.replace(/[\s-_]+/g, '');

      const found = projects.find((p) => {
        const nameLower = p.name.toLowerCase();
        const nameClean = nameLower.replace(/[\s-_]+/g, '');
        const slug = nameLower.replace(/\s+/g, '-');

        return (
          p.id === targetStr ||
          nameLower === targetStr ||
          nameClean === targetClean ||
          slug === targetStr ||
          p.index === targetStr ||
          nameLower.includes(targetStr) ||
          targetStr.includes(nameClean) ||
          targetClean.includes(nameClean)
        );
      });

      if (found) setActiveProject(found);
    };

    const checkHash = () => {
      const hash = window.location.hash.replace(/^#/, '').toLowerCase().trim();
      if (!hash) return;

      const found = projects.find((p) => {
        const slug = p.name.toLowerCase().replace(/\s+/g, '-');
        const compact = p.name.toLowerCase().replace(/\s+/g, '');

        return (
          hash === p.id ||
          hash === slug ||
          hash === compact ||
          hash === `project-${p.index.toLowerCase()}` ||
          hash === `project-${projects.indexOf(p)}`
        );
      });

      if (found) {
        setActiveProject(found);

        const idx = featuredProjects.indexOf(found);

        if (idx !== -1) {
          setActive(idx);

          setTimeout(() => {
            document.getElementById('projects')?.scrollIntoView({
              behavior: 'smooth',
              block: 'start',
            });
          }, 150);
        }

        showToast(`Deep-linked: ${found.name} specs`, 'accent');
      }
    };

    checkHash();

    window.addEventListener('hashchange', checkHash);
    window.addEventListener('open-project-drawer', handleOpenProject);

    return () => {
      window.removeEventListener('hashchange', checkHash);
      window.removeEventListener('open-project-drawer', handleOpenProject);
    };
  }, []);

  useEffect(() => {
    if (activeProject) {
      const slug = activeProject.name.toLowerCase().replace(/\s+/g, '-');
      history.replaceState(null, '', `#${slug}`);
    } else {
      const currentHash = window.location.hash.replace(/^#/, '');

      const isProjectHash = projects.some(
        (p) =>
          p.name.toLowerCase().replace(/\s+/g, '-') === currentHash ||
          p.id === currentHash,
      );

      if (isProjectHash) {
        history.replaceState(null, '', '#projects');
      }
    }
  }, [activeProject]);

  const project = featuredProjects[active];
  const rest = projects.filter((p) => !p.featured);
  const num = (n: number) => String(n).padStart(2, '0');

  const openSpecs = () => {
    playSelectSound();
    setActiveProject(project);
  };

  return (
    <section
      id="projects"
      ref={sectionRef}
      className="projects-section relative min-h-svh overflow-x-clip px-5 sm:px-10 lg:pl-40 lg:pr-24 pt-20 pb-6 md:pt-24 lg:pt-20 lg:pb-8 flex flex-col"
    >
      <div className="relative z-10 mx-auto w-full max-w-[1500px] flex-1 min-h-0 flex flex-col">
        {/* Header */}
        <Reveal>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div className="flex items-center gap-4">
              <span className="font-mono text-xs tracking-[0.25em] text-accent">04</span>
              <span className="font-mono text-xs tracking-[0.25em] text-text-muted">— SELECTED WORK</span>
              <span
                className="h-px w-40 hidden sm:block"
                style={{
                  background: 'linear-gradient(90deg, var(--color-accent), transparent)',
                  opacity: 0.55,
                }}
              />
            </div>

            <Magnetic
              as="a"
              href="/projects"
              onClick={handleGoToArchive}
              className="border border-accent/40 hover:border-accent bg-black/30 backdrop-blur-sm text-accent px-3 sm:px-4 py-1.5 sm:py-2 rounded-full text-[11px] sm:text-xs font-mono transition-all duration-300 inline-flex items-center gap-2 group"
            >
              <span>
                <span className="hidden sm:inline">Explore all projects</span>
                <span className="sm:hidden">All projects</span> ({projects.length})
              </span>
              <span className="transition-transform group-hover:translate-x-1" aria-hidden="true">&rarr;</span>
            </Magnetic>
          </div>
        </Reveal>

        {/* Main content */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 md:gap-5 lg:gap-8 xl:gap-12 items-center py-3 lg:py-6">
          {/* Project viewport and filmstrip */}
          <div className="lg:col-span-7 min-w-0">
            <div
              onTouchStart={onTouchStart}
              onTouchEnd={onTouchEnd}
              className="touch-pan-y mx-auto w-full max-w-[min(100%,calc(34svh*1.6))] lg:max-w-none"
            >
              <ProjectViewport
                image={project.image}
                name={project.name}
                activeKey={project.id}
                badge={project.statusBadge}
                sector={`${num(active + 1)} / ${num(total)}`}
                onSelect={openSpecs}
              />
            </div>

            {/* Filmstrip */}
            <div
              className="mt-2 sm:mt-3 lg:mt-4 grid grid-cols-4 gap-2 lg:gap-3"
              role="tablist"
              aria-label="Featured projects"
            >
              {featuredProjects.map((p, i) => {
                const on = i === active;

                return (
                  <button
                    key={p.id}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => {
                      playSelectSound();
                      go(i);
                    }}
                    className={`group relative h-10 sm:h-12 lg:h-16 rounded-lg overflow-hidden border text-left transition-all duration-300 cursor-pointer ${
                      on ? 'border-accent' : 'border-line/70 hover:border-accent/60'
                    }`}
                  >
                    <img
                      src={p.image}
                      alt=""
                      className={`absolute inset-0 w-full h-full object-cover object-top transition-all duration-300 ${
                        on ? 'opacity-70' : 'opacity-35 group-hover:opacity-55'
                      }`}
                      loading="lazy"
                    />

                    <span className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />

                    <span className="absolute left-1.5 lg:left-2.5 bottom-1 lg:bottom-1.5 right-1.5 lg:right-2 flex items-center justify-between font-mono text-[9px] lg:text-[10px] tracking-wider">
                      <span className={on ? 'text-accent' : 'text-text-muted'}>
                        {num(i + 1)}
                      </span>
                      <span className="text-text truncate ml-1 lg:ml-2 hidden sm:inline">
                        {p.name}
                      </span>
                    </span>

                    {on && <span className="absolute left-0 bottom-0 h-0.5 w-full bg-accent" />}
                  </button>
                );
              })}

              {/* Archive tile */}
              <a
                href="/projects"
                onClick={handleGoToArchive}
                className="group relative h-10 sm:h-12 lg:h-16 rounded-lg overflow-hidden border border-dashed border-line-strong hover:border-accent transition-colors flex items-center justify-center lg:justify-start gap-2 px-1.5 lg:px-2.5"
              >
                <span className="hidden lg:flex -space-x-2 shrink-0">
                  {rest.slice(0, 2).map((p) => (
                    <img
                      key={p.id}
                      src={p.image}
                      alt=""
                      className="w-8 h-8 rounded-full object-cover object-top border border-line-strong opacity-80"
                      loading="lazy"
                    />
                  ))}
                </span>

                <span className="min-w-0 font-mono text-[10px] tracking-wider leading-tight">
                  <span className="block text-accent">ARCHIVE</span>
                  <span className="block text-text-muted truncate">
                    {projects.length} builds &rarr;
                  </span>
                </span>
              </a>
            </div>
          </div>

          {/* Project specifications */}
          <div className="lg:col-span-5 min-w-0">
            <div
              key={project.id}
              className="rounded-2xl border border-line/60 bg-black/40 backdrop-blur-md p-3 sm:p-4 md:p-5 lg:p-7"
            >
              <div className="flex items-center justify-between mb-2 lg:mb-3">
                <p className="mono-label text-accent text-xs">
                  SPEC // {num(active + 1)}
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => go(active - 1)}
                    aria-label="Previous project"
                    className="w-8 h-8 rounded-full border border-line hover:border-accent text-text-muted hover:text-accent transition-colors cursor-pointer"
                  >
                    &larr;
                  </button>

                  <button
                    type="button"
                    onClick={() => go(active + 1)}
                    aria-label="Next project"
                    className="w-8 h-8 rounded-full border border-line hover:border-accent text-text-muted hover:text-accent transition-colors cursor-pointer"
                  >
                    &rarr;
                  </button>
                </div>
              </div>

              <h3 className="font-semibold text-xl sm:text-2xl lg:text-4xl tracking-tight truncate">
                {project.name}
              </h3>

              <p
                data-extra="2"
                className="text-text-muted text-xs font-mono tracking-wide mt-1 lg:mt-1.5 mb-2 lg:mb-4 truncate"
              >
                {project.category}
              </p>

              <p
                data-extra="1"
                className="text-text-muted text-xs sm:text-sm leading-relaxed mb-2 sm:mb-3 lg:mb-5 line-clamp-3 lg:line-clamp-5"
              >
                {project.description}
              </p>

              <div
                data-extra="2"
                className="flex gap-1.5 mb-3 lg:mb-6 flex-nowrap overflow-hidden h-[1.65rem] [mask-image:linear-gradient(to_right,#000_82%,transparent)] lg:flex-wrap lg:h-auto lg:[mask-image:none]"
              >
                {(project.technologies || project.tech).map((t) => (
                  <span
                    key={t}
                    className="mono-label text-[10px] sm:text-xs border border-line rounded-full px-2 sm:px-2.5 py-0.5 shrink-0 whitespace-nowrap"
                  >
                    {t}
                  </span>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 lg:gap-3">
                <Magnetic
                  as="button"
                  type="button"
                  onClick={openSpecs}
                  className="bg-accent text-ink font-semibold px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-[11px] sm:text-xs hover:bg-accent-hover transition-colors inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Architecture Specs</span>
                  <span aria-hidden="true">&rarr;</span>
                </Magnetic>

                {project.liveUrl && (
                  <Magnetic
                    href={project.liveUrl}
                    className="border border-line-strong px-3 sm:px-4 py-2 sm:py-2.5 rounded-full text-[11px] sm:text-xs text-text hover:border-accent hover:text-accent transition-colors inline-block"
                  >
                    Live demo ↗
                  </Magnetic>
                )}

                <Magnetic
                  href={project.codeUrl}
                  aria-label={`${project.name} source code`}
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-line hover:border-accent text-text-muted hover:text-accent transition-colors inline-flex items-center justify-center"
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 1.23c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
                  </svg>
                </Magnetic>
              </div>
            </div>
          </div>
        </div>
      </div>

      <ProjectDrawer
        project={activeProject}
        onClose={() => setActiveProject(null)}
      />
    </section>
  );
}
