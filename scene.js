let paint=()=>{},hitConsole=()=>{};
async function setup(castings,studio,renderer,reflection,session){
 const T=THREE;
 const {signal}=session;
 siteLoading.stage(2);
 const yieldToPage=()=>globalThis.scheduler?.yield ? scheduler.yield() : new Promise(resolve=>setTimeout(resolve,0));
 const manager=new T.LoadingManager();
 const texturesReady=new Promise(resolve=>{manager.onLoad=resolve});
 manager.itemStart('scene-setup');
 let warming=true;
 await yieldToPage();
 if(signal.aborted)return;
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(24,1,1,50000);
 const bg=0xf6f5f4;scene.background=new T.Color(bg);
 installStudio(T,renderer,scene,studio);
 await yieldToPage();
 if(signal.aborted)return;
 const floor=studioFloor(T,scene,studio);
 let loadFrame=0,mechanicalFrame=false;
 function repaintAfterLoad(){
  if(!warming && !mechanicalFrame && !loadFrame && !signal.aborted)loadFrame=requestAnimationFrame(()=>{loadFrame=0;paint()});
 }
 const hw=buildHardware(T,scene,repaintAfterLoad,castings,manager);
 await yieldToPage();
 if(signal.aborted)return;
 finishHardware(T,hw,studio);
 const updateVents=batchVentRows(T,hw,renderer);
 const homeYaw=.39,homePitch=.55;
 const right=new T.Vector3(Math.cos(homeYaw),0,-Math.sin(homeYaw)),forward=new T.Vector3(Math.sin(homeYaw),0,Math.cos(homeYaw));
 function fromPhoto(x,y,h){
  return right.clone().multiplyScalar((x-836)*2.26).addScaledVector(forward,((y-414)*2.26+(h-25)*Math.cos(homePitch))/Math.sin(homePitch)).setY(h);
 }
 const guide=[[920,400,5],[954,394,5],[987,391,5],[1041,394,5],[1080,411,5],[1091,431,5],[1077,446,5],[1034,454,5],[993,448,5],[971,433,5],[972,416,6],[994,392,14],[1052,339,5],[1118,293,5],[1176,278,5],[1266,272,5],[1336,256,5],[1430,211,5],[1498,195,5],[1570,191,5],[1696,169,5],[1880,130,5],[2440,40,5],[3450,-130,5]];
 const cablePath=new T.CatmullRomCurve3([new T.Vector3(-96,23.5,-106.25),new T.Vector3(-96,23.5,-111.7),new T.Vector3(-91,16,-123),new T.Vector3(-58,6,-131),new T.Vector3(28,5,-132),...guide.map(p=>fromPhoto(...p))]);
 const rubber=new T.MeshPhysicalMaterial({color:0x202024,roughness:.57,ior:1.47,specularIntensity:.63});
 const cable=new T.Mesh(new T.TubeGeometry(cablePath,460,3.75,16,false),rubber);scene.add(cable);
 // Project both softboxes onto the sweep. The short-range contact lobe stays below the cord.
 const ribbon=[],across=[],centres=[],widths=[],weights=[],indices=[];
 const cableRadius=3.75;
 for(let i=0;i<=460;i++){
  const p=cablePath.getPointAt(i/460),t=cablePath.getTangentAt(i/460);
  const side=new T.Vector3(-t.z,0,t.x).normalize();
  const clearance=Math.max(0,p.y-cableRadius);
  const centre=[0],sigma=[2.9+.47*clearance],light=[studio.floorBounce];
  const blocked=[.82*cableRadius/(cableRadius+.60*clearance)];
  for(const emitter of studio.emitters){
   const toLight=emitter.centre.clone().sub(p),distance=toLight.length();
   const direction=toLight.divideScalar(distance);
   const scale=p.y/Math.max(1,emitter.centre.y-p.y);
   const projected=scale*(emitter.halfWidth*Math.abs(side.dot(emitter.right))+emitter.halfHeight*Math.abs(side.dot(emitter.up)));
   centre.push(-scale*distance*direction.dot(side));
   sigma.push(Math.sqrt(5.2+projected*projected/3));
   blocked.push(Math.min(.99,cableRadius/(1.25*sigma[sigma.length-1])));
   light.push(emitter.radiance*emitter.area*direction.y*Math.max(0,-direction.dot(emitter.normal))/(distance*distance+emitter.area/Math.PI));
  }
  const sum=light[0]+light[1]+light[2];
  const span=Math.max(...sigma.map((width,j)=>Math.abs(centre[j])+3.8*width));
  for(const sign of [-1,1]){
   const offset=sign*span;
   ribbon.push(p.x+side.x*offset,.035,p.z+side.z*offset);
   across.push(offset);centres.push(...centre);widths.push(...sigma);
   weights.push(...light.map((amount,j)=>blocked[j]*amount/sum));
  }
  if(i){const j=i*2;indices.push(j-2,j-1,j,j,j-1,j+1)}
 }
 const ribbonMesh=new T.BufferGeometry();
 ribbonMesh.setAttribute('position',new T.Float32BufferAttribute(ribbon,3));
 ribbonMesh.setAttribute('across',new T.Float32BufferAttribute(across,1));
 ribbonMesh.setAttribute('centres',new T.Float32BufferAttribute(centres,3));
 ribbonMesh.setAttribute('widths',new T.Float32BufferAttribute(widths,3));
 ribbonMesh.setAttribute('weights',new T.Float32BufferAttribute(weights,3));ribbonMesh.setIndex(indices);
 const shadowInk=new T.ShaderMaterial({
  vertexShader:`attribute float across;attribute vec3 centres,widths,weights;
   varying vec3 delta,sigma,blocked;
   void main(){delta=vec3(across)-centres;sigma=widths;blocked=weights;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 delta,sigma,blocked;
   void main(){vec3 q=delta/sigma;float loss=dot(exp(-.5*q*q),blocked);
   float density=(1.-pow(max(.002,1.-loss),.46))*smoothstep(.018,.37,loss);
   gl_FragColor=vec4(.059,.055,.052,density);}`,
  side:T.DoubleSide,transparent:true,depthWrite:false,toneMapped:false});
 const cordShadow=new T.Mesh(ribbonMesh,shadowInk);cordShadow.renderOrder=-1;scene.add(cordShadow);
 const browseZoom=.88;
 let zoom=0,framing=0,lid=0,powerPress=0,openPress=0,powerLight=0,insertion=0,revision=0,operating=false;
 const quickEntry=new URLSearchParams(location.search).get('entry')!=='classic';
 const rack=createDiscGallery(T,scene,cam,renderer,portfolioGames,repaintAfterLoad,loadDisc,manager,reflection.texture,quickEntry,signal);
 rack.prepare();
 manager.itemEnd('scene-setup');
 function updatePose(){
  studio.pose.value=lid;
  hw.interior.visible=lid>0;
  hw.hinge.rotation.x=-lid*hw.maxLidAngle;
  hw.pinion.rotation.x=lid*hw.maxLidAngle*hw.ratio;
  hw.powerKey.setPress(powerPress);
  hw.openKey.setPress(openPress);
  hw.powerIndicator.material.emissiveIntensity=1.7*powerLight;
 }
 function updateCamera(){
  const w=stage.clientWidth,h=stage.clientHeight;
  const homeW=Math.min(3778,Math.max(1440,w*4)),closeW=Math.max(350,350*w/h);
  const width=homeW*Math.pow(closeW/homeW,zoom),height=width*h/w;
  const yaw=T.MathUtils.lerp(homeYaw,T.MathUtils.degToRad(26.6),zoom);
  const pitch=T.MathUtils.lerp(homePitch,T.MathUtils.degToRad(33.5),zoom);
  const target=new T.Vector3(0,25+zoom*framing*36,0);
  // Distance and orientation were fitted against the early console product photograph.
  const distance=25000*Math.pow(2262/25000,zoom);
  cam.fov=T.MathUtils.radToDeg(2*Math.atan(height/(2*distance)));cam.aspect=w/h;cam.near=Math.max(4,distance*.10);
  cam.position.set(distance*Math.cos(pitch)*Math.sin(yaw),distance*Math.sin(pitch),distance*Math.cos(pitch)*Math.cos(yaw)).add(target);
  cam.lookAt(target);cam.setViewOffset(w,h,0,(.06-.03*zoom)*h,w,h);
  cam.updateProjectionMatrix();cam.updateMatrixWorld();updateVents(cam);
 }
 // Snapshot the fully lit, resolved hardware only while the rack lens clears
 // depth. Restore the actual 3D depth buffer before the disc meets the spindle.
 const plate=new T.Scene(),screenCamera=new T.Camera(),origin=new T.Vector2();
 plate.background=scene.background;
 const copy=new T.ShaderMaterial({
  uniforms:{still:{value:null},sourceStep:{value:new T.Vector2(1,1)}},depthWrite:false,depthTest:false,toneMapped:false,
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:'uniform sampler2D still; uniform vec2 sourceStep; void main(){gl_FragColor=texelFetch(still,ivec2(gl_FragCoord.xy*sourceStep),0);}'
 });
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),copy);quad.frustumCulled=false;plate.add(quad);
 let still=null,stillScale=1;
 function invalidate(){
  still?.dispose();still=null;copy.uniforms.still.value=null;
 }
 function hardware(){
  const {width:w,height:h}=renderer.domElement;
  const stable=lid===1 && framing===1 && zoom===browseZoom && powerLight===1 &&
   !openPress && !powerPress && rack.overlay() &&
   renderer.capabilities.isWebGL2;
  if(!stable){invalidate();renderer.render(scene,cam);return}
  // Reuse the sharper capture when a hover starts. Only recapture on an
  // upgrade or a camera/pose change. Texture coordinates follow the viewport.
  if(still && stillScale<activeScale)invalidate();
  if(still){
   copy.uniforms.sourceStep.value.set(Math.round(w*stillScale)/Math.round(w*activeScale),
    Math.round(h*stillScale)/Math.round(h*activeScale));
   renderer.render(plate,screenCamera);return;
  }
  stillScale=activeScale;
  renderer.render(scene,cam);
  still=new T.FramebufferTexture(w,h);
  renderer.copyFramebufferToTexture(origin,still);
  copy.uniforms.still.value=still;
 }
 // Select the initial tier during the zoom. Only grade continuous rack motion;
 // idling and a single slow allocation are not evidence of a slow GPU.
 const tiers=[1,.85,.70,.55],intervals=[],samples=[];
 let ratio=1,activeScale=1,tier=0,restoreTimer=0,previousTick=0,drawTime=0;
 signal.addEventListener('abort',()=>{
  revision++;
  if(loadFrame)cancelAnimationFrame(loadFrame);
  clearTimeout(restoreTimer);
  invalidate();
 },{once:true});
 let refine=false,cooldown=0,trial=null,fastWindows=0,holdUntil=0;
 function resetSample(){
  samples.length=0;drawTime=0;trial=null;fastWindows=0;
 }
 function setScale(scale){
  if(activeScale===scale)return;
  // Resizing MSAA + transmission on each hover stalled the first frames.
  // Keep both allocations, vary the viewport and scale only the clipped canvas.
  activeScale=scale;
  const c=renderer.domElement;
  const w=Math.max(1,Math.round(c.width*scale)),h=Math.max(1,Math.round(c.height*scale));
  renderer.setViewport(0,0,(w+.01)/ratio,(h+.01)/ratio);
  c.style.transformOrigin='bottom left';
  c.style.transform=scale===1?'':'scale('+c.width/w+','+c.height/h+')';
  drawTime=0;samples.length=0;cooldown=4;
 }
 function chooseScale(){
  if(intervals.length<10){if(intervals.length>=4)tier=2;return}
  const sorted=intervals.slice().sort((a,b)=>a-b);
  const p70=sorted[Math.floor(sorted.length*.7)];
  tier=p70>=30 ? 2 : p70>=20 ? 1 : 0;
 }
 function adapt(now){
  const dt=now-drawTime;
  drawTime=now;
  if(document.hidden || dt>=100){samples.length=0;return}
  if(dt<=0 || now<holdUntil)return;
  if(cooldown){cooldown--;return}
  samples.push(dt);
  if(samples.length<18)return;
  samples.sort((a,b)=>a-b);
  const mid=(samples[8]+samples[9])*.5,tail=samples[15];
  samples.length=0;
  if(trial){
   // Roll back a reduction that bought neither throughput nor smoother tails.
   if(mid>trial.mid*.94 && tail>trial.tail*.94){tier--;holdUntil=now+4000}
   trial=null;return;
  }
  if(mid>=22 && tail>=23 && tier<tiers.length-1){
   trial={mid,tail};tier++;fastWindows=0;
  }else if(mid<=11 && tail<=14 && tier>0){
   if(++fastWindows>=4){tier--;fastWindows=0;holdUntil=now+1500}
  }else fastWindows=0;
 }
 function updateResolution(){
  const phase=stage.dataset.discs;
  const moving=rack.travelling(),restore=refine && !moving;
  refine=false;
  if(restore || reduced.matches || !phase || phase==='away' || phase==='loaded' || phase==='seated'){
   clearTimeout(restoreTimer);restoreTimer=0;resetSample();setScale(1);return;
  }
  // Keep the current pose and buffer through the arc. Never allocate at click.
  if(phase==='inserting'||phase==='ejecting'){
   clearTimeout(restoreTimer);restoreTimer=0;resetSample();return;
  }
  if(moving){
   clearTimeout(restoreTimer);restoreTimer=0;
   if(phase==='browsing'||lid===1)adapt(document.timeline.currentTime??performance.now());
   setScale(tiers[tier]);
  }else{
   resetSample();
   if(activeScale===1||restoreTimer)return;
  }
  if(!moving && activeScale!==1)restoreTimer=setTimeout(()=>{
   restoreTimer=0;
   if(!rack.travelling()){
    refine=true;repaintAfterLoad();
   }
  },205);
 }
 // Cap the 3D buffer alone. Camera framing, hit testing and HTML keep the
 // full CSS viewport. A sub-1 pixel ratio is intentional on large displays.
 const maxLongEdge=1920,maxShortEdge=1080;
 function resize(){
  clearTimeout(restoreTimer);restoreTimer=0;invalidate();resetSample();
  renderer.domElement.style.transform='';
  const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);
  ratio=Math.min(devicePixelRatio || 1,2,maxLongEdge/Math.max(w,h),maxShortEdge/Math.min(w,h));
  activeScale=1;
  intervals.length=0;previousTick=0;
  renderer.setDrawingBufferSize(w,h,ratio);paint();
 }
 try {
  zoom=browseZoom;framing=1;lid=1;
  updateCamera();updatePose();
  // Map objects already exist. The driver can compile while their images load.
  siteLoading.stage(3);
  const hardwarePrograms=renderer.compileAsync(scene,cam);
  // Match the final environment variant. The disc faces already have map
  // objects, so case labels and print downloads need not delay compilation.
  const discPrograms=reflection.ready.then(()=>{
   if(signal.aborted)return;
   rack.prepareTransmissionPrograms();
   return rack.submitPrograms();
  }).catch(error=>console.warn('Early disc compile skipped',error));
  gameReading.primeType();
  await yieldToPage();
  if(signal.aborted)return;
  try{gameReading.primeWave()}catch(error){console.warn('Wave preparation deferred',error)}
  // Drawing too early can stall the UI on a synchronous driver wait.
  await Promise.all([hardwarePrograms,discPrograms,texturesReady]);
  await yieldToPage();
  if(signal.aborted)return;
  siteLoading.stage(4);
  const failed=await studio.maps;
  if(signal.aborted)return;
  if(failed)throw failed.error;
  renderer.render(scene,cam);
  siteLoading.stage(5);
  await yieldToPage();
  if(signal.aborted)return;
  await rack.warm();
  if(signal.aborted)return;
  siteLoading.stage(6);
  // Actually draw the copy shader and exercise the resolve path before interaction.
  if(renderer.capabilities.isWebGL2){
   still=new T.FramebufferTexture(renderer.domElement.width,renderer.domElement.height);
   renderer.copyFramebufferToTexture(origin,still);
   copy.uniforms.still.value=still;
   renderer.render(plate,screenCamera);
   invalidate();
  }
 } catch (error) {
  if(signal.aborted)return;
  await Promise.all([reflection.ready,texturesReady]);
  if(signal.aborted)return;
  siteLoading.stage(4);
  const failed=await studio.maps;
  if(signal.aborted)return;
  if(failed)throw failed.error;
  console.warn('Continuing with on-demand shader compilation.',error);
 } finally {
  zoom=0;framing=0;lid=0;
 }
 await yieldToPage();
 if(signal.aborted)return;
 // Let the return animation finish logically behind an opaque text page.
 // Restore the latest pose before the next fade in, including after a resize.
 let suspended=false;
 resumeConsole=()=>{if(suspended){suspended=false;paint()}};
 paint=(cameraAnimating=false)=>{
  if(suspended)return;
  if(stage.inert && getComputedStyle(stage).opacity==='0'){suspended=true;return}
  updateCamera();updatePose();
  rack.setProgress(insertion);rack.layout(cameraAnimating);updateResolution();hardware();rack.render(lid);
 };
 warming=false;
 resize();stage.append(renderer.domElement);window.addEventListener('resize',resize,{signal});
 // Changing sections invalidates the entire previous camera/lid sequence.
 function animate(values,ms,token){
  // While mechanical motion runs it owns the gallery clock, including the lid handoff.
  if(loadFrame){cancelAnimationFrame(loadFrame);loadFrame=0}
  mechanicalFrame=true;
  const begin=performance.now(), initial={zoom,framing,lid,powerPress,openPress,powerLight,insertion};
  return new Promise(resolve=>{
   function frame(now){
    if(token!==revision){resolve(false);return}
    if(stage.dataset.discs==='away' && currentView==='games'){
     const dt=now-previousTick;
     if(previousTick && dt>0 && dt<100)intervals.push(dt);
     previousTick=now;
    }
    const t=T.MathUtils.clamp((now-begin)/(reduced.matches?1:ms),0,1),f=t*t*(3-2*t);
    const next=k=>values[k]===undefined?initial[k]:initial[k]+(values[k]-initial[k])*f;
    zoom=next('zoom');framing=next('framing');lid=next('lid');insertion=next('insertion');
    powerPress=next('powerPress');openPress=next('openPress');powerLight=next('powerLight');
    mechanicalFrame=t<1;paint(t<1);
    if(t<1)requestAnimationFrame(frame);else resolve(true);
   }
   requestAnimationFrame(frame);
  });
 }
 async function openLid(token,onUnlatch){
  if(!await animate({openPress:1},quickEntry&&onUnlatch?120:145,token))return false;
  if(onUnlatch)chooseScale();
  onUnlatch?.();
  return animate({lid:1,openPress:0,framing:1},540,token);
 }
 function startBrowsing(){
  operating=false;gamePanel.hidden=true;rack.browse();
 }
 async function loadDisc(gameId){
  const token=++revision;
  session.inserting=gameId;
  operating=true;insertion=0;
  if(!await animate({insertion:1},900,token))return;
  rack.phaseTo('seated');
  if(!await animate({lid:0},360,token))return;
  rack.phaseTo('loaded');
  session.inserting=null;
  operating=false;
 }
 setGameCamera=async entering=>{
  const token=++revision;
  session.inserting=null;
  clearTimeout(restoreTimer);restoreTimer=0;intervals.length=0;previousTick=0;refine=false;holdUntil=0;resetSample();
  operating=true;gamePanel.hidden=true;rack.clear();insertion=0;
  consolePress=null;
  if(!entering){
   if(await animate({lid:0,powerPress:0,openPress:0,powerLight:0,zoom:0,framing:0},630,token))operating=false;
   return;
  }
  rack.prepare();
  if(!await animate({zoom:browseZoom,framing:0,lid:0,powerPress:0,openPress:0,powerLight:0},quickEntry?565:680,token))return;
  if(!await animate({powerPress:1},quickEntry?125:150,token))return;
  if(!await animate({powerLight:1},quickEntry?55:65,token))return;
  if(!await animate({powerPress:0},quickEntry?120:155,token))return;
  if(await openLid(token,rack.enter))startBrowsing();
 };
 async function operate(){
  if(currentView==='home'){navigateTo('games');return}
  if(currentView!=='games' || operating || stage.dataset.discs!=='loaded')return;
  operating=true;
  const token=++revision;
  writeRoute('games',true);
  rack.phaseTo('seated');
  if(!await openLid(token))return;
  rack.phaseTo('ejecting');
  if(await animate({insertion:0},960,token)){
   startBrowsing();
   document.querySelector('#disc-title').focus({preventScroll:true});
  }
 }
 stage.addEventListener('keydown',e=>{
  if(e.key==='Enter' || (e.key===' ' && stage.dataset.discs!=='loaded')){e.preventDefault();operate()}
 },{signal});
 returnToGameDiscs=operate;
 if(!directProjects){
  gamePanel.hidden=true;projectButton.hidden=true;
  if(currentView==='games')setGameCamera(true);
 }
 hitConsole=e=>{
  if(stage.inert)return;const rect=stage.getBoundingClientRect(),ray=new T.Raycaster();
  ray.setFromCamera(new T.Vector2(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height),cam);
  const hits=ray.intersectObject(hw.root,true);
  if(hits.length)operate();
 };
}
// The two machined case mouldings are standard indexed GLB meshes.
async function loadCastings(){
 const response=await delivery.fetch('assets/ps1-castings.glb?v=11',{priority:'high'});
 if(!response.ok)throw new Error('Unable to load case geometry');
 const data=await response.arrayBuffer(),header=new DataView(data),jsonBytes=header.getUint32(12,true);
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(data,20,jsonBytes)));
 const binaryStart=28+jsonBytes,geometries=new Map();
 function attribute(id){
  const a=doc.accessors[id],v=doc.bufferViews[a.bufferView];
  const offset=binaryStart+(v.byteOffset||0)+(a.byteOffset||0);
  const width=a.type==='VEC3'?3:1,ArrayType=a.componentType===5126?Float32Array:Uint16Array;
  return new THREE.BufferAttribute(new ArrayType(data,offset,a.count*width),width);
 }
 for(const m of doc.meshes){
  const p=m.primitives[0],g=new THREE.BufferGeometry();
  g.setAttribute('position',attribute(p.attributes.POSITION));
  g.setAttribute('normal',attribute(p.attributes.NORMAL));g.setIndex(attribute(p.indices));geometries.set(m.name,g);
 }
 return geometries;
}
let sceneReady;
window.ensureConsole=()=>{
 if(sceneReady)return sceneReady;
 sceneReady=new Promise(resolve=>{
  const life=new AbortController(),session={signal:life.signal,inserting:null};
  let renderer,initialized=false;
  // This bounds only the optional 3D path. Do not send a slow page to the PDF reader.
  const deadline=setTimeout(()=>stop(new Error('3D initialization exceeded 30 seconds')),30000);
  function stop(error){
   if(life.signal.aborted)return;
   clearTimeout(deadline);
   life.abort();
   console.warn('3D display unavailable.',error);
   try{
    gameUnavailable=true;
    setGameCamera=resumeConsole=returnToGameDiscs=discSurfaceAt=null;
    paint=hitConsole=()=>{};
    if(consolePress && stage.hasPointerCapture(consolePress.id))stage.releasePointerCapture(consolePress.id);
    consolePress=null;
    stage.onpointerdown=stage.onpointermove=stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=null;
    delete stage.dataset.discs;
    document.querySelector('#disc-controls').hidden=true;
    stage.style.cursor='pointer';
    stage.setAttribute('role','button');
    stage.setAttribute('aria-label','View projects');
    stage.onclick=()=>showProjects();
    stage.onkeydown=e=>{
     if(e.key==='Enter' || e.key===' '){e.preventDefault();showProjects()}
    };
    gameReading.planCover(null);
    gameReading.discardPreview();
    // Keep an open article and its scroll position. If a disc was already
    // selected when the GPU failed, finish the transition through the HTML reader.
    if(gameFlow.hasAttribute('data-reading'))directProjects=true;
    showProjectAccess();
    if(session.inserting && currentView==='games' && !directProjects)showProjects(session.inserting);
    queueNavSurfaces();
   }finally{
    resolve();
    if(renderer){
     renderer.domElement.remove();
     if(initialized)renderer.dispose();
     else{
      // r160 compileAsync polls currentProgram every 10 ms. A lost context
      // cannot complete that query. Drain it before dropping the material cache.
      for(const program of renderer.info.programs)program.isReady=()=>true;
      setTimeout(()=>renderer.dispose(),50);
     }
    }
   }
  }
  Promise.resolve().then(async()=>{
   // One real context, reused for rendering. Avoid all geometry and maps on failure.
   renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});
   renderer.domElement.addEventListener('webglcontextlost',()=>stop(new Error('WebGL context lost')),{signal:life.signal});
   if(renderer.getContext().isContextLost())throw new Error('WebGL context unavailable');
   siteLoading.stage(1);
   const reflection=portfolioGames.length ? loadDiscReflection(THREE,renderer) : {ready:Promise.resolve()};
   const [geometry,studio]=await Promise.all([loadCastings(),loadStudio(THREE)]);
   if(life.signal.aborted)return;
   await setup(geometry,studio,renderer,reflection,session);
   if(life.signal.aborted)return;
   initialized=true;
   clearTimeout(deadline);
   resolve();
  }).catch(stop);
 });
 return sceneReady;
};
if(typeof siteLoading!=='undefined' && window.readerReady){
 const direct=portfolioGames.some(g=>location.hash==='#project/'+g.id);
 siteLoading.finish(direct?Promise.resolve():window.ensureConsole());
 window.consoleStarted=true;
}else offerReader();
// Click or tap the console, but never turn a scroll or drag into a selection.
// The rack owns its own drag and spin gestures during browsing.
let consolePress=null;
stage.onpointerdown=e=>{
 if(e.button!==0 || !e.isPrimary || stage.inert ||
    (currentView!=='home' && stage.dataset.discs!=='loaded'))return;
 consolePress={id:e.pointerId,x:e.clientX,y:e.clientY};
 stage.setPointerCapture(e.pointerId);
};
stage.onpointermove=e=>{
 if(consolePress?.id===e.pointerId && Math.hypot(e.clientX-consolePress.x,e.clientY-consolePress.y)>5)
  consolePress=null;
};
stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=e=>{
 if(consolePress?.id!==e.pointerId)return;
 const start=consolePress;consolePress=null;
 if(e.type==='pointerup' && Math.hypot(e.clientX-start.x,e.clientY-start.y)<=5)hitConsole(e);
};
