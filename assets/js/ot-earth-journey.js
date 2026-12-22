/* One scroll timeline shared by the globe and its particle surface. No scroll interception. */
(() => {
  'use strict';
  const earth = document.getElementById('earthJourney');
  const hero = document.getElementById('inicio');
  const visual = hero?.querySelector('.hero-visual');
  if (!earth || !hero || !visual) return;
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const mobile = matchMedia('(max-width:900px)');
  const coarse = matchMedia('(pointer:coarse)');
  const mobileHost = () => mobile.matches || coarse.matches;
  // 4 GiB is an approximate capability signal, not a reason to disable a globe.
  // The renderer gives this tier a smaller frame budget; severe limits stay static.
  const mobileRestricted = () => !!navigator.connection?.saveData || Number(navigator.deviceMemory || 8) <= 2 || Number(navigator.hardwareConcurrency || 4) <= 2;
  const clamp = v => Math.min(1, Math.max(0, v));
  const smooth = v => { v = clamp(v); return v * v * (3 - 2 * v); };
  let frame = 0, pointerX = 0, pointerY = 0;
  document.documentElement.classList.add('has-earth-journey', 'has-immersive-universe');

  function update() {
    frame = 0;
    const h = innerHeight, w = innerWidth;
    const heroRect = hero.getBoundingClientRect();
    const target = visual.getBoundingClientRect();
    const isMobile = mobile.matches;
    const style = getComputedStyle(document.documentElement);
    const rail = isMobile ? 0 : parseFloat(style.getPropertyValue('--rail')) || 250;
    const headerHeight = parseFloat(style.getPropertyValue('--top')) || 60;
    const pointerTravelY = 9;
    const clearance = 14;
    // Include the atmosphere around the projected globe and room for pointer movement.
    const atmosphereScale = .53;
    const safeTop = headerHeight + clearance + pointerTravelY;
    const safeBottom = h - clearance - pointerTravelY;
    const openingDiameter = Math.max(1, (safeBottom - safeTop) / (2 * atmosphereScale));
    const diameter = isMobile ? Math.min(target.width * 1.04, target.height * 1.02, 560) : Math.min((w - rail) * .45, target.height * 1.05, 610, openingDiameter);
    const baseX = isMobile ? target.left + target.width * .5 : Math.min(target.left + target.width * .52, w - diameter * .53 - 40);
    const radius = diameter * atmosphereScale;
    const pageY = scrollY - (earth.orbit?.height() || 0);
    const openingCenter = target.top + pageY + target.height * .48;
    // Resolve the opening position first, then let it travel naturally with the document.
    const baseY = isMobile ? target.top + target.height * .5 :
      Math.max(safeTop + radius, Math.min(openingCenter, safeBottom - radius)) - pageY;
    const travel = Math.max(1,heroRect.height * .9);
    const progress = reduced.matches || mobile.matches ? 0 : clamp(-heroRect.top / travel);
    const pulse = smooth((progress - .06) / .30);
    const morph = smooth((progress - .32) / .48);
    const fade = mobile.matches ? smooth((h * .25 - heroRect.bottom) / (h * .25)) : smooth((progress - .65) / .35);
    const visible = heroRect.bottom > 0 && heroRect.top < h;
    const opacity = visible ? 1 - fade : 0;
    const cx = baseX + pointerX * (1 - morph) * 12;
    const cy = baseY + pointerY * (1 - morph) * pointerTravelY;
    const next = {
      progress: progress.toFixed(4), pulse: pulse.toFixed(4), morph: morph.toFixed(4),
      opacity: opacity.toFixed(4), centerX: cx.toFixed(1), centerY: cy.toFixed(1),
      diameter: diameter.toFixed(1), rail: String(rail), animate: String(opacity > .005 && !document.hidden && !reduced.matches && (!mobileHost() || (!mobileRestricted() && cy + diameter * .5 > 0 && cy - diameter * .5 < h)))
    };
    next.ribbonFloor = String((hero.querySelector('.hero-proof')?.getBoundingClientRect().bottom || 0) + 40);
    earth.orbit?.compose(next, pageY);
    for (const key in next) {
      if (earth.dataset[key] !== next[key]) earth.dataset[key] = next[key];
    }
    earth.style.setProperty('--earth-left', `${next.centerX}px`);
    earth.style.setProperty('--earth-top', `${next.centerY}px`);
    earth.style.setProperty('--earth-size', `${next.diameter}px`);
    earth.style.setProperty('--earth-opacity', next.opacity);
    earth.style.setProperty('--earth-photo', ((1 - pulse) * (1 - morph)).toFixed(4));
    earth.style.setProperty('--earth-wave', (pulse * morph * opacity).toFixed(4));
    earth.classList.toggle('is-wave', morph > .55 && opacity > .1);
    earth.dispatchEvent(new Event('ot-earth-visibility'));
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(update); }
  addEventListener('scroll', schedule, {passive:true});
  addEventListener('resize', schedule, {passive:true});
  document.addEventListener('visibilitychange', schedule);
  reduced.addEventListener('change', schedule);
  mobile.addEventListener('change', schedule);
  navigator.connection?.addEventListener('change', schedule);
  // Font loading can change the dedicated mobile globe block after the first frame.
  document.fonts?.ready.then(schedule);
  const layoutObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
  layoutObserver?.observe(hero); layoutObserver?.observe(visual);
  // Pointer movement never controls scrolling or text; touch remains a normal page.
  hero.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || mobile.matches || reduced.matches) return;
    pointerX = (event.clientX / innerWidth - .5) * 2;
    pointerY = (event.clientY / innerHeight - .5) * 2;
    schedule();
  }, {passive:true});
  hero.addEventListener('pointerleave', () => { pointerX = pointerY = 0; schedule(); });
  update();
})();
