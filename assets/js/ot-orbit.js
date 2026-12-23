/* Orbit is a scroll track, not a scroll handler. Journey owns layout,
   Spin owns time and the sole WebGL context. No video or second globe. */
(() => {
  'use strict';
  const track = document.getElementById('otOrbit');
  const earth = document.getElementById('earthJourney');
  const replay = document.getElementById('orbitReplay');
  const home = document.getElementById('conteudo');
  if (!track || !earth || !home || !replay || getComputedStyle(track.querySelector('.orbit-stage')).position !== 'fixed') return;
  const enter = track.querySelector('.orbit-enter');
  const copy = [...track.querySelectorAll('p')];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const limited = () => motion.matches || !!navigator.connection?.saveData ||
    (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 4) <= 2;
  const tools = track.querySelector('.orbit-tools');
  const clamp = n => Math.min(1, Math.max(0,n));
  function ease(a,b,n) {
    const k = clamp((n-a)/(b-a));
    return k*k*(3-2*k);
  }
  const mix = (a,b,k) => a+(b-a)*k;
  const sky = document.createElement('div');
  sky.className = 'orbit-sky';
  const height = () => track.offsetHeight;
  let active = false, blend = 1, links = 0, lastPose = "";
  const windows = [[-.2,-.1,.13,.215],[.165,.25,.37,.46],[.405,.49,.605,.685],[.635,.71,.805,.895]];
  function show() {
    if (limited()) return;
    track.hidden = false;
    if (!height()) { track.hidden = true; return; }
    // Rotation of a phone must not rewrite the scroll distance already travelled.
    track.style.height = height() + 'px';
    earth.prepend(sky);
    document.body.classList.add('orbit-live');
    track.setAttribute('role','main');
    active = true;
    blend = 0;
  }
  function finish() {
    if (!active) return;
    active = false;
    document.body.classList.remove('orbit-live','orbit-arriving');
    document.body.style.removeProperty('--arrival');
    sky.remove();
    track.removeAttribute('role');
    links = 0;
    blend = 1;
    lastPose = "";
    document.documentElement.classList.remove('orbit-boot');
  }
  function focusHome() {
    home.tabIndex = -1;
    home.focus({preventScroll:true});
  }
  function skip(event) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    finish();
    window.scrollTo({top:height(),behavior:'instant'});
    focusHome();
    window.dispatchEvent(new Event('resize'));
  }
  enter.addEventListener('click',skip);
  document.querySelector('.skip-link')?.addEventListener('click',event => { if (active) skip(event); });
  replay.addEventListener('click', event => {
    if (limited()) return;
    event.preventDefault();
    show();
    window.scrollTo({top:0,behavior:'instant'});
    enter.focus({preventScroll:true});
    window.dispatchEvent(new Event('resize'));
  });
  function availability() {
    replay.hidden = limited();
    if (!limited()) return;
    const y = scrollY-height(), wasActive = active;
    finish();
    track.hidden = true;
    window.scrollTo({top: Math.max(0,y),behavior:'instant'});
    if (wasActive) focusHome();
    window.dispatchEvent(new Event('resize'));
  }
  motion.addEventListener('change',availability);
  navigator.connection?.addEventListener('change',availability);
  replay.hidden = limited();
  if (!location.hash && !limited() && !track.dataset.orbitSkipped) {
    show();
    if (active && scrollY) window.scrollTo({top:0,behavior:'instant'});
  } else if (document.documentElement.classList.contains('orbit-boot')) {
    document.documentElement.classList.remove('orbit-boot');
    document.body.classList.remove('orbit-live');
    track.hidden = true;
  }

  // Leave the original consent dialog in control of its own layout.
  // Only the cinematic composition yields space to the initial notice.
  let noticeHeight = 0;
  function measureNotice() {
    const notice = document.querySelector('#otConsent[data-initial-notice="true"]:not([hidden]):not(.ot-consent--inline)');
    const next = notice ? Math.min(innerHeight * .47,notice.offsetHeight + 28) : 0;
    if (next === noticeHeight) return;
    noticeHeight = next;
    if (active) requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  }
  const observer = new MutationObserver(() => {
    const el=document.getElementById('otConsent');
    if (!el) return;
    observer.disconnect();
    new ResizeObserver(measureNotice).observe(el);
    new MutationObserver(measureNotice).observe(el,{attributes:true,attributeFilter:['class','hidden','data-initial-notice']});
    measureNotice();
  });
  observer.observe(document.body,{childList:true,subtree:true});
  measureNotice();
  let previous;
  function compose(next, pageY) {
    if (pageY >= -.5 || limited() || track.hidden) {
      const focused = active && track.contains(document.activeElement);
      finish();
      if (focused) focusHome();
      return;
    }
    if (!active) show();
    const p = clamp(scrollY/height()), w = innerWidth, h = innerHeight;
    const poseKey = [p,w,h,noticeHeight,next.centerX,next.centerY,next.diameter,document.hidden].join('/');
    if (lastPose === poseKey) { Object.assign(next, previous); return; }
    lastPose = poseKey;
    const portrait = w <= h;
    const gap = Math.min(noticeHeight,.47*h);
    const available = h-gap;
    track.style.setProperty('--notice',gap+'px');
    const depart = ease(.025,.365,p), close = ease(.02,.635,p), shift = ease(.115,.345,p);
    blend = ease(.825,1,p);
    links = ease(.398,.585,p)*(1-ease(.61,.735,p));
    const arrival = ease(.867,1,p);
    document.body.style.setProperty('--arrival',arrival.toFixed(4));
    document.body.classList.toggle('orbit-arriving',p>.90);
    if (p>.90) track.removeAttribute('role');
    else if (!track.hasAttribute('role')) track.setAttribute('role','main');
    track.style.setProperty('--frame-alpha',String(1-ease(.095,.3,p)));
    track.style.setProperty('--depth',(depart*54)+'vmax');
    sky.style.setProperty('--sky-scale',String(1+.19*close));
    tools.style.opacity=String(1-ease(.87,.95,p));
    tools.style.visibility=p>.95?'hidden':'visible';
    copy.forEach((line,i) => {
      const [a,b,c,d] = windows[i], fadeIn = ease(a,b,p), fadeOut = ease(c,d,p);
      line.style.opacity = String(fadeIn*(1-fadeOut));
      line.style.setProperty('--lift',(1-fadeIn-fadeOut)*17+'px');
      line.setAttribute('aria-hidden',String(p<[0,.19,.43,.66][i] || p>=[.19,.43,.66,.9][i]));
    });
    const x = w*(portrait ? .5 : mix(.5,.725,shift));
    const y = available*(portrait ? mix(.411,.367,shift) : mix(.427,.49,shift)) +
      (h < 550 && !portrait ? 24 : 0);
    const diameter = portrait ?
      mix(Math.min(.46*w,.282*available),Math.min(.805*w,.409*available),close) :
      mix(.265*available,Math.min(.45*w,.69*available),close);
    // A moving HERO target includes the remaining native scroll distance.
    // Remove it before blending, then approach with the same terminal tangent.
    const targetY = +next.centerY+pageY;
    const tangent = pageY*ease(.975,1,p);
    next.centerX = mix(x,+next.centerX,blend).toFixed(1);
    next.centerY = mix(y,targetY-tangent,blend).toFixed(1);
    next.diameter = mix(diameter,+next.diameter,blend).toFixed(1);
    next.opacity='1';
    next.animate=String(!document.hidden);
    previous = {...next};
    document.documentElement.classList.remove('orbit-boot');
  }

  // If the timeline itself failed to load, never strand content behind a fixed stage.
  addEventListener('load', () => {
    if (!earth.dataset.progress) {
      finish();
      track.hidden = replay.hidden = true;
    }
  }, {once:true});
  let rate = active ? Math.PI/60000 : null;
  function speed(period,delta) {
    const target = mix(Math.PI/60000, 2*Math.PI/period, blend);
    // Bound the acceleration even if one fling crosses the entire handoff.
    if (rate === null || Math.abs(target-rate)<1e-8) rate=target;
    else rate=mix(rate,target,1-Math.exp(-delta/155));
    return rate;
  }
  earth.orbit = {
    height, limited, compose, links: () => links,
    coversSky: () => active && blend < .1,
    speed
  };
})();
