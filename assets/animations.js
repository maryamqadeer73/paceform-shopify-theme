/**
 * PACEFORM — Cinematic Animations Engine
 * Lightweight, zero-dependency JS for:
 *  1. Hero Particle Assembly into Athletic Shoe Silhouette
 *  2. Scroll-triggered reveal animations
 *  3. Interactive 01/02/03 Feature Showcase
 *  4. Scroll-driven 6-Layer Exploded Shoe Construction
 */
(() => {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const animationsEnabled = document.documentElement.dataset.animations !== 'false' && !prefersReducedMotion;

  /* ------------------------------------------------------------------------
   * 1. Hero Particle Canvas (Assembles into a sleek running shoe silhouette)
   * ------------------------------------------------------------------------ */
  class PaceformParticleHero {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: true });
      this.particles = [];
      this.mouse = { x: -9999, y: -9999 };
      this.rafId = null;
      this.isVisible = true;
      this.assemblyProgress = 0;

      this.resize();
      this.buildTargets();
      this.bindEvents();

      if (animationsEnabled) {
        this.loop();
      } else {
        this.assemblyProgress = 1;
        this.drawStatic();
      }
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = rect.width || window.innerWidth;
      this.height = rect.height || window.innerHeight;
      this.canvas.width = this.width * dpr;
      this.canvas.height = this.height * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    buildTargets() {
      const off = document.createElement('canvas');
      const w = 360;
      const h = 200;
      off.width = w;
      off.height = h;
      const octx = off.getContext('2d');

      // Draw a sleek modern running shoe silhouette
      octx.fillStyle = '#ffffff';
      octx.beginPath();
      octx.moveTo(46, 136);
      octx.quadraticCurveTo(32, 128, 38, 102);
      octx.quadraticCurveTo(44, 72, 74, 62);
      octx.quadraticCurveTo(96, 56, 118, 76);
      octx.quadraticCurveTo(138, 92, 165, 86);
      octx.quadraticCurveTo(212, 74, 268, 94);
      octx.quadraticCurveTo(318, 112, 326, 134);
      octx.quadraticCurveTo(328, 148, 294, 152);
      octx.quadraticCurveTo(210, 158, 136, 154);
      octx.quadraticCurveTo(72, 154, 46, 136);
      octx.closePath();
      octx.fill();

      const data = octx.getImageData(0, 0, w, h).data;
      const points = [];
      const step = this.width < 640 ? 9 : 7;

      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const alpha = data[(y * w + x) * 4 + 3];
          if (alpha > 128) {
            points.push({ x: x / w - 0.5, y: y / h - 0.5 });
          }
        }
      }

      const scaleX = Math.min(this.width * 0.72, 760);
      const scaleY = scaleX * (h / w);
      const cx = this.width * 0.5;
      const cy = this.height * 0.46;

      this.particles = points.map((pt, i) => {
        const tx = cx + pt.x * scaleX;
        const ty = cy + pt.y * scaleY;
        const angle = (i * 137.5 * Math.PI) / 180;
        const dist = 160 + (i % 9) * 45;
        return {
          x: cx + Math.cos(angle) * dist,
          y: cy + Math.sin(angle) * dist,
          tx,
          ty,
          vx: 0,
          vy: 0,
          size: (i % 3 === 0 ? 2.1 : 1.35),
          alpha: 0.25 + (i % 5) * 0.14,
          phase: i * 0.17
        };
      });

      // Add subtle ambient background starfield particles
      const ambientCount = this.width < 640 ? 28 : 55;
      for (let i = 0; i < ambientCount; i++) {
        this.particles.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          tx: Math.random() * this.width,
          ty: Math.random() * this.height,
          vx: (Math.random() - 0.5) * 0.25,
          vy: (Math.random() - 0.5) * 0.25,
          size: 1.1,
          alpha: 0.18 + Math.random() * 0.2,
          ambient: true,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    bindEvents() {
      let resizeTimer;
      window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          this.resize();
          this.buildTargets();
        }, 180);
      });

      window.addEventListener('pointermove', (e) => {
        const rect = this.canvas.getBoundingClientRect();
        this.mouse.x = e.clientX - rect.left;
        this.mouse.y = e.clientY - rect.top;
      }, { passive: true });

      if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver((entries) => {
          this.isVisible = entries[0].isIntersecting;
        }, { threshold: 0.05 });
        io.observe(this.canvas);
      }
    }

    drawStatic() {
      this.ctx.clearRect(0, 0, this.width, this.height);
      for (const p of this.particles) {
        this.ctx.fillStyle = `rgba(233, 240, 245, ${p.alpha})`;
        this.ctx.beginPath();
        this.ctx.arc(p.tx, p.ty, p.size, 0, Math.PI * 2);
        this.ctx.fill();
      }
    }

    loop(time = 0) {
      this.rafId = requestAnimationFrame((t) => this.loop(t));
      if (!this.isVisible) return;

      this.ctx.clearRect(0, 0, this.width, this.height);
      this.assemblyProgress = Math.min(1, this.assemblyProgress + 0.012);

      for (const p of this.particles) {
        if (p.ambient) {
          p.x = (p.x + p.vx + this.width) % this.width;
          p.y = (p.y + p.vy + this.height) % this.height;
        } else {
          const driftX = Math.sin(time * 0.0014 + p.phase) * 2.2;
          const driftY = Math.cos(time * 0.0012 + p.phase) * 2.2;
          const targetX = p.tx + driftX;
          const targetY = p.ty + driftY;

          const dx = targetX - p.x;
          const dy = targetY - p.y;
          p.vx = (p.vx + dx * 0.045) * 0.82;
          p.vy = (p.vy + dy * 0.045) * 0.82;

          // Subtle mouse repulsion
          const mdx = p.x - this.mouse.x;
          const mdy = p.y - this.mouse.y;
          const distSq = mdx * mdx + mdy * mdy;
          if (distSq < 9000 && distSq > 0.1) {
            const force = (1 - Math.sqrt(distSq) / 95) * 2.4;
            p.vx += (mdx / Math.sqrt(distSq)) * force;
            p.vy += (mdy / Math.sqrt(distSq)) * force;
          }

          p.x += p.vx;
          p.y += p.vy;
        }

        const pulse = 0.78 + 0.22 * Math.sin(time * 0.002 + p.phase);
        this.ctx.fillStyle = `rgba(233, 240, 245, ${(p.alpha * pulse).toFixed(3)})`;
        this.ctx.beginPath();
        this.ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        this.ctx.fill();
      }
    }
  }

  /* ------------------------------------------------------------------------
   * 2. Scroll Reveal Observer
   * ------------------------------------------------------------------------ */
  function initScrollReveals() {
    const els = document.querySelectorAll('.reveal-on-scroll');
    if (!els.length) return;

    if (!animationsEnabled || !('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );

    els.forEach((el) => observer.observe(el));
  }

  /* ------------------------------------------------------------------------
   * 3. Interactive Product Features (01 / 02 / 03)
   * ------------------------------------------------------------------------ */
  function initFeatureShowcases() {
    document.querySelectorAll('[data-feature-showcase]').forEach((root) => {
      const items = Array.from(root.querySelectorAll('[data-feature-index]'));
      const visuals = Array.from(root.querySelectorAll('[data-feature-visual]'));
      if (!items.length) return;

      const activate = (idx) => {
        items.forEach((el) => el.classList.toggle('is-active', el.dataset.featureIndex === idx));
        visuals.forEach((el) => el.classList.toggle('is-active', el.dataset.featureVisual === idx));
      };

      items.forEach((item) => {
        item.addEventListener('click', () => activate(item.dataset.featureIndex));
        item.addEventListener('mouseenter', () => {
          if (window.innerWidth > 900) activate(item.dataset.featureIndex);
        });
      });
    });
  }

  /* ------------------------------------------------------------------------
   * 4. Exploded Product Construction (SIX LAYERS. ONE SHOE.)
   * ------------------------------------------------------------------------ */
  function initExplodedSections() {
    document.querySelectorAll('[data-exploded-shoe]').forEach((section) => {
      const layers = Array.from(section.querySelectorAll('[data-layer-index]'));
      const legendItems = Array.from(section.querySelectorAll('[data-legend-index]'));
      if (!layers.length) return;

      const spread = parseFloat(section.dataset.spread || '38');

      const updatePositions = (progress) => {
        const clamped = Math.max(0, Math.min(1, progress));
        const mid = (layers.length - 1) / 2;
        layers.forEach((layer, idx) => {
          const offset = (idx - mid) * spread * clamped;
          layer.style.setProperty('--layer-offset', `${offset.toFixed(1)}px`);
        });
      };

      if (!animationsEnabled) {
        updatePositions(0.85);
      } else {
        let ticking = false;
        const onScroll = () => {
          if (ticking) return;
          ticking = true;
          requestAnimationFrame(() => {
            const rect = section.getBoundingClientRect();
            const vh = window.innerHeight || 800;
            const progress = (vh * 0.85 - rect.top) / (vh * 0.7 + rect.height * 0.35);
            updatePositions(progress);
            ticking = false;
          });
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();
      }

      legendItems.forEach((btn) => {
        btn.addEventListener('click', () => {
          const targetIdx = btn.dataset.legendIndex;
          legendItems.forEach((b) => b.classList.toggle('is-active', b.dataset.legendIndex === targetIdx));
          layers.forEach((l) => l.classList.toggle('is-highlighted', l.dataset.layerIndex === targetIdx));
        });
      });
    });
  }

  /* ------------------------------------------------------------------------
   * Boot
   * ------------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-hero-particles]').forEach((canvas) => {
      new PaceformParticleHero(canvas);
    });
    initScrollReveals();
    initFeatureShowcases();
    initExplodedSections();
  });
})();
