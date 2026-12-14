(() => {
  'use strict';

  const DATA = window.EXPRESS_MOTORS_DATA;
  if (!DATA) {
    console.error('EXPRESS_MOTORS_DATA is missing. Ensure data.js loads before app.js.');
    return;
  }

  const {
    VEHICLES,
    TECH_IMAGES,
    SHOWROOM_GALLERY,
    DIVISIONS,
    CATEGORY_TABS,
    AIR_SCENARIOS,
    CHASSIS_POINTS,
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
    activeAirId: AIR_SCENARIOS[0].id,
    activeChassisId: CHASSIS_POINTS[0].id,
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
    if (!imgEl) return;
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
      .join('');
  };

  const renderDivisions = () => {
    $('divisions-strip').innerHTML = DIVISIONS.map(
      (item) => `
        <a href="#showroom" class="division-card" data-division-category="${escapeHTML(item.category)}">
          <div class="division-top">
            <span class="mono tabular-nums">${escapeHTML(item.index)}. ${escapeHTML(item.title)}</span>
            <span class="division-arrow">${SVG_ICONS.arrowUpRight}</span>
          </div>
          <div class="division-metric">${escapeHTML(item.metric)}</div>
          <div class="division-detail">${escapeHTML(item.detail)}</div>
        </a>
      `
    ).join('');
  };

  const renderCatalogToolbar = () => {
    $('category-tabs').innerHTML = CATEGORY_TABS.map((tab) => {
      const isActive = state.selectedCategory === tab.id;
      return `
        <button
          type="button"
          role="tab"
          aria-selected="${isActive}"
          class="category-tab ${isActive ? 'active' : ''}"
          data-category-tab="${escapeHTML(tab.id)}"
        >
          ${escapeHTML(tab.label)}
        </button>
      `;
    }).join('');

    const brandSelect = $('brand-filter');
    if (brandSelect.options.length === 0) {
      const uniqueBrands = ['all', ...new Set(VEHICLES.map((v) => v.brand))];
      brandSelect.innerHTML = uniqueBrands
        .map(
          (brand) =>
            `<option value="${escapeHTML(brand)}">${brand === 'all' ? 'All Brands' : escapeHTML(brand)}</option>`
        )
        .join('');
    }
    brandSelect.value = state.selectedBrand;
    $('sort-vehicles').value = state.sortBy;
    $('clear-search-btn').classList.toggle('hidden', !state.searchQuery);
  };

  const renderCompareTray = () => {
    const tray = $('compare-tray');
    const count = state.compareIds.length;
    tray.classList.toggle('hidden', count === 0);
    if (count === 0) return;

    $('compare-tray-count').textContent = `Comparison Queue (${count}/3):`;
    $('compare-tray-names').textContent = state.compareIds
      .map((id) => findVehicle(id)?.name)
      .filter(Boolean)
      .join(' · ');

    const openBtn = $('open-compare-btn');
    openBtn.disabled = count < 2;
    openBtn.textContent =
      count < 2 ? 'Select 1 More to Compare' : 'Compare Side by Side';
  };

  const renderCatalogGrid = () => {
    const list = getFilteredVehicles();

    $('matched-count').textContent = String(list.length);
    $('matched-label').textContent = list.length === 1 ? 'model matched' : 'models matched';

    const shortlistStatus = $('shortlist-status');
    shortlistStatus.classList.toggle('hidden', state.shortlistIds.length === 0);
    if (state.shortlistIds.length > 0) {
      $('shortlist-count-text').textContent = `${state.shortlistIds.length} shortlisted`;
    }

    const emptyEl = $('catalog-empty');
    const gridEl = $('vehicle-grid');

    if (list.length === 0) {
      emptyEl.classList.remove('hidden');
      gridEl.innerHTML = '';
      return;
    }

    emptyEl.classList.add('hidden');

    gridEl.innerHTML = list
      .map((vehicle) => {
        const activeIdx = state.cardImageIndex[vehicle.id] || 0;
        const slide = vehicle.gallery[activeIdx] || vehicle.gallery[0];
        const isComparing = state.compareIds.includes(vehicle.id);
        const isSaved = state.shortlistIds.includes(vehicle.id);
        const capacityShort = vehicle.seatingOrPayload.split('·')[0].trim();

        const cycleControls =
          vehicle.gallery.length > 1
            ? `
              <button
                type="button"
                class="card-cycle-btn card-cycle-prev"
                data-cycle-id="${escapeHTML(vehicle.id)}"
                data-cycle-dir="-1"
                aria-label="Previous photo of ${escapeHTML(vehicle.name)}"
              >
                ${SVG_ICONS.chevronLeft}
              </button>
              <button
                type="button"
                class="card-cycle-btn card-cycle-next"
                data-cycle-id="${escapeHTML(vehicle.id)}"
                data-cycle-dir="1"
                aria-label="Next photo of ${escapeHTML(vehicle.name)}"
              >
                ${SVG_ICONS.chevronRight}
              </button>
            `
            : '';

        return `
          <article class="vehicle-card">
            <div>
              <div class="card-media" data-inspect-id="${escapeHTML(vehicle.id)}">
                <img
                  src="${escapeHTML(slide ? slide.src : vehicle.primaryImage)}"
                  alt="${escapeHTML(vehicle.name)} — ${escapeHTML(slide ? slide.label : 'Exterior')}"
                  referrerpolicy="no-referrer"
                />
                <div class="card-media-scrim" aria-hidden="true"></div>
                ${cycleControls}
                <div class="card-media-caption">
                  <span class="card-media-label">${escapeHTML(slide ? slide.label : '')}</span>
                  <span class="mono tabular-nums muted">${activeIdx + 1}/${vehicle.gallery.length}</span>
                </div>
              </div>

              <div class="card-body">
                <div class="card-meta">
                  <span>${escapeHTML(vehicle.brand)}</span>
                  <span aria-hidden="true">&middot;</span>
                  <span>${escapeHTML(vehicle.categoryLabel)}</span>
                  <span aria-hidden="true">&middot;</span>
                  <span class="card-meta-avail">${escapeHTML(vehicle.availability)}</span>
                </div>

                <div class="card-title-row">
                  <h3 class="card-title">${escapeHTML(vehicle.name)}</h3>
                  <span class="card-price tabular-nums">${formatPrice(vehicle.startingPrice)}</span>
                </div>

                <p class="card-summary">${escapeHTML(vehicle.summary)}</p>

                <div class="card-telemetry">
                  <div>
                    <div class="telemetry-label">Output</div>
                    <div class="telemetry-val mono tabular-nums">${vehicle.horsepower} hp</div>
                  </div>
                  <div>
                    <div class="telemetry-label">Torque</div>
                    <div class="telemetry-val mono tabular-nums">${escapeHTML(vehicle.torque)}</div>
                  </div>
                  <div>
                    <div class="telemetry-label">Capacity</div>
                    <div class="telemetry-val">${escapeHTML(capacityShort)}</div>
                  </div>
                </div>
              </div>
            </div>

            <div class="card-footer">
              <button
                type="button"
                class="card-inspect-btn"
                data-inspect-id="${escapeHTML(vehicle.id)}"
              >
                Inspect &amp; Finance
              </button>

              <button
                type="button"
                class="card-compare-btn ${isComparing ? 'active' : ''}"
                aria-pressed="${isComparing}"
                data-compare-id="${escapeHTML(vehicle.id)}"
              >
                ${SVG_ICONS.compare}
                <span>${isComparing ? 'Added' : 'Compare'}</span>
              </button>

              <button
                type="button"
                class="card-save-btn ${isSaved ? 'active' : ''}"
                aria-pressed="${isSaved}"
                aria-label="${isSaved ? `Remove ${escapeHTML(vehicle.name)} from shortlist` : `Save ${escapeHTML(vehicle.name)} to shortlist`}"
                data-shortlist-id="${escapeHTML(vehicle.id)}"
              >
                ${SVG_ICONS.bookmark(isSaved)}
              </button>
            </div>
          </article>
        `;
      })
      .join('');
  };

  const renderTechnology = () => {
    const activeAir =
      AIR_SCENARIOS.find((s) => s.id === state.activeAirId) || AIR_SCENARIOS[0];

    $('air-scenario-tabs').innerHTML = AIR_SCENARIOS.map((scenario) => {
      const active = scenario.id === activeAir.id;
      return `
        <button
          type="button"
          class="air-tab-btn ${active ? 'active' : ''}"
          data-air-id="${escapeHTML(scenario.id)}"
        >
          ${escapeHTML(scenario.label)}
        </button>
      `;
    }).join('');

    $('air-outside-val').innerHTML = `${String(activeAir.outsidePm).padStart(3, '0')}<span class="readout-unit">µg/m³</span>`;
    $('air-cabin-val').innerHTML = `${String(activeAir.cabinPm).padStart(3, '0')}<span class="readout-unit">µg/m³</span>`;
    $('air-temp-val').textContent = activeAir.temp;
    $('air-summary').textContent = activeAir.summary;

    const activeChassis =
      CHASSIS_POINTS.find((c) => c.id === state.activeChassisId) || CHASSIS_POINTS[0];

    $('chassis-accordion').innerHTML = CHASSIS_POINTS.map((point) => {
      const active = point.id === activeChassis.id;
      return `
        <button
          type="button"
          class="chassis-btn ${active ? 'active' : ''}"
          data-chassis-id="${escapeHTML(point.id)}"
        >
          <div class="chassis-btn-title">${escapeHTML(point.title)}</div>
          ${active ? `<p class="chassis-btn-detail">${escapeHTML(point.detail)}</p>` : ''}
        </button>
      `;
    }).join('');

    $('chassis-caption-title').textContent = activeChassis.title;
  };

  const renderStaticSections = () => {
    if (TECH_IMAGES) {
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

    $('showroom-gallery-grid').innerHTML = SHOWROOM_GALLERY.map(
      (item) => `
        <div class="yard-card">
          <div class="yard-card-media">
            <img src="${escapeHTML(item.src)}" alt="${escapeHTML(item.title)}" referrerpolicy="no-referrer" />
          </div>
          <div class="yard-card-body">
            <div class="yard-card-title">${escapeHTML(item.title)}</div>
            <div class="yard-card-detail">${escapeHTML(item.detail)}</div>
          </div>
        </div>
      `
    ).join('');

    $('booking-vehicle').innerHTML = VEHICLES.map(
      (v) =>
        `<option value="${escapeHTML(v.id)}">${escapeHTML(v.name)} (${escapeHTML(v.brand)})</option>`
    ).join('');

    $('drawer-vehicle').innerHTML = VEHICLES.map(
      (v) =>
        `<option value="${escapeHTML(v.id)}">${escapeHTML(v.name)} — ${escapeHTML(v.brand)}</option>`
    ).join('');

    $('footer-year').textContent = `© ${new Date().getFullYear()} Express Motors`;
  };

  const renderDetailModal = () => {
    const modal = $('detail-modal');
    const vehicle = findVehicle(state.detailVehicleId);

    modal.classList.toggle('hidden', !vehicle);
    syncBodyScrollLock();
    if (!vehicle) return;

    const activeSlide =
      vehicle.gallery[state.detailGalleryIdx] || vehicle.gallery[0];
    const activeTrim =
      vehicle.trims[state.detailTrimIdx] || vehicle.trims[0];

    $('detail-meta').innerHTML = `
      <span>${escapeHTML(vehicle.brand)}</span>
      <span aria-hidden="true">&middot;</span>
      <span>${escapeHTML(vehicle.categoryLabel)}</span>
      <span aria-hidden="true">&middot;</span>
      <span>${escapeHTML(vehicle.availability)}</span>
    `;
    $('detail-title').textContent = vehicle.name;

    setImageSafely(
      $('detail-main-img'),
      activeSlide ? activeSlide.src : vehicle.primaryImage,
      `${vehicle.name} — ${activeSlide ? activeSlide.label : ''}`
    );

    $('detail-slide-label').textContent = activeSlide ? activeSlide.label : '';
    $('detail-slide-caption').textContent = activeSlide ? activeSlide.caption : '';
    $('detail-slide-counter').textContent = `${state.detailGalleryIdx + 1} / ${vehicle.gallery.length}`;

    $('detail-thumbnails').innerHTML = vehicle.gallery
      .map((item, idx) => {
        const active = idx === state.detailGalleryIdx;
        return `
          <button
            type="button"
            class="detail-thumb-btn ${active ? 'active' : ''}"
            data-detail-thumb="${idx}"
            aria-label="${escapeHTML(item.label)}"
          >
            <img src="${escapeHTML(item.src)}" alt="${escapeHTML(item.label)}" referrerpolicy="no-referrer" />
          </button>
        `;
      })
      .join('');

    $('detail-specs-grid').innerHTML = `
      <div><dt>Power Output</dt><dd class="mono tabular-nums">${vehicle.horsepower} hp</dd></div>
      <div><dt>Peak Torque</dt><dd class="mono tabular-nums">${escapeHTML(vehicle.torque)}</dd></div>
      <div><dt>Transmission</dt><dd>${escapeHTML(vehicle.transmission)}</dd></div>
      <div><dt>Drivetrain</dt><dd>${escapeHTML(vehicle.drivetrain)}</dd></div>
      <div><dt>Efficiency / Range</dt><dd>${escapeHTML(vehicle.fuelOrRange)}</dd></div>
      <div><dt>Warranty</dt><dd>${escapeHTML(vehicle.warranty)}</dd></div>
    `;

    $('detail-highlights-list').innerHTML = vehicle.highlights
      .map((h) => `<li>${SVG_ICONS.check}<span>${escapeHTML(h)}</span></li>`)
      .join('');

    $('detail-config-name').textContent = `${activeTrim.name} · ${activeTrim.colorName}`;
    $('detail-config-price').textContent = formatPrice(activeTrim.price);

    $('detail-trims-list').innerHTML = vehicle.trims
      .map((trim, idx) => {
        const active = idx === state.detailTrimIdx;
        return `
          <button
            type="button"
            class="trim-btn ${active ? 'active' : ''}"
            data-detail-trim="${idx}"
          >
            <div class="trim-info">
              <span class="trim-swatch" style="background-color: ${escapeHTML(trim.colorHex)}" aria-hidden="true"></span>
              <div>
                <div class="trim-name">${escapeHTML(trim.name)}</div>
                <div class="trim-sub">${escapeHTML(trim.powertrain)} &middot; ${escapeHTML(trim.drive)}</div>
              </div>
            </div>
            <span class="mono tabular-nums" style="font-size: 0.75rem; font-weight: 600;">
              ${formatPrice(trim.price)}
            </span>
          </button>
        `;
      })
      .join('');

    const totalPrice = activeTrim.price;
    const downPaymentAmount = Math.round((totalPrice * state.downPaymentPct) / 100);
    const principal = totalPrice - downPaymentAmount;
    const monthlyRate = 0.059 / 12;
    const monthlyPayment = Math.round(
      (principal * (monthlyRate * Math.pow(1 + monthlyRate, state.termMonths))) /
        (Math.pow(1 + monthlyRate, state.termMonths) - 1)
    );

    $('finance-monthly').innerHTML = `${formatPrice(monthlyPayment)}<span>/mo</span>`;
    $('down-payment-label').textContent = `Down Payment (${state.downPaymentPct}%)`;
    $('down-payment-amount').textContent = formatPrice(downPaymentAmount);
    $('down-payment-slider').value = String(state.downPaymentPct);

    $('finance-terms').innerHTML = [24, 36, 48, 60]
      .map(
        (term) => `
          <button
            type="button"
            class="term-btn ${state.termMonths === term ? 'active' : ''}"
            data-finance-term="${term}"
          >
            ${term}m
          </button>
        `
      )
      .join('');

    const isComparing = state.compareIds.includes(vehicle.id);
    const isSaved = state.shortlistIds.includes(vehicle.id);

    const compareBtn = $('detail-compare-btn');
    compareBtn.classList.toggle('active', isComparing);
    compareBtn.innerHTML = `${SVG_ICONS.compare}<span>${isComparing ? 'In Compare Queue' : 'Add to Compare'}</span>`;

    const shortlistBtn = $('detail-shortlist-btn');
    shortlistBtn.classList.toggle('active', isSaved);
    shortlistBtn.innerHTML = `${SVG_ICONS.bookmark(isSaved)}<span>${isSaved ? 'Shortlisted' : 'Save to Shortlist'}</span>`;
  };

  const renderCompareModal = () => {
    const modal = $('compare-modal');
    modal.classList.toggle('hidden', !state.compareOpen);
    syncBodyScrollLock();
    if (!state.compareOpen) return;

    const vehicles = state.compareIds.map(findVehicle).filter(Boolean);
    const body = $('compare-modal-body');

    if (vehicles.length === 0) {
      body.innerHTML = `
        <div style="padding: 3rem 0; text-align: center; font-size: 0.875rem; color: #9CA3AF;">
          Select up to 3 vehicles from the showroom to compare specifications.
        </div>
      `;
      return;
    }

    const specRows = [
      { label: 'Brand', fn: (v) => v.brand },
      { label: 'Category', fn: (v) => v.categoryLabel },
      { label: 'Starting Price', fn: (v) => formatPrice(v.startingPrice) },
      { label: 'Power Output', fn: (v) => `${v.horsepower} hp` },
      { label: 'Peak Torque', fn: (v) => v.torque },
      { label: 'Transmission', fn: (v) => v.transmission },
      { label: 'Drivetrain', fn: (v) => v.drivetrain },
      { label: 'Range / Fuel', fn: (v) => v.fuelOrRange },
      { label: 'Capacity', fn: (v) => v.seatingOrPayload },
      { label: 'Cabin Technology', fn: (v) => v.cabinTech },
      { label: 'Warranty', fn: (v) => v.warranty },
      { label: 'Availability', fn: (v) => v.availability },
    ];

    body.innerHTML = `
      <table class="compare-table">
        <thead>
          <tr>
            <th class="compare-th-label">Specification</th>
            ${vehicles
              .map(
                (v) => `
                  <th class="compare-th-vehicle">
                    <div class="compare-card">
                      <div class="compare-card-img">
                        <img src="${escapeHTML(v.primaryImage)}" alt="${escapeHTML(v.name)}" referrerpolicy="no-referrer" />
                      </div>
                      <div class="compare-card-body">
                        <div class="compare-card-title">${escapeHTML(v.name)}</div>
                        <div class="compare-card-actions">
                          <button type="button" class="compare-inspect-link" data-compare-inspect="${escapeHTML(v.id)}">
                            Inspect
                          </button>
                          <button type="button" class="compare-remove-btn" data-compare-remove="${escapeHTML(v.id)}">
                            ${SVG_ICONS.trash}
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </th>
                `
              )
              .join('')}
          </tr>
        </thead>
        <tbody>
          ${specRows
            .map(
              (row) => `
                <tr>
                  <td class="compare-row-label">${escapeHTML(row.label)}</td>
                  ${vehicles
                    .map(
                      (v) => `<td class="compare-row-val tabular-nums">${escapeHTML(row.fn(v))}</td>`
                    )
                    .join('')}
                </tr>
              `
            )
            .join('')}
        </tbody>
      </table>
    `;
  };

  const renderBookingDrawer = () => {
    const drawer = $('booking-drawer');
    drawer.classList.toggle('hidden', !state.drawerOpen);
    syncBodyScrollLock();
    if (!state.drawerOpen) return;

    const shortlisted = state.shortlistIds.map(findVehicle).filter(Boolean);
    const shortlistSection = $('drawer-shortlist-section');
    shortlistSection.classList.toggle('hidden', shortlisted.length === 0);

    if (shortlisted.length > 0) {
      $('drawer-shortlist-heading').textContent = `Your Shortlisted Vehicles (${shortlisted.length})`;
      $('drawer-shortlist-items').innerHTML = shortlisted
        .map(
          (v) => `
            <div class="drawer-shortlist-card ${v.id === state.drawerVehicleId ? 'active' : ''}">
              <button type="button" class="drawer-shortlist-select" data-drawer-select="${escapeHTML(v.id)}">
                <img src="${escapeHTML(v.primaryImage)}" alt="${escapeHTML(v.name)}" referrerpolicy="no-referrer" />
                <div class="min-w-0">
                  <div class="drawer-shortlist-name">${escapeHTML(v.name)}</div>
                  <div class="drawer-shortlist-sub">${escapeHTML(v.brand)} &middot; ${escapeHTML(v.categoryLabel)}</div>
                </div>
              </button>
              <button
                type="button"
                class="drawer-trash-btn"
                data-drawer-remove="${escapeHTML(v.id)}"
                aria-label="Remove ${escapeHTML(v.name)} from shortlist"
              >
                ${SVG_ICONS.trash}
              </button>
            </div>
          `
        )
        .join('');
    }

    $('drawer-vehicle').value = state.drawerVehicleId;

    const trimBadge = $('drawer-trim-badge');
    trimBadge.classList.toggle('hidden', !state.drawerTrimNote);
    if (state.drawerTrimNote) {
      trimBadge.innerHTML = `Selected Trim: <strong style="color:#fff;">${escapeHTML(state.drawerTrimNote)}</strong>`;
    }
  };

  const setMobileMenu = (isOpen) => {
    state.mobileMenuOpen = isOpen;
    $('mobile-drawer').classList.toggle('hidden', !isOpen);
    const toggleBtn = $('mobile-menu-toggle');
    toggleBtn.setAttribute('aria-expanded', String(isOpen));
    toggleBtn.setAttribute('aria-label', isOpen ? 'Close navigation menu' : 'Open navigation menu');
    toggleBtn.innerHTML = isOpen ? SVG_ICONS.close : SVG_ICONS.menu;
  };

  const openDetailModal = (vehicleId) => {
    state.detailVehicleId = vehicleId;
    state.detailGalleryIdx = 0;
    state.detailTrimIdx = 0;
    state.downPaymentPct = 20;
    state.termMonths = 48;
    renderDetailModal();
  };

  const closeDetailModal = () => {
    state.detailVehicleId = null;
    renderDetailModal();
  };

  const toggleCompare = (vehicleId) => {
    if (state.compareIds.includes(vehicleId)) {
      state.compareIds = state.compareIds.filter((id) => id !== vehicleId);
    } else if (state.compareIds.length >= 3) {
      state.compareIds = [...state.compareIds.slice(1), vehicleId];
    } else {
      state.compareIds = [...state.compareIds, vehicleId];
    }
    saveStoredIds(STORAGE_KEYS.compare, state.compareIds);

    renderHeader();
    renderCompareTray();
    renderCatalogGrid();
    if (state.detailVehicleId) renderDetailModal();
    if (state.compareOpen) renderCompareModal();
  };

  const toggleShortlist = (vehicleId) => {
    if (state.shortlistIds.includes(vehicleId)) {
      state.shortlistIds = state.shortlistIds.filter((id) => id !== vehicleId);
    } else {
      state.shortlistIds = [...state.shortlistIds, vehicleId];
    }
    saveStoredIds(STORAGE_KEYS.shortlist, state.shortlistIds);

    renderHeader();
    renderCatalogGrid();
    if (state.detailVehicleId) renderDetailModal();
    if (state.drawerOpen) renderBookingDrawer();
  };

  const openBookingDrawer = (vehicleId = null, trimName = '') => {
    state.drawerVehicleId = vehicleId || state.shortlistIds[0] || VEHICLES[0].id;
    state.drawerTrimNote = trimName;
    state.drawerOpen = true;
    $('drawer-confirmation').classList.add('hidden');
    $('drawer-booking-form').classList.remove('hidden');
    $('drawer-error').classList.add('hidden');
    renderBookingDrawer();
  };

  const closeAllOverlays = () => {
    if (state.mobileMenuOpen) setMobileMenu(false);
    if (state.detailVehicleId) closeDetailModal();
    if (state.compareOpen) {
      state.compareOpen = false;
      renderCompareModal();
    }
    if (state.drawerOpen) {
      state.drawerOpen = false;
      renderBookingDrawer();
    }
  };

  const bindEvents = () => {
    $('mobile-menu-toggle').addEventListener('click', () => {
      setMobileMenu(!state.mobileMenuOpen);
    });

    $('mobile-drawer').addEventListener('click', (e) => {
      if (e.target.closest('a')) {
        setMobileMenu(false);
      }
    });

    $('header-book-btn').addEventListener('click', () => openBookingDrawer());
    $('mobile-book-btn').addEventListener('click', () => {
      setMobileMenu(false);
      openBookingDrawer();
    });

    $('header-compare-btn').addEventListener('click', () => {
      state.compareOpen = true;
      renderCompareModal();
    });

    $('mobile-compare-btn').addEventListener('click', () => {
      setMobileMenu(false);
      state.compareOpen = true;
      renderCompareModal();
    });

    $('spotlight-buttons').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-spotlight-index]');
      if (!btn) return;
      state.heroIndex = Number(btn.dataset.spotlightIndex);
      renderHero();
    });

    const inspectHeroVehicle = () => {
      const active = featuredVehicles[state.heroIndex] || featuredVehicles[0];
      if (active) openDetailModal(active.id);
    };

    $('hero-inspect-btn').addEventListener('click', inspectHeroVehicle);
    $('hero-spec-btn').addEventListener('click', inspectHeroVehicle);

    $('divisions-strip').addEventListener('click', (e) => {
      const card = e.target.closest('[data-division-category]');
      if (!card) return;
      state.selectedCategory = card.dataset.divisionCategory;
      renderCatalogToolbar();
      renderCatalogGrid();
    });

    $('category-tabs').addEventListener('click', (e) => {
      const tab = e.target.closest('[data-category-tab]');
      if (!tab) return;
      state.selectedCategory = tab.dataset.categoryTab;
      renderCatalogToolbar();
      renderCatalogGrid();
    });

    $('catalog-search').addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderCatalogToolbar();
      renderCatalogGrid();
    });

    $('clear-search-btn').addEventListener('click', () => {
      state.searchQuery = '';
      $('catalog-search').value = '';
      renderCatalogToolbar();
      renderCatalogGrid();
      $('catalog-search').focus();
    });

    $('brand-filter').addEventListener('change', (e) => {
      state.selectedBrand = e.target.value;
      renderCatalogGrid();
    });

    $('sort-vehicles').addEventListener('change', (e) => {
      state.sortBy = e.target.value;
      renderCatalogGrid();
    });

    $('reset-filters-btn').addEventListener('click', () => {
      state.searchQuery = '';
      state.selectedBrand = 'all';
      state.selectedCategory = 'all';
      $('catalog-search').value = '';
      renderCatalogToolbar();
      renderCatalogGrid();
    });

    $('clear-compare-btn').addEventListener('click', () => {
      state.compareIds = [];
      saveStoredIds(STORAGE_KEYS.compare, state.compareIds);
      renderHeader();
      renderCompareTray();
      renderCatalogGrid();
    });

    $('open-compare-btn').addEventListener('click', () => {
      if (state.compareIds.length >= 2) {
        state.compareOpen = true;
        renderCompareModal();
      }
    });

    $('vehicle-grid').addEventListener('click', (e) => {
      const cycleBtn = e.target.closest('[data-cycle-id]');
      if (cycleBtn) {
        e.stopPropagation();
        const id = cycleBtn.dataset.cycleId;
        const dir = Number(cycleBtn.dataset.cycleDir);
        const vehicle = findVehicle(id);
        if (!vehicle) return;
        const curr = state.cardImageIndex[id] || 0;
        const total = vehicle.gallery.length;
        state.cardImageIndex[id] = (curr + dir + total) % total;
        renderCatalogGrid();
        return;
      }

      const compareBtn = e.target.closest('[data-compare-id]');
      if (compareBtn) {
        toggleCompare(compareBtn.dataset.compareId);
        return;
      }

      const shortlistBtn = e.target.closest('[data-shortlist-id]');
      if (shortlistBtn) {
        toggleShortlist(shortlistBtn.dataset.shortlistId);
        return;
      }

      const inspectEl = e.target.closest('[data-inspect-id]');
      if (inspectEl) {
        openDetailModal(inspectEl.dataset.inspectId);
      }
    });

    $('air-scenario-tabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-air-id]');
      if (!btn) return;
      state.activeAirId = btn.dataset.airId;
      renderTechnology();
    });

    $('chassis-accordion').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-chassis-id]');
      if (!btn) return;
      state.activeChassisId = btn.dataset.chassisId;
      renderTechnology();
    });

    document.querySelectorAll('[data-filter-category]').forEach((link) => {
      link.addEventListener('click', () => {
        state.selectedCategory = link.dataset.filterCategory;
        renderCatalogToolbar();
        renderCatalogGrid();
      });
    });

    document.querySelectorAll('[data-inquiry]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.inlineInquiryType = btn.dataset.inquiry;
        document.querySelectorAll('[data-inquiry]').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        $('inline-booking-submit').textContent =
          state.inlineInquiryType === 'test-drive'
            ? 'Confirm Test Drive Appointment'
            : 'Request Commercial Fleet Quote';
      });
    });

    $('inline-booking-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const fullName = $('booking-name').value.trim();
      const contact = $('booking-contact').value.trim();
      const vehicleId = $('booking-vehicle').value;
      const dateVal = $('booking-date').value;
      const notes = $('booking-notes').value.trim();
      const errorEl = $('inline-booking-error');

      if (!fullName || !contact) {
        errorEl.textContent =
          'Please enter your full name and a valid phone number or email.';
        errorEl.classList.remove('hidden');
        return;
      }

      errorEl.classList.add('hidden');
      const vehicle = findVehicle(vehicleId) || VEHICLES[0];
      const refCode = `EM-${Math.floor(100000 + Math.random() * 900000)}`;
      const typeLabel =
        state.inlineInquiryType === 'fleet-quote' ? 'fleet quote request' : 'test drive';
      const notesSuffix = notes ? ` (${escapeHTML(notes)})` : '';

      $('inline-confirm-text').innerHTML = `
        Reference <span class="mono" style="color:#fff;">${escapeHTML(refCode)}</span> has been registered for a ${typeLabel} on
        <span style="color:#fff;">${escapeHTML(vehicle.name)}${notesSuffix}</span> for
        <span class="mono" style="color:#fff;">${escapeHTML(dateVal)}</span>. Our showroom coordinator will reach out via ${escapeHTML(contact)}.
      `;

      $('inline-booking-form').classList.add('hidden');
      $('inline-booking-confirmation').classList.remove('hidden');
    });

    $('inline-reset-booking-btn').addEventListener('click', () => {
      $('booking-name').value = '';
      $('booking-contact').value = '';
      $('booking-notes').value = '';
      $('inline-booking-confirmation').classList.add('hidden');
      $('inline-booking-form').classList.remove('hidden');
    });

    $('detail-close-btn').addEventListener('click', closeDetailModal);
    $('detail-modal').addEventListener('click', (e) => {
      if (e.target === $('detail-modal')) closeDetailModal();
    });

    $('detail-thumbnails').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-detail-thumb]');
      if (!btn) return;
      state.detailGalleryIdx = Number(btn.dataset.detailThumb);
      renderDetailModal();
    });

    $('detail-trims-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-detail-trim]');
      if (!btn) return;
      state.detailTrimIdx = Number(btn.dataset.detailTrim);
      renderDetailModal();
    });

    $('down-payment-slider').addEventListener('input', (e) => {
      state.downPaymentPct = Number(e.target.value);
      renderDetailModal();
    });

    $('finance-terms').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-finance-term]');
      if (!btn) return;
      state.termMonths = Number(btn.dataset.financeTerm);
      renderDetailModal();
    });

    $('detail-compare-btn').addEventListener('click', () => {
      if (state.detailVehicleId) toggleCompare(state.detailVehicleId);
    });

    $('detail-shortlist-btn').addEventListener('click', () => {
      if (state.detailVehicleId) toggleShortlist(state.detailVehicleId);
    });

    $('detail-book-btn').addEventListener('click', () => {
      const vehicle = findVehicle(state.detailVehicleId);
      if (!vehicle) return;
      const trim = vehicle.trims[state.detailTrimIdx] || vehicle.trims[0];
      closeDetailModal();
      openBookingDrawer(vehicle.id, trim ? trim.name : '');
    });

    $('compare-close-btn').addEventListener('click', () => {
      state.compareOpen = false;
      renderCompareModal();
    });
    $('compare-modal').addEventListener('click', (e) => {
      if (e.target === $('compare-modal')) {
        state.compareOpen = false;
        renderCompareModal();
      }
    });
    $('compare-modal-body').addEventListener('click', (e) => {
      const inspectBtn = e.target.closest('[data-compare-inspect]');
      if (inspectBtn) {
        state.compareOpen = false;
        renderCompareModal();
        openDetailModal(inspectBtn.dataset.compareInspect);
        return;
      }
      const removeBtn = e.target.closest('[data-compare-remove]');
      if (removeBtn) {
        toggleCompare(removeBtn.dataset.compareRemove);
      }
    });

    $('drawer-close-btn').addEventListener('click', () => {
      state.drawerOpen = false;
      renderBookingDrawer();
    });
    $('booking-drawer').addEventListener('click', (e) => {
      if (e.target === $('booking-drawer')) {
        state.drawerOpen = false;
        renderBookingDrawer();
      }
    });

    $('drawer-shortlist-items').addEventListener('click', (e) => {
      const selectBtn = e.target.closest('[data-drawer-select]');
      if (selectBtn) {
        state.drawerVehicleId = selectBtn.dataset.drawerSelect;
        state.drawerTrimNote = '';
        renderBookingDrawer();
        return;
      }
      const removeBtn = e.target.closest('[data-drawer-remove]');
      if (removeBtn) {
        toggleShortlist(removeBtn.dataset.drawerRemove);
      }
    });

    $('drawer-vehicle').addEventListener('change', (e) => {
      state.drawerVehicleId = e.target.value;
      state.drawerTrimNote = '';
      renderBookingDrawer();
    });

    $('drawer-booking-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('drawer-name').value.trim();
      const contact = $('drawer-contact').value.trim();
      const dateVal = $('drawer-date').value;
      const errorEl = $('drawer-error');

      if (!name || !contact) {
        errorEl.textContent = 'Enter your name and phone or email to confirm.';
        errorEl.classList.remove('hidden');
        return;
      }

      errorEl.classList.add('hidden');
      const vehicle = findVehicle(state.drawerVehicleId) || VEHICLES[0];
      const refCode = `EM-${Math.floor(100000 + Math.random() * 900000)}`;
      const trimSuffix = state.drawerTrimNote ? ` (${state.drawerTrimNote})` : '';

      $('drawer-confirm-text').innerHTML = `
        Confirmation <span class="mono" style="color:#fff;">${escapeHTML(refCode)}</span> is locked in for
        <span style="color:#fff;">${escapeHTML(vehicle.name)}${escapeHTML(trimSuffix)}</span> on
        <span class="mono" style="color:#fff;">${escapeHTML(dateVal)}</span>.
      `;

      $('drawer-booking-form').classList.add('hidden');
      $('drawer-confirmation').classList.remove('hidden');
    });

    $('drawer-reset-btn').addEventListener('click', () => {
      $('drawer-name').value = '';
      $('drawer-contact').value = '';
      $('drawer-confirmation').classList.add('hidden');
      $('drawer-booking-form').classList.remove('hidden');
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeAllOverlays();
      }
    });
  };

  const init = () => {
    renderStaticSections();
    renderHeader();
    renderHero();
    renderDivisions();
    renderCatalogToolbar();
    renderCompareTray();
    renderCatalogGrid();
    renderTechnology();
    bindEvents();
  };

  document.addEventListener('DOMContentLoaded', init);
})();
