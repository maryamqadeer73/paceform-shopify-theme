/**
 * PACEFORM — Core Storefront JavaScript
 * Handles Header transitions, Drawers, Predictive Search,
 * Shopify AJAX Cart, Variant Selection, Quick Shop, Wishlist,
 * Recently Viewed, and Collection Filtering.
 */
(() => {
  const moneyFormat = window.PaceformConfig?.moneyFormat || '${{amount}}';
  const freeShippingThreshold = Number(window.PaceformConfig?.freeShippingThreshold || 0) * 100;

  function formatMoney(cents) {
    const value = (Number(cents || 0) / 100).toFixed(2);
    return moneyFormat.replace(/\{\{\s*amount\s*\}\}/g, value).replace(/\{\{\s*amount_no_decimals\s*\}\}/g, Math.round(cents / 100));
  }

  /* ------------------------------------------------------------------------
   * 1. Sticky Transparent-to-White Header
   * ------------------------------------------------------------------------ */
  function initHeader() {
    const header = document.querySelector('[data-site-header]');
    if (!header) return;

    const announcement = document.querySelector('.announcement-bar');
    const annHeight = announcement ? announcement.offsetHeight : 0;

    const onScroll = () => {
      const y = window.scrollY;
      const offset = Math.max(0, annHeight - y);
      document.documentElement.style.setProperty('--announcement-offset', `${offset}px`);
      header.classList.toggle('is-top-pinned', y >= annHeight);

      if (header.dataset.transparent === 'true') {
        header.classList.toggle('is-scrolled', y > 40);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    onScroll();
  }

  /* ------------------------------------------------------------------------
   * 2. Drawers & Modals Manager
   * ------------------------------------------------------------------------ */
  const backdrop = document.querySelector('[data-drawer-backdrop]');

  function closeAllOverlays() {
    document.querySelectorAll('.drawer-panel.is-open, .search-overlay.is-open, .modal-dialog.is-open').forEach((el) => {
      el.classList.remove('is-open');
      el.setAttribute('aria-hidden', 'true');
    });
    if (backdrop) backdrop.classList.remove('is-open');
    document.body.classList.remove('no-scroll');
  }

  function openOverlay(selector) {
    closeAllOverlays();
    const target = document.querySelector(selector);
    if (!target) return;
    target.classList.add('is-open');
    target.setAttribute('aria-hidden', 'false');
    if (backdrop) backdrop.classList.add('is-open');
    document.body.classList.add('no-scroll');

    const focusTarget = target.querySelector('input, button, [href]');
    if (focusTarget) setTimeout(() => focusTarget.focus(), 60);
  }

  document.addEventListener('click', (e) => {
    const openBtn = e.target.closest('[data-open-overlay]');
    if (openBtn) {
      e.preventDefault();
      openOverlay(openBtn.dataset.openOverlay);
      return;
    }

    if (e.target.closest('[data-close-overlay]') || e.target === backdrop) {
      e.preventDefault();
      closeAllOverlays();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAllOverlays();
  });

  /* ------------------------------------------------------------------------
   * 3. Shopify AJAX Cart & Cart Drawer
   * ------------------------------------------------------------------------ */
  async function refreshCartDrawer(openAfter = false) {
    try {
      const res = await fetch('/?sections=cart-drawer');
      const data = await res.json();
      const drawerEl = document.querySelector('#cart-drawer');
      if (drawerEl && data['cart-drawer']) {
        const doc = new DOMParser().parseFromString(data['cart-drawer'], 'text/html');
        const nextInner = doc.querySelector('#cart-drawer');
        if (nextInner) drawerEl.innerHTML = nextInner.innerHTML;
      }

      const cartRes = await fetch('/cart.js');
      const cart = await cartRes.json();
      updateCartBadges(cart.item_count);
      updateShippingBar(cart.total_price);

      if (openAfter) {
        if (window.PaceformConfig?.cartType === 'page') {
          window.location.href = '/cart';
        } else {
          openOverlay('#cart-drawer');
        }
      }
    } catch (err) {
      console.error('Cart refresh failed:', err);
    }
  }

  function updateCartBadges(count) {
    document.querySelectorAll('[data-cart-count]').forEach((badge) => {
      badge.textContent = count;
      badge.dataset.count = String(count);
    });
  }

  function updateShippingBar(totalCents) {
    const bar = document.querySelector('[data-shipping-progress]');
    if (!bar || !freeShippingThreshold) return;
    const pct = Math.min(100, Math.round((totalCents / freeShippingThreshold) * 100));
    const fill = bar.querySelector('.shipping-progress-fill');
    const text = bar.querySelector('[data-shipping-text]');
    if (fill) fill.style.width = `${pct}%`;
    if (text) {
      if (totalCents >= freeShippingThreshold) {
        text.textContent = bar.dataset.unlockedText;
      } else {
        const remaining = formatMoney(freeShippingThreshold - totalCents);
        text.textContent = (bar.dataset.remainingText || '').replace('{{ amount }}', remaining);
      }
    }
  }

  async function addToCart(formData) {
    const res = await fetch('/cart/add.js', {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: formData
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.description || 'Could not add item to bag.');
    }
    await res.json();
    await refreshCartDrawer(true);
  }

  document.addEventListener('submit', async (e) => {
    const form = e.target.closest('form[action*="/cart/add"]');
    if (!form) return;
    e.preventDefault();

    const submitBtn = form.querySelector('[type="submit"]');
    const originalText = submitBtn ? submitBtn.textContent : '';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Adding...';
    }

    try {
      await addToCart(new FormData(form));
    } catch (err) {
      alert(err.message);
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
      }
    }
  });

  document.addEventListener('click', async (e) => {
    const qtyBtn = e.target.closest('[data-cart-change]');
    if (!qtyBtn) return;
    e.preventDefault();

    const key = qtyBtn.dataset.key;
    const quantity = Number(qtyBtn.dataset.qty);
    qtyBtn.disabled = true;

    try {
      await fetch('/cart/change.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ id: key, quantity })
      });
      await refreshCartDrawer(false);
    } catch (err) {
      console.error('Cart update failed:', err);
    }
  });

  /* ------------------------------------------------------------------------
   * 4. Predictive Search
   * ------------------------------------------------------------------------ */
  function initPredictiveSearch() {
    const input = document.querySelector('[data-predictive-search-input]');
    const resultsWrap = document.querySelector('[data-predictive-search-results]');
    if (!input || !resultsWrap) return;

    let timer;
    input.addEventListener('input', () => {
      clearTimeout(timer);
      const query = input.value.trim();
      if (query.length < 2) {
        resultsWrap.innerHTML = '';
        return;
      }

      timer = setTimeout(async () => {
        try {
          const url = `/search/suggest.json?q=${encodeURIComponent(query)}&resources[type]=product&resources[limit]=6`;
          const res = await fetch(url);
          const data = await res.json();
          const products = data?.resources?.results?.products || [];

          if (!products.length) {
            resultsWrap.innerHTML = `<p style="padding-top:16px;color:var(--color-text-muted);">No results found for "${query.replace(/</g, '&lt;')}".</p>`;
            return;
          }

          resultsWrap.innerHTML = `
            <div class="search-results-grid">
              ${products
                .map(
                  (p) => `
                <a class="search-result-card" href="${p.url}">
                  <img src="${p.image || ''}" alt="${p.title.replace(/"/g, '&quot;')}" loading="lazy">
                  <div>
                    <div style="font-weight:600;font-size:0.9rem;">${p.title}</div>
                    <div style="font-size:0.82rem;color:var(--color-text-muted);">${p.price}</div>
                  </div>
                </a>`
                )
                .join('')}
            </div>`;
        } catch (err) {
          console.error('Predictive search error:', err);
        }
      }, 220);
    });
  }

  /* ------------------------------------------------------------------------
   * 5. Product Variant Selector, Gallery & Zoom
   * ------------------------------------------------------------------------ */
  function initProductContainers() {
    document.querySelectorAll('[data-product-container]').forEach((container) => {
      const jsonEl = container.querySelector('[data-product-variants-json]');
      if (!jsonEl) return;

      const variants = JSON.parse(jsonEl.textContent);
      const idInput = container.querySelector('input[name="id"]');
      const priceEl = container.querySelector('[data-product-price]');
      const compareEl = container.querySelector('[data-product-compare-price]');
      const availEl = container.querySelector('[data-product-availability]');
      const addBtn = container.querySelector('[data-add-to-cart-btn]');
      const mainImg = container.querySelector('[data-pdp-main-img]');
      const optionGroups = Array.from(container.querySelectorAll('[data-option-group]'));

      const getSelectedOptions = () =>
        optionGroups.map((group) => {
          const active = group.querySelector('.is-selected');
          return active ? active.dataset.optionValue : null;
        });

      const updateVariant = () => {
        const selected = getSelectedOptions();
        const match = variants.find((v) => v.options.every((opt, i) => opt === selected[i]));

        if (!match) {
          if (addBtn) {
            addBtn.disabled = true;
            addBtn.textContent = 'Unavailable';
          }
          return;
        }

        if (idInput) idInput.value = match.id;
        if (priceEl) priceEl.textContent = formatMoney(match.price);

        if (compareEl) {
          if (match.compare_at_price && match.compare_at_price > match.price) {
            compareEl.textContent = formatMoney(match.compare_at_price);
            compareEl.style.display = 'inline';
          } else {
            compareEl.style.display = 'none';
          }
        }

        if (availEl) {
          const dot = availEl.querySelector('.availability-dot');
          const txt = availEl.querySelector('[data-availability-text]');
          if (match.available) {
            if (dot) dot.classList.remove('is-out');
            if (txt) txt.textContent = 'In stock — ready to ship';
          } else {
            if (dot) dot.classList.add('is-out');
            if (txt) txt.textContent = 'Currently out of stock';
          }
        }

        if (addBtn) {
          addBtn.disabled = !match.available;
          addBtn.textContent = match.available ? 'Add to Cart' : 'Sold Out';
        }

        if (match.featured_image && mainImg) {
          mainImg.src = match.featured_image.src;
        }

        if (container.dataset.updateUrl === 'true') {
          const url = new URL(window.location.href);
          url.searchParams.set('variant', match.id);
          window.history.replaceState({}, '', url.toString());
        }
      };

      optionGroups.forEach((group) => {
        group.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-option-value]');
          if (!btn) return;
          group.querySelectorAll('[data-option-value]').forEach((b) => b.classList.remove('is-selected'));
          btn.classList.add('is-selected');

          const labelEl = group.parentElement.querySelector('[data-selected-option-label]');
          if (labelEl) labelEl.textContent = btn.dataset.optionValue;

          updateVariant();
        });
      });

      // Gallery thumbnails & zoom
      const thumbs = container.querySelectorAll('[data-pdp-thumb]');
      thumbs.forEach((thumb) => {
        thumb.addEventListener('click', () => {
          thumbs.forEach((t) => t.classList.remove('is-active'));
          thumb.classList.add('is-active');
          if (mainImg && thumb.dataset.fullSrc) {
            mainImg.src = thumb.dataset.fullSrc;
          }
        });
      });

      const zoomBox = container.querySelector('[data-pdp-zoom-box]');
      if (zoomBox) {
        zoomBox.addEventListener('click', () => zoomBox.classList.toggle('is-zoomed'));
        zoomBox.addEventListener('mousemove', (e) => {
          if (!zoomBox.classList.contains('is-zoomed') || !mainImg) return;
          const r = zoomBox.getBoundingClientRect();
          const x = ((e.clientX - r.left) / r.width) * 100;
          const y = ((e.clientY - r.top) / r.height) * 100;
          mainImg.style.transformOrigin = `${x}% ${y}%`;
        });
      }

      // Quantity stepper
      const qtyInput = container.querySelector('input[name="quantity"]');
      container.querySelectorAll('[data-qty-step]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (!qtyInput) return;
          const current = parseInt(qtyInput.value, 10) || 1;
          const delta = parseInt(btn.dataset.qtyStep, 10);
          qtyInput.value = Math.max(1, current + delta);
        });
      });

      // Buy Now button
      const buyNowBtn = container.querySelector('[data-buy-now-btn]');
      if (buyNowBtn) {
        buyNowBtn.addEventListener('click', async () => {
          const form = container.querySelector('form[action*="/cart/add"]');
          if (!form) return;
          buyNowBtn.disabled = true;
          try {
            await fetch('/cart/add.js', { method: 'POST', body: new FormData(form) });
            window.location.href = '/checkout';
          } catch (err) {
            buyNowBtn.disabled = false;
          }
        });
      }
    });
  }

  /* ------------------------------------------------------------------------
   * 6. Quick Shop Modal
   * ------------------------------------------------------------------------ */
  document.addEventListener('click', async (e) => {
    const qsBtn = e.target.closest('[data-quick-shop-url]');
    if (!qsBtn) return;
    e.preventDefault();

    const modalBody = document.querySelector('[data-quick-shop-body]');
    if (!modalBody) return;

    modalBody.innerHTML = '<div style="padding:48px;text-align:center;">Loading...</div>';
    openOverlay('#quick-shop-modal');

    try {
      const url = qsBtn.dataset.quickShopUrl;
      const res = await fetch(`${url}.js`);
      const product = await res.json();

      modalBody.innerHTML = `
        <div class="pdp-layout" style="padding:28px;grid-template-columns:1fr 1fr;gap:28px;" data-product-container>
          <div class="pdp-main-media" style="aspect-ratio:1/1;">
            <img data-pdp-main-img src="${product.featured_image || ''}" alt="${product.title.replace(/"/g, '&quot;')}">
          </div>
          <div style="display:flex;flex-direction:column;gap:16px;">
            <h3 class="h3">${product.title}</h3>
            <div style="font-size:1.25rem;font-weight:700;" data-product-price>${formatMoney(product.price)}</div>
            <p style="font-size:0.92rem;color:var(--color-text-muted);">${(product.description || '').replace(/<[^>]+>/g, '').slice(0, 180)}...</p>
            <form action="/cart/add" method="post">
              <input type="hidden" name="id" value="${product.variants[0]?.id || ''}">
              <div style="margin-bottom:16px;">
                <label style="display:block;font-size:0.8rem;font-weight:600;margin-bottom:8px;">Select Option</label>
                <select class="newsletter-input" style="width:100%;height:46px;border-radius:8px;" onchange="this.form.querySelector('input[name=id]').value=this.value">
                  ${product.variants
                    .map((v) => `<option value="${v.id}" ${v.available ? '' : 'disabled'}>${v.title} — ${formatMoney(v.price)}${v.available ? '' : ' (Sold Out)'}</option>`)
                    .join('')}
                </select>
              </div>
              <button type="submit" class="btn btn-primary btn-full" ${product.available ? '' : 'disabled'}>
                ${product.available ? 'Add to Cart' : 'Sold Out'}
              </button>
            </form>
            <a href="${product.url}" class="btn btn-outline btn-full btn-sm">View Full Details</a>
          </div>
        </div>`;
    } catch (err) {
      modalBody.innerHTML = '<div style="padding:48px;text-align:center;">Unable to load product.</div>';
    }
  });

  /* ------------------------------------------------------------------------
   * 7. Wishlist (LocalStorage) & Recently Viewed
   * ------------------------------------------------------------------------ */
  function initWishlist() {
    const KEY = 'paceform_wishlist';
    const getList = () => JSON.parse(localStorage.getItem(KEY) || '[]');
    const saveList = (arr) => localStorage.setItem(KEY, JSON.stringify(arr));

    const syncButtons = () => {
      const list = getList();
      document.querySelectorAll('[data-wishlist-handle]').forEach((btn) => {
        btn.classList.toggle('is-active', list.includes(btn.dataset.wishlistHandle));
      });
    };

    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-wishlist-handle]');
      if (!btn) return;
      e.preventDefault();
      const handle = btn.dataset.wishlistHandle;
      let list = getList();
      if (list.includes(handle)) {
        list = list.filter((h) => h !== handle);
      } else {
        list.push(handle);
      }
      saveList(list);
      syncButtons();
    });

    syncButtons();
  }

  function initRecentlyViewed() {
    const KEY = 'paceform_recent';
    const currentHandle = document.querySelector('[data-current-product-handle]')?.dataset.currentProductHandle;
    let handles = JSON.parse(localStorage.getItem(KEY) || '[]');

    if (currentHandle) {
      handles = [currentHandle, ...handles.filter((h) => h !== currentHandle)].slice(0, 6);
      localStorage.setItem(KEY, JSON.stringify(handles));
    }

    const container = document.querySelector('[data-recently-viewed-grid]');
    if (!container) return;

    const toShow = handles.filter((h) => h !== currentHandle).slice(0, 3);
    if (!toShow.length) {
      const section = container.closest('[data-recently-viewed-section]');
      if (section) section.style.display = 'none';
      return;
    }

    Promise.all(toShow.map((h) => fetch(`/products/${h}.js`).then((r) => (r.ok ? r.json() : null)))).then((items) => {
      const valid = items.filter(Boolean);
      if (!valid.length) return;
      container.innerHTML = valid
        .map(
          (p) => `
        <article class="product-card">
          <a href="${p.url}" class="product-card-media">
            <div class="product-card-circle-bg"></div>
            <img class="product-card-img" src="${p.featured_image || ''}" alt="${p.title.replace(/"/g, '&quot;')}" loading="lazy">
          </a>
          <div class="product-card-meta">
            <div class="product-card-bottom">
              <a href="${p.url}" class="product-card-title">${p.title}</a>
              <span class="product-card-price">${formatMoney(p.price)}</span>
            </div>
          </div>
        </article>`
        )
        .join('');
    });
  }

  /* ------------------------------------------------------------------------
   * 8. Collection Sort & Filter
   * ------------------------------------------------------------------------ */
  function initCollectionControls() {
    const sortSelect = document.querySelector('[data-collection-sort]');
    if (sortSelect) {
      sortSelect.addEventListener('change', () => {
        const url = new URL(window.location.href);
        url.searchParams.set('sort_by', sortSelect.value);
        window.location.href = url.toString();
      });
    }
  }

  /* ------------------------------------------------------------------------
   * Boot
   * ------------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', () => {
    initHeader();
    initPredictiveSearch();
    initProductContainers();
    initWishlist();
    initRecentlyViewed();
    initCollectionControls();
  });
})();
