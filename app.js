(() => {
  'use strict';

  const DATA = window.EXPRESS_MOTORS_DATA;
  if (!DATA) {
    console.error('EXPRESS_MOTORS_DATA is missing. Ensure data.js loads before app.js.');
    return;
  }

  const {
    VEHICLES,
    SHOWROOM_GALLERY,
    DIVISIONS,
    CATEGORY_TABS,
  } = DATA;

  const IMAGE_FALLBACK_BASES = [
    'assets/aistudio/',
    'public/assets/aistudio/',
    'assets/',
    'images/',
    './',
    '/assets/aistudio/',
  ];

  const makePlaceholderSvg = (label = 'Express Motors') => {
    const safeLabel = String(label).replace(/[<>&"']/g, '');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
      <rect width="800" height="500" fill="#111318"/>
      <rect x="24" y="24" width="752" height="452" rx="12" fill="none" stroke="#262a34" stroke-width="2"/>
      <text x="400" y="242" fill="#f4f5f7" font-family="sans-serif" font-size="20" font-weight="600" text-anchor="middle">${safeLabel}</text>
      <text x="400" y="274" fill="#7d8594" font-family="monospace" font-size="13" text-anchor="middle">Image unavailable</text>
    </svg>`;
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
  };

  document.addEventListener(
    'error',
    (e) => {
      const img = e.target;
      if (!(img instanceof HTMLImageElement)) return;
      const currentSrc = img.getAttribute('src') || '';
      if (!currentSrc || currentSrc.startsWith('data:')) return;

      const filename = currentSrc.split('/').pop().split('?')[0];
      const attempt = Number(img.dataset.fallbackAttempt || '0');

      if (attempt < IMAGE_FALLBACK_BASES.length) {
        let nextAttempt = attempt;
        let nextSrc = `${IMAGE_FALLBACK_BASES[nextAttempt]}${filename}`;
        if (nextSrc === currentSrc && nextAttempt + 1 < IMAGE_FALLBACK_BASES.length) {
          nextAttempt += 1;
          nextSrc = `${IMAGE_FALLBACK_BASES[nextAttempt]}${filename}`;
        }
        img.dataset.fallbackAttempt = String(nextAttempt + 1);
        if (nextSrc !== currentSrc) {
          img.src = nextSrc;
          return;
        }
      }

      img.src = makePlaceholderSvg(img.alt || 'Express Motors');
    },
    true
  );

  const STORAGE_KEYS = {
    compare: 'em_compare_ids_v1',
    shortlist: 'em_shortlist_ids_v1',
  };

  const loadStoredIds = (key, max = Infinity) => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter((id) => VEHICLES.some((v) => v.id === id)).slice(0, max);
    } catch {
      return [];
    }
  };

  const saveStoredIds = (key, ids) => {
    try {
      localStorage.setItem(key, JSON.stringify(ids));
    } catch {
      // Ignore storage errors
    }
  };

  const state = {
    heroIndex: 0,
    selectedCategory: 'all',
    selectedBrand: 'all',
    searchQuery: '',
    sortBy: 'featured',
    cardImageIndex: {},
    compareIds: loadStoredIds(STORAGE_KEYS.compare, 3),
    shortlistIds: loadStoredIds(STORAGE_KEYS.shortlist),
    inlineInquiryType: 'test-drive',
    mobileMenuOpen: false,
    detailVehicleId: null,
    detailGalleryIdx: 0,
    detailTrimIdx: 0,
    downPaymentPct: 20,
    termMonths: 48,
    compareOpen: false,
    drawerOpen: false,
    drawerVehicleId: VEHICLES[0].id,
    drawerTrimNote: '',
  };

  const featuredVehicles = VEHICLES.filter((v) => v.heroFeatured);

  const $ = (id) => document.getElementById(id);

  const escapeHTML = (value) =>
    String(value)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');

  const formatPrice = (amount) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(amount);

  const findVehicle = (id) => VEHICLES.find((v) => v.id === id) || null;

  const setImageSafely = (imgEl, src, alt) => {
    delete imgEl.dataset.fallbackAttempt;
    imgEl.alt = alt;
    imgEl.src = src;
  };

  const syncBodyScrollLock = () => {
    const hasOverlay = Boolean(state.detailVehicleId || state.compareOpen || state.drawerOpen);
    document.body.style.overflow = hasOverlay ? 'hidden' : '';
  };

  const getFilteredVehicles = () => {
    const query = state.searchQuery.trim().toLowerCase();

    const filtered = VEHICLES.filter((v) => {
      const matchCat =
        state.selectedCategory === 'all' || v.category === state.selectedCategory;
      const matchBrand =
        state.selectedBrand === 'all' || v.brand === state.selectedBrand;
      const matchQuery =
        !query ||
        v.name.toLowerCase().includes(query) ||
        v.brand.toLowerCase().includes(query) ||
        v.categoryLabel.toLowerCase().includes(query) ||
        v.summary.toLowerCase().includes(query) ||
        v.fuelOrRange.toLowerCase().includes(query);

      return matchCat && matchBrand && matchQuery;
    });

    switch (state.sortBy) {
      case 'price-asc':
        return [...filtered].sort((a, b) => a.startingPrice - b.startingPrice);
      case 'price-desc':
        return [...filtered].sort((a, b) => b.startingPrice - a.startingPrice);
      case 'power-desc':
        return [...filtered].sort((a, b) => b.horsepower - a.horsepower);
      default:
        return filtered;
    }
  };

  const SVG_ICONS = {
    chevronLeft: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>`,
    chevronRight: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`,
    arrowUpRight: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg>`,
    compare: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="5" cy="6" r="3"/><path d="M12 6h5a2 2 0 0 1 2 2v7"/><path d="m15 9-3-3 3-3"/><circle cx="19" cy="18" r="3"/><path d="M12 18H7a2 2 0 0 1-2-2V9"/><path d="m9 15 3 3-3 3"/></svg>`,
    bookmark: (filled) =>
      `<svg width="14" height="14" viewBox="0 0 24 24" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>`,
    check: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#DC2626" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`,
    trash: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>`,
    menu: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" x2="20" y1="12" y2="12"></line><line x1="4" x2="20" y1="6" y2="6"></line><line x1="4" x2="20" y1="18" y2="18"></line></svg>`,
    close: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`,
  };

  const renderHeader = () => {
    const compareCount = state.compareIds.length;
    const shortlistCount = state.shortlistIds.length;

    const headerCompareBtn = $('header-compare-btn');
    const mobileCompareBtn = $('mobile-compare-btn');
    const headerBookBtn = $('header-book-btn');
    const mobileBookBtn = $('mobile-book-btn');

    headerCompareBtn.classList.toggle('hidden', compareCount === 0);
    mobileCompareBtn.classList.toggle('hidden', compareCount === 0);

    if (compareCount > 0) {
      headerCompareBtn.textContent = `Compare (${compareCount})`;
      mobileCompareBtn.textContent = `Compare Selected (${compareCount})`;
    }

    const bookLabel =
      shortlistCount > 0 ? `Book Test Drive (${shortlistCount})` : 'Book Test Drive';
    headerBookBtn.textContent = bookLabel;
    mobileBookBtn.textContent = bookLabel;
  };

  const renderHero = () => {
    const active = featuredVehicles[state.heroIndex] || featuredVehicles[0];
    if (!active) return;

    $('hero-inspect-label').textContent = `Inspect ${active.name}`;
    $('spotlight-counter').textContent = `0${state.heroIndex + 1} / 0${featuredVehicles.length}`;

    setImageSafely(
      $('hero-stage-img'),
      active.primaryImage,
      `${active.name} at Express Motors`
    );

    $('hero-views-count').textContent = `${active.gallery.length} Showroom Views`;
    $('hero-stage-meta').innerHTML = `
      <span>${escapeHTML(active.brand)}</span>
      <span aria-hidden="true">&middot;</span>
      <span>${escapeHTML(active.categoryLabel)}</span>
      <span aria-hidden="true">&middot;</span>
      <span>${escapeHTML(active.availability)}</span>
    `;
    $('hero-stage-title').textContent = active.name;
    $('hero-stage-summary').textContent = active.summary;
    $('hero-stage-price').textContent = formatPrice(active.startingPrice);

    $('spotlight-buttons').innerHTML = featuredVehicles
      .map((vehicle, index) => {
        const isActive = index === state.heroIndex;
        return `
          <button
            type="button"
            class="spotlight-btn ${isActive ? 'active' : ''}"
            data-spotlight-index="${index}"
          >
            <div class="spotlight-btn-text">
              <div class="spotlight-name">${escapeHTML(vehicle.name)}</div>
              <div class="spotlight-sub tabular-nums">
                ${escapeHTML(vehicle.brand)} &middot; ${formatPrice(vehicle.startingPrice)}
              </div>
            </div>
            <span class="spotlight-chevron">${SVG_ICONS.chevronRight}</span>
          </button>
        `;
      })
      .join('');if (TECH_IMAGES) {
      setImageSafely(
        $('tech-cockpit-img'),
        TECH_IMAGES.cockpit,
        'Jetour Smart Cockpit and Air Quality System'
      );
      setImageSafely(
        $('tech-air-img'),
        TECH_IMAGES.airDisplay,
        'Digital air environment display showing 27°C and PM2.5 005 µg/m³'
      );
      setImageSafely(
        $('tech-chassis-img'),
        TECH_IMAGES.chassis,
        'Sinotruk Howo 6x4 heavy-duty dual rear axle chassis and suspension'
      );
    }
