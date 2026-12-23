import { EXHIBITION_CATEGORIES, clearEl, el, fetchProjects, icon } from './api.js';
import { renderGameVisualPlate } from './schematics.js';

const state = {
  projects: [],
  loading: true,
  error: null,
  searchQuery: '',
  selectedCategory: 'All',
  playableOnly: false,
  isDesktop: window.innerWidth >= 768,
  stageViewMode: 'gallery',
  stageFocusedIndex: 0,
  stageControlsCollapsed: false,
  hoveredProject: null,
};

let stageController = null;
let stageModulePromise = null;

const dom = {
  heroRoot: document.getElementById('hero-stage-root'),
  metricTotal: document.getElementById('metric-total'),
  metricPlayable: document.getElementById('metric-playable'),
  metricReviews: document.getElementById('metric-reviews'),
  metricCategories: document.getElementById('metric-categories'),
  featuredSection: document.getElementById('featured'),
  featuredGrid: document.getElementById('featured-grid'),
  searchInput: document.getElementById('catalog-search'),
  playableBtn: document.getElementById('playable-toggle-btn'),
  categoryTabs: document.getElementById('category-tablist'),
  catalogCount: document.getElementById('catalog-count'),
  resetFiltersBtn: document.getElementById('reset-filters-btn'),
  catalogContainer: document.getElementById('catalog-container'),
};

function scrollToSection(id) {
  const target = document.getElementById(id);
  if (target) {
    target.scrollIntoView({ behavior: 'smooth' });
  }
}

function getFilteredProjects() {
  const q = state.searchQuery.trim().toLowerCase();
  return state.projects.filter((p) => {
    if (state.selectedCategory !== 'All' && p.category !== state.selectedCategory) return false;
    if (state.playableOnly && !p.launchUrl) return false;
    if (q) {
      const hay = [
        p.projectCode,
        String(p.excelId),
        p.title,
        p.picName,
        p.nimPic,
        p.nimMember1 || '',
        p.nimMember2 || '',
        p.description,
        p.category,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function createProjectCard(project) {
  const memberCount =
    1 +
    (project.nimMember1 && project.nimMember1 !== '-' && project.nimMember1 !== '--' ? 1 : 0) +
    (project.nimMember2 && project.nimMember2 !== '-' && project.nimMember2 !== '--' ? 1 : 0);

  const ratingNode =
    project.avgRating !== null
      ? el('span', { className: 'font-mono-tabular', style: { display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#F4F4F0', fontWeight: '500' } }, [
          icon('star', { size: 14, color: '#FF3B1D', fill: '#FF3B1D' }),
          Number(project.avgRating).toFixed(1),
          el('span', { style: { color: '#737373' }, text: `(${project.ratingCount})` }),
        ])
      : el('span', { className: 'font-mono-tabular', style: { color: '#737373' }, text: 'Unrated' });

  const descNode = project.description && project.description.trim()
    ? el('p', {
        className: 'line-clamp-2',
        style: { margin: '0.5rem 0 0', fontSize: '0.875rem', color: '#a3a3a3', lineHeight: '1.6' },
        text: project.description,
      })
    : el('p', {
        style: { margin: '0.5rem 0 0', fontSize: '0.875rem', color: '#737373', fontStyle: 'italic' },
        text: 'No written description provided in the catalog submission.',
      });

  const card = el(
    'a',
    {
      href: `project.html?code=${encodeURIComponent(project.projectCode)}`,
      className: 'expo-panel project-card',
      style: {
        transform: 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateZ(0)',
        transition: 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1), border-color 180ms ease',
      },
    },
    [
      el('div', {}, [
        el('div', { className: 'card-plate-wrap is-tall' }, [
          renderGameVisualPlate(project),
          el('div', { className: 'card-plate-overlay font-mono-tabular' }, [
            el('span', { style: { color: '#F4F4F0', fontWeight: '600' }, text: project.projectCode }),
            el('span', {
              style: { color: project.launchUrl ? '#d4d4d4' : '#737373' },
              text: project.launchUrl ? 'Web Build' : 'Booth Demo',
            }),
          ]),
        ]),
        el('div', { className: 'card-body' }, [
          el('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', fontSize: '0.75rem', color: '#a3a3a3' } }, [
            el('span', { style: { color: '#e5e5e5' }, text: project.category }),
            el('span', { 'aria-hidden': 'true', text: '·' }),
            el('span', { text: project.inputMode }),
          ]),
          el('h3', {
            className: 'font-display line-clamp-1',
            style: { margin: '0.5rem 0 0', fontSize: '1.0625rem', fontWeight: '700', color: '#F4F4F0' },
            text: project.title,
          }),
          descNode,
        ]),
      ]),
      el('div', { className: 'card-footer' }, [
        el('div', { style: { minWidth: '0' } }, [
          el('p', { className: 'truncate', style: { margin: '0', color: '#e5e5e5', fontWeight: '500' }, text: project.picName }),
          el('p', {
            className: 'font-mono-tabular',
            style: { margin: '2px 0 0', color: '#737373' },
            text: `${memberCount} ${memberCount === 1 ? 'Member' : 'Members'} · ID ${project.excelId}`,
          }),
        ]),
        el('div', { style: { display: 'flex', alignItems: 'center', gap: '0.75rem', flexShrink: '0' } }, [
          ratingNode,
          icon('arrowUpRight', { size: 16, color: '#737373', className: 'card-arrow' }),
        ]),
      ]),
    ]
  );

  card.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = card.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    const rx = (-py * 5.5).toFixed(2);
    const ry = (px * 5.5).toFixed(2);
    card.style.transition = 'transform 90ms ease-out, border-color 180ms ease';
    card.style.transform = `perspective(1000px) rotateX(${rx}deg) rotateY(${ry}deg) translateZ(0)`;
  });

  card.addEventListener('pointerleave', () => {
    card.style.transition = 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1), border-color 180ms ease';
    card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateZ(0)';
  });

  return card;
}

function disposeStage() {
  if (stageController) {
    stageController.dispose();
    stageController = null;
  }
}

function updateDesktopStageHudAndDock(hudMount, dockMount) {
  clearEl(hudMount);
  const activeBooth =
    state.hoveredProject ||
    (state.stageViewMode === 'station' ? state.projects[state.stageFocusedIndex] || null : null);

  if (activeBooth) {
    hudMount.appendChild(
      el('div', { className: 'stage-hud-card' }, [
        el('div', { className: 'font-mono-tabular', style: { display: 'flex', justifyContent: 'space-between', gap: '1rem', fontSize: '0.75rem' } }, [
          el('span', { style: { color: '#FF3B1D', fontWeight: '600' }, text: activeBooth.projectCode }),
          el('span', { style: { color: '#a3a3a3' }, text: activeBooth.category }),
        ]),
        el('p', {
          className: 'font-display truncate',
          style: { margin: '0.25rem 0 0', fontSize: '1rem', fontWeight: '700', color: '#ffffff' },
          text: activeBooth.title,
        }),
        el('p', {
          className: 'truncate',
          style: { margin: '0.125rem 0 0', fontSize: '0.75rem', color: '#a3a3a3' },
          text: `PIC: ${activeBooth.picName} · Click booth to open`,
        }),
      ])
    );
  }

  clearEl(dockMount);
  dockMount.appendChild(
    el('button', {
      type: 'button',
      className: 'stage-dock-toggle',
      text: state.stageControlsCollapsed ? 'Show 3D Floor Controls' : 'Hide 3D Floor Controls',
      onClick: () => {
        state.stageControlsCollapsed = !state.stageControlsCollapsed;
        updateDesktopStageHudAndDock(hudMount, dockMount);
      },
    })
  );

  if (!state.stageControlsCollapsed && state.projects.length > 0) {
    const controlsBar = el('div', { className: 'stage-dock-controls' }, [
      el('button', {
        type: 'button',
        className: `stage-mode-btn ${state.stageViewMode === 'gallery' ? 'is-gallery-active' : ''}`,
        text: 'Gallery Overview',
        onClick: () => {
          state.stageViewMode = 'gallery';
          stageController?.setViewMode('gallery');
          updateDesktopStageHudAndDock(hudMount, dockMount);
        },
      }),
      el('button', {
        type: 'button',
        className: `stage-mode-btn ${state.stageViewMode === 'station' ? 'is-station-active' : ''}`,
        text: 'Inspect Booths',
        onClick: () => {
          state.stageViewMode = 'station';
          stageController?.setViewMode('station');
          stageController?.setFocusedIndex(state.stageFocusedIndex);
          updateDesktopStageHudAndDock(hudMount, dockMount);
        },
      }),
    ]);

    if (state.stageViewMode === 'station') {
      controlsBar.appendChild(el('span', { style: { width: '1px', height: '16px', background: 'rgba(255,255,255,0.15)', margin: '0 2px' } }));
      controlsBar.appendChild(
        el('button', {
          type: 'button',
          className: 'stage-mode-btn font-mono-tabular',
          text: 'Prev',
          onClick: () => {
            state.stageFocusedIndex = (state.stageFocusedIndex - 1 + state.projects.length) % state.projects.length;
            stageController?.setFocusedIndex(state.stageFocusedIndex);
            updateDesktopStageHudAndDock(hudMount, dockMount);
          },
        })
      );
      controlsBar.appendChild(
        el('span', {
          className: 'font-mono-tabular',
          style: { padding: '0 0.375rem', fontSize: '0.75rem', color: '#a3a3a3' },
          text: `${String(state.stageFocusedIndex + 1).padStart(2, '0')}/${state.projects.length}`,
        })
      );
      controlsBar.appendChild(
        el('button', {
          type: 'button',
          className: 'stage-mode-btn font-mono-tabular',
          text: 'Next',
          onClick: () => {
            state.stageFocusedIndex = (state.stageFocusedIndex + 1) % state.projects.length;
            stageController?.setFocusedIndex(state.stageFocusedIndex);
            updateDesktopStageHudAndDock(hudMount, dockMount);
          },
        })
      );
    }
    dockMount.appendChild(controlsBar);
  }
}

async function renderHero() {
  disposeStage();
  clearEl(dom.heroRoot);

  if (state.isDesktop) {
    const canvasMount = el('div', { className: 'hero-stage-canvas' });
    const hudMount = el('div');
    const dockMount = el('div', { className: 'stage-dock' });

    const stageWrap = el('div', { className: 'hero-stage-wrap' }, [
      canvasMount,
      el('div', { className: 'hero-vignette-left', 'aria-hidden': 'true' }),
      el('div', { className: 'hero-vignette-bottom', 'aria-hidden': 'true' }),
      hudMount,
      dockMount,
    ]);

    const overlay = el('div', { className: 'container hero-overlay-copy' }, [
      el('div', { className: 'hero-copy-box' }, [
        el('p', {
          className: 'hero-eyebrow font-mono-tabular',
          text: `Interactive 3D Exhibition Floor · ${state.projects.length || 43} Booths`,
        }),
        el('h1', { className: 'hero-title', text: 'Sanyo Exhibition' }),
        el('p', {
          className: 'hero-subtitle',
          text: 'Click any 3D kiosk on the exhibition floor or browse the directory below to test each web build, inspect its station, and submit your live rating.',
        }),
        el('div', { className: 'hero-cta-row' }, [
          el('button', {
            type: 'button',
            className: 'btn btn-light btn-md',
            onClick: () => scrollToSection('catalog'),
          }, ['Browse All Exhibits', icon('arrowDown', { size: 16 })]),
          el('button', {
            type: 'button',
            className: 'btn btn-outline btn-md',
            text: 'Featured Lineup',
            onClick: () => scrollToSection('featured'),
          }),
        ]),
      ]),
    ]);

    dom.heroRoot.appendChild(el('div', { className: 'desktop-hero' }, [stageWrap, overlay]));
    updateDesktopStageHudAndDock(hudMount, dockMount);

    if (state.projects.length > 0) {
      try {
        if (!stageModulePromise) {
          stageModulePromise = import('./stage3d.js');
        }
        const mod = await stageModulePromise;
        if (!state.isDesktop) return;
        stageController = mod.mountExhibitionStage3D(canvasMount, state.projects, {
          onHoverChange: (proj) => {
            state.hoveredProject = proj;
            updateDesktopStageHudAndDock(hudMount, dockMount);
          },
          onNavigate: (proj) => {
            window.location.href = `project.html?code=${encodeURIComponent(proj.projectCode)}`;
          },
          onWebglFail: () => {
            clearEl(canvasMount);
            canvasMount.style.background = '#0E0E11';
          },
        });
        stageController.setCategory(state.selectedCategory);
      } catch {
        canvasMount.style.background = '#0E0E11';
      }
    }
  } else {
    const pool =
      state.selectedCategory !== 'All'
        ? state.projects.filter((p) => p.category === state.selectedCategory)
        : state.projects;
    const spotlight = [...pool]
      .sort((a, b) => Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured)))
      .slice(0, 10);

    const railContent = state.loading
      ? [1, 2, 3].map(() =>
          el('div', {
            className: 'expo-panel',
            style: { width: '78vw', maxWidth: '300px', height: '13rem', flexShrink: '0' },
          })
        )
      : spotlight.map((project) =>
          el(
            'a',
            {
              href: `project.html?code=${encodeURIComponent(project.projectCode)}`,
              className: 'expo-panel spotlight-card',
            },
            [
              el('div', {}, [
                el('div', { className: 'card-plate-wrap' }, [
                  renderGameVisualPlate(project),
                  el('div', { className: 'card-plate-overlay font-mono-tabular' }, [
                    el('span', { style: { color: '#FF3B1D', fontWeight: '600' }, text: project.projectCode }),
                    el('span', {
                      style: { color: project.launchUrl ? '#e5e5e5' : '#737373' },
                      text: project.launchUrl ? 'Web Build' : 'Booth Demo',
                    }),
                  ]),
                ]),
                el('div', { className: 'card-body' }, [
                  el('p', {
                    className: 'truncate',
                    style: { margin: '0', fontSize: '11px', color: '#a3a3a3' },
                    text: `${project.category} · ${project.inputMode}`,
                  }),
                  el('h2', {
                    className: 'font-display truncate',
                    style: { margin: '0.25rem 0 0', fontSize: '1rem', fontWeight: '700', color: '#F4F4F0' },
                    text: project.title,
                  }),
                  el('p', {
                    className: 'truncate',
                    style: { margin: '0.25rem 0 0', fontSize: '0.75rem', color: '#a3a3a3' },
                    text: `PIC: ${project.picName}`,
                  }),
                ]),
              ]),
              el('div', { className: 'card-footer' }, [
                project.avgRating !== null
                  ? el('span', { className: 'font-mono-tabular', style: { display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#F4F4F0' } }, [
                      icon('star', { size: 14, color: '#FF3B1D', fill: '#FF3B1D' }),
                      Number(project.avgRating).toFixed(1),
                      el('span', { style: { color: '#737373' }, text: `(${project.ratingCount})` }),
                    ])
                  : el('span', { className: 'font-mono-tabular', style: { color: '#737373' }, text: 'Unrated' }),
                el('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: '600', color: '#F4F4F0' } }, [
                  'Open Booth',
                  icon('arrowUpRight', { size: 14, color: '#FF3B1D' }),
                ]),
              ]),
            ]
          )
        );

    const mobileHero = el('div', { className: 'mobile-hero expo-grid-bg' }, [
      el('div', { className: 'container' }, [
        el('p', {
          className: 'hero-eyebrow font-mono-tabular',
          text: `Mobile Exhibition Guide · ${state.projects.length || 43} Booths`,
        }),
        el('h1', { className: 'mobile-hero-title', text: 'Sanyo Exhibition' }),
        el('p', {
          className: 'mobile-hero-desc',
          text: 'Swipe spotlight booths below or browse the directory to play each web build and rate at the booth via NFC.',
        }),
        el('div', { className: 'mobile-hero-actions' }, [
          el('button', {
            type: 'button',
            className: 'btn btn-light btn-sm',
            style: { minHeight: '44px' },
            onClick: () => scrollToSection('catalog'),
          }, ['Browse Catalog', icon('arrowDown', { size: 14 })]),
          el('button', {
            type: 'button',
            className: 'btn btn-outline btn-sm',
            style: { minHeight: '44px' },
            text: 'Featured Lineup',
            onClick: () => scrollToSection('featured'),
          }),
        ]),
        el('div', { className: 'spotlight-header font-mono-tabular' }, [
          el('span', { text: state.selectedCategory === 'All' ? 'Spotlight Booths' : `${state.selectedCategory} Booths` }),
          el('span', { text: 'Swipe to explore' }),
        ]),
        el('div', { className: 'spotlight-rail no-scrollbar' }, railContent),
      ]),
    ]);

    dom.heroRoot.appendChild(mobileHero);
  }
}

function renderMetrics() {
  if (state.loading) {
    dom.metricTotal.textContent = '—';
    dom.metricPlayable.textContent = '—';
    dom.metricReviews.textContent = '—';
  } else {
    const playable = state.projects.filter((p) => Boolean(p.launchUrl)).length;
    const reviews = state.projects.reduce((acc, p) => acc + (p.ratingCount || 0), 0);
    dom.metricTotal.textContent = String(state.projects.length);
    dom.metricPlayable.textContent = String(playable);
    dom.metricReviews.textContent = String(reviews);
  }
  dom.metricCategories.textContent = String(EXHIBITION_CATEGORIES.length);
}

function renderFeatured() {
  const featured = state.projects.filter((p) => p.isFeatured);
  clearEl(dom.featuredGrid);
  if (featured.length === 0) {
    dom.featuredSection.classList.add('hidden');
    return;
  }
  dom.featuredSection.classList.remove('hidden');
  featured.forEach((p) => dom.featuredGrid.appendChild(createProjectCard(p)));
}

function renderCategoryTabs() {
  clearEl(dom.categoryTabs);
  ['All', ...EXHIBITION_CATEGORIES].forEach((cat) => {
    const active = state.selectedCategory === cat;
    dom.categoryTabs.appendChild(
      el('button', {
        type: 'button',
        role: 'tab',
        'aria-selected': active ? 'true' : 'false',
        className: `tab-btn ${active ? 'is-active' : ''}`,
        text: cat,
        onClick: () => {
          state.selectedCategory = cat;
          stageController?.setCategory(cat);
          renderCategoryTabs();
          renderCatalog();
          if (!state.isDesktop) void renderHero();
        },
      })
    );
  });
}

function renderCatalog() {
  const filtered = getFilteredProjects();
  dom.catalogCount.textContent = `Showing ${filtered.length} of ${state.projects.length} projects`;

  const hasFilters = Boolean(state.searchQuery || state.selectedCategory !== 'All' || state.playableOnly);
  dom.resetFiltersBtn.classList.toggle('hidden', !hasFilters);

  dom.playableBtn.className = `btn btn-sm ${state.playableOnly ? 'btn-accent' : 'btn-outline'}`;
  dom.playableBtn.style.minHeight = '44px';

  clearEl(dom.catalogContainer);

  if (state.loading) {
    const grid = el('div', { className: 'cards-grid-catalog' });
    for (let i = 0; i < 6; i++) {
      grid.appendChild(el('div', { className: 'expo-panel', style: { height: '19rem' } }));
    }
    dom.catalogContainer.appendChild(grid);
    return;
  }

  if (state.error) {
    dom.catalogContainer.appendChild(
      el('div', { className: 'expo-panel', style: { padding: '2rem', textAlign: 'center' } }, [
        el('p', { style: { color: '#fda4af', margin: '0' }, text: state.error }),
        el('button', {
          type: 'button',
          className: 'btn btn-light btn-md',
          style: { marginTop: '1rem' },
          text: 'Retry Loading Catalog',
          onClick: () => void loadCatalog(),
        }),
      ])
    );
    return;
  }

  if (filtered.length === 0) {
    dom.catalogContainer.appendChild(
      el('div', { className: 'expo-panel', style: { padding: '2.5rem', textAlign: 'center' } }, [
        el('p', { style: { color: '#ffffff', fontWeight: '600', margin: '0' }, text: 'No projects match your current filters.' }),
        el('p', { style: { color: '#a3a3a3', fontSize: '0.875rem', margin: '0.375rem 0 0' }, text: 'Try clearing your search query or selecting All categories.' }),
      ])
    );
    return;
  }

  const grid = el('div', { className: 'cards-grid-catalog' });
  filtered.forEach((p) => grid.appendChild(createProjectCard(p)));
  dom.catalogContainer.appendChild(grid);
}

async function loadCatalog() {
  state.loading = true;
  state.error = null;
  renderMetrics();
  renderCatalog();
  if (!state.isDesktop) void renderHero();

  try {
    state.projects = await fetchProjects();
  } catch (err) {
    state.error = err instanceof Error ? err.message : 'Failed to load exhibition catalog.';
  } finally {
    state.loading = false;
  }

  renderMetrics();
  renderFeatured();
  renderCatalog();
  void renderHero();
}

function init() {
  renderCategoryTabs();

  dom.searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderCatalog();
  });

  dom.playableBtn.addEventListener('click', () => {
    state.playableOnly = !state.playableOnly;
    renderCatalog();
  });

  dom.resetFiltersBtn.addEventListener('click', () => {
    state.searchQuery = '';
    dom.searchInput.value = '';
    state.selectedCategory = 'All';
    state.playableOnly = false;
    stageController?.setCategory('All');
    renderCategoryTabs();
    renderCatalog();
    if (!state.isDesktop) void renderHero();
  });

  document.querySelectorAll('[data-scroll-target]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-scroll-target');
      if (target) scrollToSection(target);
    });
  });

  const mq = window.matchMedia('(min-width: 768px)');
  mq.addEventListener('change', (e) => {
    if (e.matches !== state.isDesktop) {
      state.isDesktop = e.matches;
      void renderHero();
    }
  });

  void loadCatalog();
}

init();
