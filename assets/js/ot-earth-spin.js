/* A single renderer: photographic Earth -> continental points -> a perspective wave.
   The same particles travel between shapes. 2D preserves the story when WebGL is unavailable. */
(() => {
  'use strict';
  const earth = document.getElementById('earthJourney');
  let canvas = earth?.querySelector('.earth-journey__canvas');
  if (!earth || !canvas) return;
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const compact = matchMedia('(max-width:900px)');
  const coarse = matchMedia('(pointer:coarse)');
  const mobileHost = () => compact.matches || coarse.matches;
  const memory = Number(navigator.deviceMemory || 8);
  const lite = memory <= 4 || mobileHost();
  const frameMs = lite ? 50 : 33;
  const mobileRestricted = () => !!navigator.connection?.saveData || Number(navigator.deviceMemory || 8) <= 2 || Number(navigator.hardwareConcurrency || 4) <= 2;
  const mobileFrameMs = () => memory <= 4 ? 66 : 50;
  const clamp = v => Math.min(1, Math.max(0, v));
  let continuation = null;
  const state = () => continuation || ({
    pulse: +earth.dataset.pulse || 0, morph: +earth.dataset.morph || 0,
    opacity: +earth.dataset.opacity || 0, x: +earth.dataset.centerX || innerWidth * .78,
    y: +earth.dataset.centerY || innerHeight * .5, diameter: +earth.dataset.diameter || 540,
    rail: +earth.dataset.rail || 0
  });
  let frame = 0, last = 0, angle = -Math.PI / 6, mode = '', requested = false;

  let ctx, fallbackPhoto, fallbackSurface, fallbackPoints = [];
  const fallbackFrames = new Map();
  let mobileBlend;
  let disposed = false, suspended = false;
  const textureURL = '/assets/img/orbit/nasa-blue-marble-clouds-2048.webp';

  function sample(image, width = 384, height = 192, step = 2) {
    const buffer = document.createElement('canvas');
    buffer.width = width; buffer.height = height;
    const context = buffer.getContext('2d', {willReadFrequently:true});
    if (!context) return [];
    context.drawImage(image, 0, 0, width, height);
    const pixels = context.getImageData(0, 0, width, height).data;
    const result = [];
    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        const offset = (y * width + x) * 4;
        const r = pixels[offset], g = pixels[offset + 1], b = pixels[offset + 2];
        const ocean = b > r * 1.14 && b > g * 1.04;
        const cloud = Math.max(r,g,b) - Math.min(r,g,b) < 18 && r > 188;
        if (ocean && (x + y * 3) % 14 !== 0) continue;
        if (cloud && (x + y) % 8 !== 0) continue;
        const lon = x / width * Math.PI * 2 - Math.PI;
        const lat = Math.PI * .5 - y / height * Math.PI;
        result.push([Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon), (x * .173 + y * .311) % (Math.PI * 2)]);
      }
    }
    return result;
  }
  let worker, local, pending, latest, timer, shown=false;
  const cores=navigator.hardwareConcurrency || 4;
  const ceiling=memory<=3 || cores<=3 ? 0 : memory<=4 || cores<=5 ? 1 : 2;
  const levels=['lite','balanced','high'];
  let tier=ceiling,budget=0,slow=0,stable=0,previous=0;
  const rate=()=>continuation?66:[66,50,mobileHost()?41:33][tier];
  const blocking=()=>document.hidden||disposed||suspended||reduced.matches||earth.orbit?.limited();
  function configure(q){
    tier=q; budget=slow=stable=0;
    earth.dataset.quality=levels[q];
  }
  // Use windows of delivered frames, never an OS or browser-name test.
  function adapt(t){
    if(previous && t-previous<1000){
      budget++;
      if(t-previous>rate()*1.65+6)slow++;
      if(budget>=32){
        if(slow>=8 && tier>0) configure(tier-1);
        else if(!slow && tier<ceiling && ++stable>=5)configure(tier+1);
        else if(slow)stable=0;
        budget=slow=0;
      }
    }
    previous=t;
  }
  function stop(){
    if(frame)cancelAnimationFrame(frame);
    frame=last=previous=0;
  }
  function run(now){
    if(!frame||blocking()){stop();return;}
    if(now-last>=rate()-.7){
      const delta=last?Math.min(now-last,100):frameMs;
      const period=mobileHost()?28000:42000;
      angle=(angle+delta*(earth.orbit?.speed(period,delta)??(2*Math.PI/period)))%(Math.PI*2);
      draw(now);
      last=now;
    }
    frame=requestAnimationFrame(run);
  }
  function sync(){
    if(!mode||blocking()){stop();return;}
    const show=continuation ? continuation.animate : earth.dataset.animate==='true';
    if(show){if(!frame)frame=requestAnimationFrame(run);}
    else {
      stop();
      if(continuation || +earth.dataset.opacity>.005)draw(performance.now());
    }
  }
  function resize(){
    if(ctx){
      const ratio=Math.min(devicePixelRatio || 1,1.25);
      canvas.width=Math.round(innerWidth*ratio);canvas.height=Math.round(innerHeight*ratio);
      ctx.setTransform(ratio,0,0,ratio,0,0);
    }
    if(mode && !blocking())sync();
  }
  function sizeFor(s){
    const square=!continuation && !s.pulse && !s.morph;
    const ratio=Math.min(devicePixelRatio||1,mobileHost()?1.25:1.4)*[.78,.9,1][tier];
    if(square){
      // Quantization prevents a GPU allocation for every scroll pixel.
      const edge=Math.max(192,Math.ceil(s.diameter*1.36*ratio/128)*128);
      return {square,w:edge,h:edge};
    }
    return {square,w:Math.round(innerWidth*ratio),h:Math.round(innerHeight*ratio)};
  }
  let lastStyle='';
  function position({s,box}){
    const size=s.diameter*1.36;
    const css=box.square ? 'width:'+size+'px;height:'+size+'px;transform:translate3d('+(s.x-size/2)+'px,'+(s.y-size/2)+'px,0)' : '';
    if(css!==lastStyle){canvas.style.cssText=css;lastStyle=css;}
  }
  function complete(result){
    const pose=pending;
    pending=null;
    if(!pose || disposed)return;
    if(!shown){
      shown=true;
      clearTimeout(timer);
      earth.classList.add('is-rendering');
      earth.dataset.renderer='webgl';
      performance.mark('ot-earth-first-frame',{detail:result.timings});
    }
    if(earth.dataset.particleCount!==String(result.particles))earth.dataset.particleCount=String(result.particles);
    // Minimal per-frame evidence, outside DOM mutation and style recalculation.
    earth.otFrame={angle:pose.angle,t:performance.now(),arcs:result.arcs,box:pose.box};
    adapt(earth.otFrame.t);
    position(latest?.box.square&&pose.box.square?latest:pose);
    if(latest && !blocking() && (continuation||+earth.dataset.opacity>.005)){
      const next=latest;latest=null;send(next);
    }else latest=null;
  }
  function send(pose){
    pending=pose;
    if(worker)worker.postMessage(pose);
    else try{complete({...local.render(pose),timings:local.timings});}catch{fail();}
  }
  function draw(now){
    const s=state();
    if(mode==='canvas2d'){draw2D(now,s);return;}
    const pose={type:'draw',s,angle,now,width:innerWidth,height:innerHeight,quality:tier,
      box:sizeFor(s),links:earth.orbit?.links()||0,first:!shown};
    if(pending){latest=pose;return;}
    send(pose);
  }
  function stopWorker(){
    clearTimeout(timer);
    worker?.terminate();worker=null;
    local?.dispose();local=null;
    latest=pending=null;
  }
  function draw2D(now,s) {
    const w = innerWidth, h = innerHeight, time = now * .001;
    ctx.clearRect(0,0,w,h);
    const radius = s.diameter * .5;
    // Mobile uses the same spherical surface in the HERO and continuation, with
    // interpolated cached frames; desktop keeps its approved fallback unchanged.
    const continuedPhoto=earth.orbit?.coversSky()||continuation||(mobileHost()&&!reduced.matches&&!mobileRestricted())?fallbackSphere():null;
    if ((continuedPhoto||fallbackPhoto) && s.pulse < 1) {
      ctx.globalAlpha = (1 - s.pulse) * (1 - s.morph);
      ctx.save();
      ctx.beginPath(); ctx.arc(s.x,s.y,radius*.98,0,Math.PI*2); ctx.clip();
      ctx.filter = 'none';
      ctx.drawImage(continuedPhoto||fallbackPhoto,s.x-radius,s.y-radius,s.diameter,s.diameter);
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'lighter';
    const count = mobileHost() && s.pulse < .01 ? 0 : fallbackPoints.length;
    const columns = Math.ceil(Math.sqrt(count * 1.85));
    const rows = Math.ceil(count / columns);
    for (let i = 0; i < count; i++) {
      const p = fallbackPoints[i];
      const x = p[0] * Math.cos(angle) + p[2] * Math.sin(angle);
      const z = -p[0] * Math.sin(angle) + p[2] * Math.cos(angle);
      const u = (i % columns) / Math.max(1,columns-1), v = Math.floor(i/columns)/Math.max(1,rows-1);
      const waveX = s.rail + (w-s.rail) * (-.12 + u*1.24);
      const depth = .35 + v*.65;
      const waveY = h*.53 + v*h*.43 + Math.sin(u*10+time*.65+v*5)*h*.065*depth + Math.cos(u*17-v*8+time*.4)*h*.022;
      const px = s.x + x*radius*(1-s.morph) + (waveX-s.x)*s.morph;
      const py = s.y - p[1]*radius*(1-s.morph) + (waveY-s.y)*s.morph;
      const alpha = s.pulse * ((1-s.morph)*Math.max(0,z*.6+.3) + s.morph*(.22+depth*.5));
      if (alpha < .01) continue;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = v > .62 ? '#a78bfa' : '#67e8f9';
      const size = (lite ? 1.1 : 1.35) * (.7 + depth*.5);
      ctx.fillRect(px,py,size,size);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  // Desktop uses the original continuation fallback. Mobile blends nearby surface
  // frames instead of regenerating a full spherical projection on every paint.
  function fallbackSphere(){
    if(!fallbackSurface)return null;
    if(!mobileHost())return fallbackSphereFrame(Math.round(angle*32/(Math.PI*2)),32,lite?112:176);
    const phase=((angle/(Math.PI*2)%1)+1)%1*64,step=Math.floor(phase),blend=phase-step;
    // Keep the enlarged V2.6 globe legible without projecting viewport-sized frames.
    const size=256,a=fallbackSphereFrame(step,64,size),b=fallbackSphereFrame((step+1)%64,64,size);
    if(!mobileBlend){mobileBlend=document.createElement('canvas');mobileBlend.width=mobileBlend.height=size;}
    const g=mobileBlend.getContext('2d');g.clearRect(0,0,size,size);
    // Fade the first frame before adding the second, retaining a solid silhouette.
    g.globalCompositeOperation='copy';g.globalAlpha=1-blend;g.drawImage(a,0,0);
    g.globalCompositeOperation='lighter';g.globalAlpha=blend;g.drawImage(b,0,0);g.globalCompositeOperation='source-over';g.globalAlpha=1;
    return mobileBlend;
  }
  function fallbackSphereFrame(step,steps,size){
    const key=steps+':'+step;
    if(fallbackFrames.has(key))return fallbackFrames.get(key);
    const c=document.createElement('canvas');c.width=c.height=size;
    const g=c.getContext('2d'),out=g.createImageData(size,size),src=fallbackSurface;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const nx=(x+.5)/size*2-1,ny=1-(y+.5)/size*2,d=nx*nx+ny*ny;if(d>1)continue;
      const z=Math.sqrt(1-d),lon=Math.atan2(nx,z)+step/steps*Math.PI*2;
      const u=((lon/Math.PI/2+.5)%1+1)%1,v=Math.acos(ny)/Math.PI;
      const k=(Math.min(src.height-1,Math.floor(v*src.height))*src.width+Math.floor(u*src.width))*4,i=(y*size+x)*4;
      const light=.3+.7*Math.max(0,nx*.38+ny*.55+z*.75),rim=.5+.5*Math.sqrt(z);
      out.data[i]=src.data[k]*light*rim;out.data[i+1]=src.data[k+1]*light*rim;out.data[i+2]=src.data[k+2]*light*rim;out.data[i+3]=255;
    }
    g.putImageData(out,0,0);if(fallbackFrames.size>=6)fallbackFrames.delete(fallbackFrames.keys().next().value);fallbackFrames.set(key,c);return c;
  }
  // A failed fallback load is retryable on focus/visibility without allocating WebGL again.
  function retryFallback() {
    requested=false;
    earth.dataset.renderer='static';
    earth.dataset.fallbackState='retry';
  }
  function fallback() {
    requested=true;
    earth.dataset.fallbackState='loading';
    stopWorker();
    const replacement = document.createElement('canvas');
    replacement.className = canvas.className; replacement.setAttribute('aria-hidden','true');
    canvas.replaceWith(replacement); canvas = replacement;
    ctx = canvas.getContext('2d');
    if (!ctx) { retryFallback(); return; }
    const map = new Image();
    map.onload = () => {
      if (disposed) return;
      try{const c=document.createElement('canvas');c.width=mobileHost()?1024:256;c.height=c.width/2;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(map,0,0,c.width,c.height);fallbackSurface=g.getImageData(0,0,c.width,c.height);}catch{fallbackSurface=null;}
      // A static photograph cannot substitute for failed mobile surface sampling.
      if (mobileHost() && !fallbackSurface) { retryFallback(); return; }
      try { fallbackPoints = sample(map,192,96,2); } catch { fallbackPoints = []; }
      // A deterministic surface still works if texture sampling is unavailable.
      if (!fallbackPoints.length) for(let i=0;i<1200;i++) {
        const lat = Math.acos(1 - 2*(i+.5)/1200), lon = i*2.399963;
        fallbackPoints.push([Math.sin(lat)*Math.cos(lon),Math.cos(lat),Math.sin(lat)*Math.sin(lon),lon]);
      }
      const image = new Image();
      function fallbackReady() {
        if(disposed)return;
        mode='canvas2d';
        earth.dataset.renderer=mode;
        earth.dataset.fallbackState='ready';
        earth.classList.add('is-rendering');
        resize(); sync();
      }
      image.onload = () => { if(disposed)return; fallbackPhoto=image; fallbackReady(); };
      image.onerror = () => {
        if(disposed)return;
        if(!fallbackSurface){retryFallback();return;}
        fallbackReady();
      };
      image.src='/assets/img/orbit/ot-earth-atmosphere-static-v2.webp';
    };
    map.onerror = retryFallback; // Retain the CSS photograph; visibility/focus may retry.
    map.src=textureURL;
  }
  const asset=path=>new URL(path,document.baseURI).href;
  const scriptURL='/assets/js/ot-earth-scene.js?v=11';
  let recovering=false;
  function fail(){
    if(recovering||disposed)return;
    recovering=true;
    configure(0);
    stop();mode='';
    earth.classList.remove('is-rendering');
    earth.dataset.engine='fallback';
    earth.dataset.renderer='static';
    fallback();
  }
  function ready(){
    if(disposed||recovering)return;
    mode='webgl';
    clearTimeout(timer);
    sync();
  }
  function script(src){
    return new Promise((resolve,reject)=>{
      const node=document.createElement('script');
      node.async=true;node.onload=resolve;node.onerror=reject;
      node.src=src;document.head.append(node);
    });
  }
  async function start(){
    if(blocking()){requested=false;return;}
    if(recovering){fallback();return;}
    configure(ceiling);
    const options={type:'init',vendor:asset('/assets/js/vendor/three-r128.min.js'),
      base:asset(textureURL),night:asset('/assets/img/orbit/nasa-city-lights-2048.webp'),quality:tier};
    timer=setTimeout(fail,15000);
    try{
      if(window.Worker&&canvas.transferControlToOffscreen&&window.createImageBitmap){
        worker=new Worker(scriptURL);
        worker.onerror=fail;
        worker.onmessage=({data})=>{
          if(data.type==='ready')ready();
          else if(data.type==='done')complete(data);
          else fail();
        };
        const surface=canvas.transferControlToOffscreen();
        earth.dataset.engine='worker';
        worker.postMessage({...options,canvas:surface},[surface]);
      }else{
        earth.dataset.engine='main';
        await Promise.all([script(options.vendor),script(scriptURL)]);
        if(disposed||recovering)return;
        local=window.otEarthScene;
        await local.init({...options,canvas},fail);
        ready();
      }
    }catch{fail();}
  }
  function load(){
    if(requested||blocking()||(mobileHost()&&mobileRestricted()))return;
    requested=true;
    // Let first paint and accessible navigation proceed before GPU setup.
    requestAnimationFrame(()=>requestAnimationFrame(start));
  }
  earth.addEventListener('ot-earth-continuum',event=>{
    // Dataset remains owned by the original timeline. Do not rewrite its hero values.
    const p=Number(earth.dataset.opacity)<.005?event.detail:null;
    continuation=p?{...p,pulse:0,morph:0,rail:0}:null;

    earth.classList.toggle('is-continuum',!!continuation);
    earth.style.setProperty('--continuum-opacity',String(p?.opacity||0));
    sync();
  });
  earth.addEventListener('ot-earth-visibility',()=>{
    if(Number(earth.dataset.opacity)>.005){continuation=null;earth.classList.remove('is-continuum');}
    sync();
  });
  function resume() { load(); resize(); sync(); }
  addEventListener('resize',()=>{resize();if(mobileHost())sync();},{passive:true});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)load();sync();});
  addEventListener('focus',()=>{if(mobileHost())resume();});
  reduced.addEventListener('change',()=>{load();sync();});
  compact.addEventListener('change',resume);
  navigator.connection?.addEventListener('change',()=>{load();sync();});
  // Retained mobile hosts may emit pagehide/pageshow with persisted=false.
  // Pause submissions in both cases; a real document unload releases its
  // dedicated worker and canvas with the document. Never permanently disable
  // a live document solely because the BFCache flag is false.
  addEventListener('pagehide',()=>{
    suspended=true; stop(); latest=null;
  });
  addEventListener('pageshow',()=>{suspended=false;resume();});
  load();
})();
