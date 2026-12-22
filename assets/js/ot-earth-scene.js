/* The V0.1 meshes, UVs and shaders now share a renderer independent of the DOM.
   The host sends one pose at a time. There is no animation loop here. */
(() => {
  'use strict';
  let renderer, scene, camera, photo, cityLights, atmosphere, texture, material, points, network;
  let tier, width, height, bufferW=0, bufferH=0;
  const timings={};
  function timed(name,fn) {
    const start=performance.now();
    const result=fn();
    timings[name]=performance.now()-start;
    return result;
  }

  function sample(image, width = 384, height = 192, step = 2) {
    const buffer = typeof OffscreenCanvas==='function' ? new OffscreenCanvas(width,height) : document.createElement('canvas');
    buffer.width = width; buffer.height = height;
    const context = buffer.getContext('2d', {willReadFrequently:true});
    if (!context) return [];
    context.translate(0,height); context.scale(1,-1);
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
  // Build once in local sphere coordinates. Inheriting the photo transform
  // keeps anchors registered with the NASA texture even during a reversal.
  function buildNetwork(photo) {
    const T = THREE, routes = new T.Group(), vertices=[], steps=[], dots=[];
    routes.name='OT Nexus';
    const cities=[[-46.99,-22.97],[-34.88,-8.05],[-58.38,-34.6],[-70.67,-33.45],
      [-60,-3.1],[-74.07,4.71],[-99.13,19.43],[-74,40.71],[-122.41,37.77],
      [-9.14,38.72],[-.12,51.5],[-17.44,14.7],[18.42,-33.92],[3.39,6.45],[-80.2,25.76]];
    const anchors = cities.map(([lon,lat]) => {
      const a=lon*Math.PI/180,b=lat*Math.PI/180;
      return new T.Vector3(Math.cos(a)*Math.cos(b),Math.sin(b),-Math.sin(a)*Math.cos(b));
    });
    const edges=[[0,1],[0,2],[0,3],[0,4],[0,7],[0,9],[0,12],[4,5],[1,11],[5,6],[1,14],[3,8],
      [7,8],[7,10],[7,11],[9,10],[9,11],[11,13],[12,13],[6,14],[14,7]];
    const segments=[18,32,48][tier];
    const count=[8,15,edges.length][tier];
    edges.slice(0,count).forEach(([from,to],n)=>{
      const a=anchors[from],b=anchors[to], arc=a.angleTo(b);
      for(let i=0;i<segments;i++) for(const j of [i,i+1]){
        const u=j/segments;
        const pos=a.clone().multiplyScalar(Math.sin((1-u)*arc)).addScaledVector(b,Math.sin(u*arc))
          .normalize().multiplyScalar(1.004+Math.min(.31,arc*.168)*Math.sin(Math.PI*u));
        vertices.push(...pos.toArray());
        steps.push(u,n/edges.length,n%3===1?1:0);
      }
    });
    const active=[...new Set(edges.slice(0,count).flat())];
    active.forEach(i=>dots.push(...anchors[i].clone().multiplyScalar(1.006).toArray()));
    const uniforms={amount:{value:0},theta:{value:0},size:{value:1}};
    const shader = points => new T.ShaderMaterial({
      uniforms,transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,
      vertexShader:`
        attribute vec3 route;
        varying vec3 vRoute;
        varying vec3 vPosition;
        uniform float size;
        void main(){
          vPosition = normalMatrix * position * length(modelViewMatrix[0].xyz);
          vRoute=route;
          gl_Position=projectionMatrix * modelViewMatrix * vec4(position,1.);
          gl_PointSize=size * (1.0 + route.x);
        }`,
      fragmentShader:`
        varying vec3 vRoute;
        varying vec3 vPosition;
        uniform float theta;
        uniform float amount;
        void main(){
          if(vPosition.z<0. && length(vPosition.xy)<1.) discard;
          float front=smoothstep(-.3,.12,vPosition.z);
          vec3 ink=mix(vec3(.19,.86,1.),vec3(.63,.42,1.),vRoute.z);
          ${points?`
          float r=length(gl_PointCoord-.5);
          float alpha=(1.-smoothstep(.05,.5,r))*(.72+.28*sin(theta*41.));
          ink+=vec3(.9)*(1.-smoothstep(.05,.19,r));`:`
          float wave=fract(vRoute.x-theta*12.+vRoute.y*3.);
          float pulse=1.-smoothstep(.0,.15,wave);
          float alpha=(.72+.27*pulse)*smoothstep(0.,.06,amount*1.48-vRoute.y*.43-vRoute.x);
          ink+=vec3(.8)*pulse;`}
          gl_FragColor=vec4(ink,alpha*front*amount);
        }`
    });
    function geometry(positions,data){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      g.setAttribute('route',new T.Float32BufferAttribute(data,3));
      return g;
    }
    const lines=new T.LineSegments(geometry(vertices,steps),shader(false));
    const lights=new T.Points(geometry(dots,active.flatMap((_,i)=>[i?0:.55,0,0])),shader(true));
    lines.renderOrder=lights.renderOrder=5;
    routes.add(lines,lights);
    routes.userData.uniforms=uniforms;
    photo.add(routes);
    return routes;
  }
  function nexus(photo,angle,links,diameter) {
    if (!links) { if(network)network.visible=false; return; }
    if(!network) network=buildNetwork(photo);
    network.visible=true;
    const u=network.userData.uniforms;
    u.amount.value=links;
    u.theta.value=angle;
    u.size.value=Math.max(7,Math.min(18,diameter*.032));
  }

  function buildPoints(angle){
  const data = sample(texture.image,[192,256,512][tier],[96,128,256][tier],2);
  if (!data.length) throw new Error('Empty Earth texture');
  const positions=[], targets=[], phases=[];
  const cols=Math.ceil(Math.sqrt(data.length*1.8)), rows=Math.ceil(data.length/cols);
  data.forEach((p,i)=>{positions.push(p[0],p[1],p[2]);phases.push(p[3]);targets.push((i%cols)/Math.max(1,cols-1)-.5,Math.floor(i/cols)/Math.max(1,rows-1));});
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('aTarget',new THREE.Float32BufferAttribute(targets,2));
  geometry.setAttribute('aPhase',new THREE.Float32BufferAttribute(phases,1));
  material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uTime:{value:0},uRotation:{value:angle},uRadius:{value:1},uAnchor:{value:new THREE.Vector3()},uMorph:{value:0},uOpacity:{value:0},uWaveWidth:{value:6},uWaveCenter:{value:0},uWaveY:{value:-1}},vertexShader:`
    attribute vec2 aTarget; attribute float aPhase;
    uniform float uTime,uRotation,uRadius,uMorph,uOpacity,uWaveWidth,uWaveCenter,uWaveY;
    uniform vec3 uAnchor; varying float vAlpha,vColor;
    void main(){
      float c=cos(uRotation),s=sin(uRotation);
      vec3 globe=vec3(position.x*c+position.z*s,position.y,-position.x*s+position.z*c);
      float breath=sin(aPhase+uTime*.8)*.009;
      globe=globe*(uRadius+breath)+uAnchor;
      float x=aTarget.x*uWaveWidth;
      float y=sin(x*1.7+uTime*.65+aTarget.y*3.)*.26+cos(x*2.7-aTarget.y*5.+uTime*.35)*.09;
      vec3 wave=vec3(x+uWaveCenter,uWaveY+y-aTarget.y*.65,(aTarget.y-.5)*4.2);
      vec3 p=mix(globe,wave,uMorph);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(1.9*(6./max(1.,-mv.z)),.7,3.8);
      float edge=smoothstep(0.,.08,aTarget.x+.5)*(1.-smoothstep(.92,1.,aTarget.x+.5));
      float front=clamp((-position.x*s+position.z*c)*.7+.35,.08,1.);
      vAlpha=uOpacity*mix(front,edge*(.38+aTarget.y*.5),uMorph);
      vColor=mix(position.y*.45+.5,aTarget.y,uMorph);
    }`,fragmentShader:`
      varying float vAlpha,vColor;
      void main(){float d=distance(gl_PointCoord,vec2(.5));if(d>.5)discard;
      float a=(1.-smoothstep(.05,.5,d))*vAlpha;
      vec3 color=mix(vec3(.40,.91,.98),vec3(.66,.43,.96),clamp(vColor,0.,1.));
      gl_FragColor=vec4(color,a);}
    `});
  points=new THREE.Points(geometry,material); points.frustumCulled=false; scene.add(points);
  }
  async function readTexture(url,key){
    const response=await fetch(url);
    if(!response.ok) throw Error(key);
    const blob=await response.blob();
    const t=performance.now();
    const image=await createImageBitmap(blob,{imageOrientation:'flipY',premultiplyAlpha:'none'});
    timings[key]=performance.now()-t;
    const map=new THREE.Texture(image);
    map.flipY=false;
    map.needsUpdate=true;
    return map;
  }
  async function init(options,lost){
    const {canvas,base,night,quality}=options;
    tier=quality;

    const settings={alpha:true,antialias:tier===2,powerPreference:'low-power'};
    const context=timed('context',()=>canvas.getContext('webgl2',settings)||canvas.getContext('webgl',settings));
    if(!context)throw Error('WebGL unavailable');
    const maps=Promise.all([readTexture(base,'mapDecode'),readTexture(night,'lightsDecode').catch(()=>null)]);
    canvas.addEventListener('webglcontextlost',lost,{once:true});
    renderer=new THREE.WebGLRenderer({...settings,canvas,context});
    renderer.setClearColor(0x000000,0);
    renderer.outputEncoding=THREE.sRGBEncoding;
    scene=new THREE.Scene();
    camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,100);
    camera.position.z=6;
    scene.add(new THREE.AmbientLight(0x6498ef,.2));
    const sun=new THREE.DirectionalLight(0xd1eaff,1.55);
    sun.position.set(3,5,2);
    scene.add(sun);
    const [surface,lights]=await maps;
    texture=surface;
    texture.encoding=THREE.sRGBEncoding;
          photo = new THREE.Mesh(new THREE.SphereGeometry(1,64,48),new THREE.MeshPhongMaterial({map:texture,transparent:true,shininess:14,specular:0x174470,depthWrite:false}));
    scene.add(photo);
    if(lights) {
      cityLights=new THREE.Mesh(new THREE.SphereGeometry(1,64,48),new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uLights:{value:lights},uOpacity:{value:1}},vertexShader:'varying vec2 vUv; varying vec3 vNormal; void main(){vUv=uv;vNormal=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform sampler2D uLights;uniform float uOpacity;varying vec2 vUv;varying vec3 vNormal;void main(){vec3 tex=texture2D(uLights,vUv).rgb;float intensity=max(tex.r,max(tex.g,tex.b));float cities=smoothstep(.27,.78,intensity);float night=1.-smoothstep(-.2,.75,dot(normalize(vNormal),normalize(vec3(3.,5.,2.))));gl_FragColor=vec4(1.,.72,.34,cities*(.18+night*.82)*uOpacity);}' }));scene.add(cityLights);
    }
    atmosphere = new THREE.Mesh(new THREE.SphereGeometry(1,40,24),new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.BackSide,blending:THREE.AdditiveBlending,uniforms:{uOpacity:{value:.24}},vertexShader:'varying vec3 vNormal; varying vec3 vView; void main(){vec4 p=modelViewMatrix*vec4(position,1.);vNormal=normalize(normalMatrix*normal);vView=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',fragmentShader:'uniform float uOpacity; varying vec3 vNormal; varying vec3 vView; void main(){float rim=pow(1.-abs(dot(vNormal,vView)),3.);gl_FragColor=vec4(.28,.70,1.,rim*uOpacity);}'}));
    scene.add(atmosphere);
  }

  function release(group){
    if(!group)return;
    group.traverse(node=>{node.geometry?.dispose();node.material?.dispose();});
    group.parent?.remove(group);
  }
  function render(data){
    const {s,angle,now,quality,links,box}=data;
    if(tier!==quality){
      release(network);network=null;
      release(points);points=null;
      tier=quality;
    }
    width=data.width;
    height=data.height;
    if(bufferW!==box.w||bufferH!==box.h){
      bufferW=box.w;bufferH=box.h;
      renderer.setSize(bufferW,bufferH,false);
    }
    const worldHeight=2*Math.tan(Math.PI/9)*6;
    const unit=worldHeight/height;
    const radius=s.diameter*.5*unit;
    const anchorX=(s.x-width*.5)*unit;
    const anchorY=(height*.5-s.y)*unit;
    // Crop the orthographic frustum, preserving world-space lighting and size.
    const x=box.square?anchorX:0, y=box.square?anchorY:0;
    const halfW=box.square?radius*1.36:width*.5*unit;
    const halfH=box.square?halfW:worldHeight*.5;
    camera.left=x-halfW; camera.right=x+halfW;
    camera.bottom=y-halfH; camera.top=y+halfH;
    camera.updateProjectionMatrix();
          photo.position.set(anchorX, anchorY, 0);
      photo.scale.setScalar(radius);
      photo.rotation.y = angle; photo.rotation.z = -.09;
      photo.material.opacity = (1 - s.pulse) * (1 - s.morph);
      photo.visible = photo.material.opacity > .005;
      if(cityLights){cityLights.position.copy(photo.position);cityLights.scale.setScalar(radius*1.001);cityLights.rotation.copy(photo.rotation);cityLights.material.uniforms.uOpacity.value=photo.material.opacity;cityLights.visible=photo.visible;}
      atmosphere.position.copy(photo.position); atmosphere.scale.setScalar(radius * 1.018);
      atmosphere.visible = s.morph < .25;
      atmosphere.material.uniforms.uOpacity.value = (1 - s.morph) * 1.2;

    if(s.pulse>.001 && !points) buildPoints(angle);
    if(points) points.visible=s.pulse>.001;
    if(points?.visible){
            material.uniforms.uTime.value = now * .001;
      material.uniforms.uRotation.value = angle;
      material.uniforms.uRadius.value = radius;
      material.uniforms.uAnchor.value.set(anchorX,anchorY,0);
      material.uniforms.uWaveWidth.value = (width - s.rail) * unit * 1.22;
      material.uniforms.uWaveCenter.value = s.rail * .5 * unit;
      material.uniforms.uWaveY.value = -worldHeight * .16;
      material.uniforms.uMorph.value = s.morph;
      material.uniforms.uOpacity.value = s.pulse;

    }
    nexus(photo,angle,links,s.diameter);
    if(timings.firstRender===undefined)timed('firstRender',()=>renderer.render(scene,camera));
    else renderer.render(scene,camera);
    return {particles:points?.geometry.attributes.position.count||0,arcs:network?.visible?[8,15,21][tier]:0};
  }
  function dispose() {
    texture?.image?.close();
    texture?.dispose();
    const lights=cityLights?.material.uniforms.uLights.value;
    lights?.image?.close();lights?.dispose();
    release(scene);
    renderer?.dispose();
  }
  if (typeof document!=='undefined') {
    self.otEarthScene={init,render,dispose,timings};
    return;
  }
  self.onmessage=async ({data})=>{
    try {
      if(data.type==='init'){
        importScripts(data.vendor);
        await init(data,()=>postMessage({type:'lost'}));
        postMessage({type:'ready'});
      }else if(data.type==='draw'){
        const stats=render(data);
        postMessage({type:'done',...stats,timings:data.first?timings:undefined});
      }
    }catch(error){postMessage({type:'lost',reason:error.message});}
  };
})();
