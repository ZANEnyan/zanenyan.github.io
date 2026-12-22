function createDiscGallery(T, scene, camera, renderer, games, redraw, insert, manager, reflection, quickEntry=false, signal) {
  const slotCount=Math.min(4,games.length);
  const leftSlots=Math.floor(slotCount/2), rightSlots=slotCount-leftSlots-1;
  const controls = document.querySelector('#disc-controls');
  const flow = document.querySelector('#game-flow'), detail = document.querySelector('#game-detail');
  const title = document.querySelector('#disc-title');
  const titleText = document.querySelector('#disc-name');
  const creditFields = document.querySelectorAll('#disc-credits [data-field]');
  const featuredLabel = document.createElement('em');
  featuredLabel.textContent='Featured Work';
  const previous = document.querySelector('#disc-prev'), next = document.querySelector('#disc-next');
  const stageLabel = stage.getAttribute('aria-label');
  const clamp = T.MathUtils.clamp, mix = T.MathUtils.lerp;
  const smooth = (a,b,x) => T.MathUtils.smoothstep(x,a,b);
  const rest = new T.Vector3(0,39.6,-2);
  // Rotate the print normal straight upwards. Yaw only turns the print within the tray.
  const flat = new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),.42)
      .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2));
  const rackAngle = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/6,-Math.PI/6,0));
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  // The disc pass uses the gallery lens while browsing. It shares the hardware's
  // exact projection and depth buffer by the time the disc reaches the open lid.
  const discScene=new T.Scene(), rig=new T.Group();
  const galleryLens=new T.PerspectiveCamera(40,1,.1,10000);
  const flightLens=new T.PerspectiveCamera();
  const referenceAspect=2559/1312;
  const entryDuration=quickEntry?1.38:1.55, entryStart=1.7;
  let lens=galleryLens;
  discScene.add(rig);
  let entryTime=0, lidReady=false;
  const ambient=new T.AmbientLight(0xffffff,.25);
  rig.add(ambient);
  function directional(color,power,x,y,z) {
    const light=new T.DirectionalLight(color,power);
    light.position.set(x,y,z);
    rig.add(light,light.target);
    return light;
  }
  const strip=new T.RectAreaLight(0xffffff,1.9,6,.4);
  strip.position.set(0,3.2,3);strip.lookAt(0,0,0);rig.add(strip);
  const galleryLights=[ambient,directional(0xfff9e8,.75,3.5,-8,6),directional(0xffffff,.3,-5,-2,4),
    directional(0x499ff5,.75,0,3,-6),strip].map(light=>({light,power:light.intensity}));
  const studioLights=scene.children.filter(light=>light.isRectAreaLight).map(original=>{
    const light=original.clone();discScene.add(light);
    return {light,power:original.intensity};
  });
  let items = [], snapshots = [], selected = -1, progress = 0;
  let phase = 'away', position = 0, goal = 0, speed = 0, focus = 0;
  let gesture = null, hover = -1, trackMouse = false, pointerDirty = false, spinning = -1;
  const previousMouse=new T.Vector2(), sweepSpeed=new T.Vector2();
  let mouseTime=-Infinity;
  let spinX = 0, spinY = 0, lastFrame = 0;
  // Game order and the four reusable meshes have independent wrap periods.
  const gameAt = step => games.length ? games[T.MathUtils.euclideanModulo(step,games.length)] : null;
  const centreSlot = () => slotCount ? T.MathUtils.euclideanModulo(Math.round(position),slotCount) : -1;
  // Selection belongs to a logical step, never just a recycled mesh.
  let snap=null, pending=null, earlyStep=0, movingSurface=false, intent=0;
  function cancelPick(){
    pending=null;
    title.style.removeProperty('opacity');
  }
  function resetMotion(){
    snap=null;earlyStep=0;movingSurface=false;intent++;cancelPick();
  }
  const rackSettled = () => position===goal && speed===0;
  previous.hidden=next.hidden=slotCount<2;

  function fitTitle() {
    if (controls.hidden || !titleText.offsetWidth) return;
    const fit=Math.min(1,(title.clientWidth-8)/titleText.offsetWidth);
    titleText.style.setProperty('--title-fit',fit);
  }
  const titleObserver=new ResizeObserver(fitTitle);
  titleObserver.observe(title);
  titleObserver.observe(titleText);
  signal?.addEventListener('abort',()=>{
    titleObserver.disconnect();
    // Invalidate deferred picks without closing a mounted project.
    phase='away';resetMotion();
    if(gesture && stage.hasPointerCapture(gesture.id))stage.releasePointerCapture(gesture.id);
    gesture=null;
  },{once:true});
  function phaseTo(value) {
    if(value!=='browsing')resetMotion();
    phase = value;
    if(value==='away'){gameReading.discardPreview();gameReading.planCover(null)}
    stage.dataset.discs = value;
    if(value==='browsing')gameReading.planCover(gameAt(Math.round(position))?.id);
    if(value==='inserting')gameReading.prepare(items[selected].game.id);
    queueNavSurfaces();
    controls.hidden = value === 'away' || value === 'entering';
    previous.hidden=next.hidden=value!=='browsing' || slotCount<2;
    if (value==='loaded') {
      gameReading.open(items[selected].game.id);
      title.setAttribute('aria-label','Scroll below '+items[selected].game.title);
    } else if (!detail.hidden) gameReading.close();
    // During the flight the grid and title stay unchanged. ResizeObserver
    // covers changes to the viewport, title text and font metrics.
    if (value==='browsing') fitTitle();
    stage.style.cursor = '';
    stage.setAttribute('aria-label', value==='away' ? stageLabel : value==='browsing'
      ? 'Game discs. Select a side disc to center it. Select the centered disc to load it. Swipe, scroll or use the arrow keys to browse.'
      : value==='loaded' ? 'PlayStation. Scroll down, or select the console to return to the discs.' : 'PlayStation');
  }
  function caption() {
    focus = Math.round(position);
    const game=gameAt(focus);
    if(currentView==='games')gameReading.readAhead(game?.id);
    if(phase==='browsing')gameReading.planCover(game?.id);
    title.disabled=!game;
    controls.toggleAttribute('data-featured',!!game?.featured);
    titleText.textContent=game ? game.title : 'No games available';
    title.setAttribute('aria-label',game ? 'Load '+game.title : titleText.textContent);
    for (const field of creditFields) {
      const value=game?.[field.dataset.field] ?? '';
      field.textContent=value;
      if (field.dataset.field==='year' && game?.featured) field.append(featuredLabel);
      field.parentElement.hidden=!field.textContent;
    }
    fitTitle();
  }
  function resetSweep(item) {
    item.sweepVelocity.set(0,0,0,0);
    item.sweepOffset.set(0,0,0,0);
    item.sweepTravel.set(0,0);
  }
  function kickDisc(item) {
    if (reduced.matches || sweepSpeed.length()<9) return;
    const {x,y}=sweepSpeed, v=item.sweepVelocity;
    v.x+=clamp(x*.012,-.5,.5);
    v.y-=clamp(y*.012,-.5,.5);
    v.z+=clamp(y*.009,-.4,.4);
    v.w+=clamp(x*.009,-.4,.4);
  }
  function sweepDepth(planes, travel, depthLimit) {
    let low=-depthLimit, high=depthLimit;
    for (const {room,toward,slope} of planes) {
      const available=room-travel*toward;
      if (slope>1e-6) high=Math.min(high,available/slope);
      else if (slope<-1e-6) low=Math.max(low,available/slope);
      else if (available<0) return null;
    }
    return low<=high ? clamp(0,low,high) : null;
  }
  function rimExtent(item,axis) {
    // Projection of the enclosing finite cylinder on a world-space unit axis.
    const cosine=Math.min(1,Math.abs(item.normal.dot(axis)));
    return item.disc.scale.x*(Math.sqrt(1-cosine*cosine)+.006*cosine+.001);
  }
  function prepare() {
    if (slotCount && !items.length) {
      const create = makeDiscFactory(T,renderer,redraw,manager,games,reflection,signal);
      items = Array.from({length:slotCount},(_,index) => {
        const item = create();
        // Keep a single lighting program through the entire arc. In r160 the
        // LTC lookup and integral would otherwise run even for black emitters.
        for(const material of item.surfaces)material.onBeforeCompile=shader=>{
          const lights=T.ShaderChunk.lights_fragment_begin.replace(
            'RE_Direct_RectArea( rectAreaLight,',
            'if (any(greaterThan(rectAreaLight.color, vec3(0.0)))) RE_Direct_RectArea( rectAreaLight,');
          shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',lights);
        };
        item.pick.userData.index = index;
        item.anchor = new T.Vector3();
        item.normal = new T.Vector3();
        item.approach = new T.Vector3();
        item.hoverTilt = new T.Vector2();
        // XY is rack travel; ZW is pitch and yaw in radians.
        item.sweepVelocity=new T.Vector4(0,0,0,0);
        item.sweepOffset=new T.Vector4(0,0,0,0);
        item.sweepTravel=new T.Vector2();
        item.nearness=0;
        item.disc.visible=false;
        discScene.add(item.disc);
        return item;
      });
    }
  }
  function resetRack() {
    resetMotion();
    prepare();
    for (const item of items) {
      item.disc.visible=true;item.nearness=0;item.hoverTilt.set(0,0);
      resetSweep(item);
      for (const mat of item.surfaces) {mat.opacity=1; mat.transparent=false}
    }
    lastFrame=0; speed=0; selected=-1; position=goal; snapshots=[];
    trackMouse=false;hover=-1;mouseTime=-Infinity;sweepSpeed.set(0,0);caption();
  }
  // Submit both opaque and fading variants before waiting for the hardware.
  // Compilation only. Never overlap draws that share the renderer or its depth.
  function submitPrograms(){
    if(!items.length)return;
    const mapping=renderer.toneMapping, flags=[];
    try{
      renderer.toneMapping=T.ACESFilmicToneMapping;
      for(const {disc} of items)disc.visible=true;
      const opaque=renderer.compileAsync(discScene,galleryLens);
      if(items.length>1){
        for(const item of items.slice(1))for(const mat of item.surfaces){
          flags.push([mat,mat.transparent]);mat.transparent=true;
        }
        return Promise.all([opaque,renderer.compileAsync(discScene,camera)]);
      }
      return opaque;
    }finally{
      for(const [mat,value] of flags)mat.transparent=value;
      for(const {disc} of items)disc.visible=false;
      renderer.toneMapping=mapping;
    }
  }
  // Match the linear offscreen pass Three.js r160 uses to render transmission.
  // Keep the real materials so their linked programs are reused in both draws.
  function prepareTransmissionPrograms() {
    const background = new T.Group(), glassBacks = new T.Group();
    background.add(glassBacks);
    const glass = [];
    for (const {disc} of items) {
      for (const mesh of disc.children) {
        const material = mesh.material;
        if (!material.visible) continue;
        if (material.transmission > 0 && material.side === T.DoubleSide) {
          glass.push({material, transparent: material.transparent});
          glassBacks.add(new T.Mesh(mesh.geometry, material));
        } else if (!material.transmission && !material.transparent) {
          background.add(new T.Mesh(mesh.geometry, material));
        }
      }
    }
    if (!glass.length) return;
    const previous = renderer.getRenderTarget();
    const target = new T.WebGLRenderTarget(1, 1, {depthBuffer: false});
    try {
      renderer.setRenderTarget(target);
      for (const {material} of glass) material.side = T.BackSide;
      renderer.compile(background, galleryLens, discScene);
      if (items.length > 1) {
        for (const {material} of glass) material.transparent = true;
        renderer.compile(glassBacks, galleryLens, discScene);
      }
    } catch (error) {
      console.warn('Preparing disc transmission during the warm-up draws instead.', error);
    } finally {
      for (const {material, transparent} of glass) {
        material.side = T.DoubleSide;
        material.transparent = transparent;
      }
      renderer.setRenderTarget(previous);
      target.dispose();
    }
  }
  // Exercise both real draw passes before the canvas is attached. Transparent
  // double-sided rims and the transmission pass have first-use GL work of their own.
  async function warm() {
    if (!items.length) return;
    const mapping=renderer.toneMapping, exposure=renderer.toneMappingExposure;
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=.86;
    try {
      for (const item of items) item.disc.visible=true;
      layoutRack(performance.now(),true);
      await renderer.compileAsync(discScene,galleryLens);
      if(signal?.aborted)return;
      drawDiscs();
      captureInsertion(centreSlot());
      progress=.025;
      layoutInsertion();
      await renderer.compileAsync(discScene,lens);
      if(signal?.aborted)return;
      drawDiscs();
      // First transparent side discs, then mixed lighting, then just the seated disc.
      for(const t of [.36,1]){
        progress=t;layoutInsertion();drawDiscs();
      }
    } finally {
      for (const item of items) {
        item.disc.visible=false;
        for (const mat of item.surfaces) {mat.transparent=false;mat.opacity=1}
      }
      selected=-1;snapshots=[];progress=0;lens=galleryLens;lastFrame=0;
      renderer.toneMapping=mapping;
      renderer.toneMappingExposure=exposure;
    }
  }
  function enter() {
    goal=0;
    resetRack();entryTime=0;lastFrame=document.timeline.currentTime??performance.now();lidReady=false;phaseTo('entering'); // openLid schedules the first frame
  }
  function browse() {
    if (phase==='entering') lidReady=true;
    else {resetRack();phaseTo('browsing')}
    redraw();
  }
  function clear() {
    phaseTo('away');
    for (const {disc} of items) disc.visible=false;
    gesture=null; trackMouse=false; hover=-1; spinning=-1; spinX=spinY=0;
    speed=0; selected=-1; snapshots=[]; progress=0;
  }
  function go(index,duration=500) {
    if (phase!=='browsing' || slotCount<2) return;
    cancelPick();intent++;
    goal=Math.round(index);
    hover=-1;pointerDirty=true;sweepSpeed.set(0,0);
    // Retarget from the current pose. Keep the incoming velocity on same-direction steps.
    const delta=goal-position;
    snap=duration && delta ? {start:performance.now(),duration,from:position,delta,
      tangent:clamp(speed*duration/1000/delta,0,2.5)} : null;
    redraw();
  }
  function stepBy(sign,duration){
    if(phase==='entering')earlyStep=sign;
    else go(goal+sign,duration);
  }
  function canStep(){
    return phase==='browsing'||(phase==='entering'&&lidReady&&entryDuration-entryTime<=.26);
  }
  const nearCentre=()=>focus===goal && Math.abs(position-goal)<.05 && Math.abs(speed)<.5;
  function pick(index) {
    if (phase!=='browsing' || index<0 || gesture || !items[index]) return;
    const step=items[index].step;
    if(step!==goal){
      if(rackSettled())go(step,550);
      return;
    }
    if(focus!==goal || index!==centreSlot())return;
    if(!rackSettled() && !nearCentre()){
      if(snap && snap.start+snap.duration-performance.now()<=150 && Math.abs(position-goal)<.16){
        pending={intent,game:items[index].game,index,until:performance.now()+160};
        title.style.opacity='.68';redraw();
      }
      return;
    }
    captureInsertion(index);
    position=goal;speed=0;
    hover=-1; spinning=-1; spinX=spinY=0;
    progress=0; phaseTo('inserting'); insert(items[selected].game.id);
  }
  function checkPick(){
    if(!pending)return;
    const p=pending;
    if(p.intent!==intent || performance.now()>p.until || gesture ||
       p.game!==items[p.index].game || document.hidden){cancelPick();return}
    if(nearCentre()){
      cancelPick();
      // Finish submitting this frame before changing the mechanical clock.
      queueMicrotask(()=>{if(p.intent===intent)pick(p.index)});
    }
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){earlyStep=0;cancelPick()}
  },{signal});
  function captureInsertion(index) {
    selected=index;
    const side=new T.Vector3(1,0,0).applyQuaternion(camera.quaternion);
    snapshots=items.map(({disc})=>({p:disc.position.clone(), q:disc.quaternion.clone(), r:disc.scale.x,
      direction:Math.sign(side.dot(disc.position.clone().sub(items[index].disc.position)))}));
    for (let i=0;i<items.length;i++) {
      if (i!==selected) for (const mat of items[i].surfaces) mat.transparent=true;
    }
  }
  function layoutRack(now,cameraAnimating) {
    // Advance on the browser timeline shared with the hinge. Cap exceptional
    // tab-resume gaps while keeping ordinary frames on the entry timeline.
    const deltaTime=lastFrame ? Math.max(0,(now-lastFrame)/1000) : 0;
    const dt=phase==='entering' && deltaTime<.15 ? deltaTime : Math.min(deltaTime,.08);
    lastFrame=now;
    const browsingDrag = gesture?.mode==='browse';
    if (!browsingDrag) {
      if (reduced.matches) {position=goal; speed=0;snap=null}
      else if(snap){
        const {from,start,duration,delta,tangent}=snap;
        const t=clamp((now-start)/duration,0,1),u=1-t;
        // Bounded cubic motion with a short, smooth tail and an exact endpoint.
        position=from+delta*(1-u*u*(1+(2-tangent)*t));
        speed=delta*1000/duration*u*(tangent+3*(2-tangent)*t);
        if(t===1){position=goal;speed=0;snap=null}
      }
      else {
        // The gallery's damped snap and flow lean follow its actual travel speed.
        const offset=position-goal, decay=Math.exp(-9.5*dt), carry=speed+9.5*offset;
        position=goal+(offset+carry*dt)*decay;
        speed=(speed-9.5*carry*dt)*decay;
        if (Math.abs(position-goal)<.001 && Math.abs(speed)<.012) {position=goal;speed=0}
      }
    }
    if (gesture?.mode!=='spin') {
      const damp=reduced.matches ? 0 : Math.exp(-5.5*dt);
      spinX*=damp; spinY*=damp;
      if (Math.abs(spinX)+Math.abs(spinY)<.002) {spinX=spinY=0;spinning=-1}
    }
    if (Math.round(position)!==focus) caption();
    const depth=camera.position.distanceTo(rest)-240;
    const height=2*depth*Math.tan(T.MathUtils.degToRad(camera.fov)/2);
    // A uniform unit conversion places the original 4.4-unit camera, 1.08-scale
    // rack and its lights in the console's millimetre scene.
    const unit=height/(2*Math.tan(T.MathUtils.degToRad(20))*4.4);
    const framing=stage.clientWidth<=991 ? Math.min(1,camera.aspect/referenceAspect) : 1;
    const principalY=camera.projectionMatrix.elements[9]*.5;
    const centre=new T.Vector3(0,height*principalY,-depth).applyQuaternion(camera.quaternion).add(camera.position);
    rig.position.copy(centre);rig.quaternion.copy(camera.quaternion);rig.scale.setScalar(unit);
    galleryLens.position.set(0,0,4.4*unit).applyQuaternion(camera.quaternion).add(centre);
    galleryLens.quaternion.copy(camera.quaternion);galleryLens.aspect=camera.aspect;
    // Fit the same four-disc frame on narrow displays without changing the perspective.
    galleryLens.zoom=framing;
    galleryLens.near=unit*.1;galleryLens.far=unit*100;
    galleryLens.updateProjectionMatrix();galleryLens.updateMatrixWorld();lens=galleryLens;
    const entering=phase==='entering';
    if (entering) entryTime=reduced.matches ? entryDuration : Math.min(entryDuration,entryTime+dt);
    // Feed the unwrapped row through the browsing arc. The leading disc starts
    // two slots to the left of focus, and all four pass through the same entrance.
    const t=entering ? entryTime/entryDuration : 1, remaining=1-t;
    const span=leftSlots+entryStart;
    const travel=span*remaining**3*(1+3*t);
    const flow=entering ? 12*span*t*remaining**2/entryDuration : speed;
    const lean=clamp(Math.sign(flow)*Math.sqrt(Math.abs(flow))*.055,-.3,.3);
    const rackRotation=camera.quaternion.clone().multiply(rackAngle);
    const tangent=new T.Vector3(), between=new T.Vector3(), sweep=new T.Vector3();
    // Integrate A24's velocity damping (4.5/s) and return (3.4/s) at any frame rate.
    const damping=Math.exp(-4.5*dt), restoring=Math.exp(-3.4*dt);
    const velocityToOffset=(restoring-damping)/(4.5-3.4);
    let hoverInMotion=false;
    const firstStep=focus-leftSlots;
    for (let i=0;i<items.length;i++) {
      const item=items[i], disc=item.disc;
      // Keep the same mesh on the same game until its old slot leaves the frame.
      const step=firstStep+T.MathUtils.euclideanModulo(i-firstStep,slotCount);
      item.step=step;
      const game=gameAt(step);
      if (item.game!==game) {
        item.setPrint(game.id,game.featured);
        item.game=game;disc.name=game.title;disc.userData.gameId=game.id;
        item.nearness=0;item.hoverTilt.set(0,0);
        resetSweep(item);
        if (hover===i) hover=-1;
        if (spinning===i) {spinning=-1;spinX=spinY=0}
      }
      const delta=Math.min(entryStart,step-position+travel), angle=delta*.35;
      const lift=1-smooth(0,1,Math.abs(delta));
      const reference=new T.Vector3(Math.sin(angle)*2.3*2.4,
        .06*lift-Math.min(.09,Math.abs(flow)*.014)*(1-.3*lift),
        (1-Math.cos(angle))*2.4).applyQuaternion(rackAngle);
      const radius=unit*1.08*Math.max(.8,1-Math.abs(delta)*.12);
      const local=reference.multiplyScalar(unit*1.08);
      const depthAtDisc=4.4*unit-local.z;
      const viewWidth=2*depthAtDisc*Math.tan(T.MathUtils.degToRad(20))*galleryLens.aspect/galleryLens.zoom;
      // Only accelerate the fourth mesh offscreen outside its resting slot.
      const beyond=Math.max(0,delta>0 ? delta-rightSlots : -delta-leftSlots);
      local.x+=Math.sign(delta)*4*beyond*beyond*(radius*1.4+viewWidth*.45);
      item.anchor.copy(local).applyQuaternion(camera.quaternion).add(centre);
      disc.position.copy(item.anchor);
      const desired=!entering && rackSettled() && !gesture && hover===i ? 1 : 0;
      const response=reduced.matches ? 1 : 1-Math.exp(-10*dt);
      item.nearness=mix(item.nearness,desired,response);
      if (Math.abs(item.nearness-desired)<.002) item.nearness=desired;
      else hoverInMotion=true;
      // A24 ties pitch and yaw to the pointer and damps the response. A small
      // transient lets even a head-on hover settle with a visible rim highlight.
      const pulse=reduced.matches ? 0 : .12*item.nearness*(1-item.nearness);
      const tiltX=(reduced.matches ? 0 : .21*ndc.y*desired)+pulse;
      const tiltY=reduced.matches ? 0 : .21*ndc.x*desired;
      item.hoverTilt.x=mix(item.hoverTilt.x,tiltX,response);
      item.hoverTilt.y=mix(item.hoverTilt.y,tiltY,response);
      if (item.hoverTilt.distanceToSquared({x:tiltX,y:tiltY})<1e-8) item.hoverTilt.set(tiltX,tiltY);
      else hoverInMotion=true;
      const tilt=new T.Euler(item.hoverTilt.x,-angle+lean+item.hoverTilt.y,-lean*.32);
      const velocity=item.sweepVelocity, offset=item.sweepOffset, drift=item.sweepTravel;
      if (!reduced.matches && velocity.lengthSq()+offset.lengthSq()+drift.lengthSq()>2e-6) {
        offset.multiplyScalar(restoring).addScaledVector(velocity,velocityToOffset);
        velocity.multiplyScalar(damping);
        const follow=1-Math.exp(-Math.max(6.5,11-1.15*Math.abs(delta))*dt);
        drift.x=mix(drift.x,offset.x,follow);drift.y=mix(drift.y,offset.y,follow);
        tilt.x+=offset.z;tilt.y+=offset.w;
        hoverInMotion=true;
      } else resetSweep(item);
      if (spinning===i) {tilt.x+=spinX; tilt.y+=spinY}
      disc.quaternion.copy(rackRotation).multiply(new T.Quaternion().setFromEuler(tilt));
      item.normal.set(0,0,1).applyQuaternion(disc.quaternion);
      disc.scale.setScalar(radius);
      item.approach.set(0,0,0);
      if (item.nearness) {
        // Move out of the rack, removing the part of the sightline that runs along it.
        tangent.set(5.52*Math.cos(angle),0,2.4*Math.sin(angle)).applyQuaternion(rackRotation).normalize();
        item.approach.copy(galleryLens.position).sub(item.anchor);
        item.approach.addScaledVector(tangent,-tangent.dot(item.approach)).multiplyScalar(.074);
      }
    }
    for (const item of items) {
      if (!item.nearness) continue;
      let limit=1;
      for (const other of items) {
        if (item===other) continue;
        between.subVectors(other.anchor,item.anchor);
        const distance=between.length();
        if (!distance) {limit=0;break}
        const towards=item.approach.dot(between)/distance;
        if (towards<=0) continue;
        // Reserve half the gap on each side. The bounding spheres include the
        // bevel and stay valid at any tilt, even as the last hover is receding.
        const radii=item.disc.scale.x+other.disc.scale.x;
        const gap=Math.max(0,distance-radii*1.001);
        limit=Math.min(limit,.49*gap/towards);
      }
      item.approach.multiplyScalar(limit*item.nearness);
      item.disc.position.add(item.approach);
    }
    for (const item of items) {
      const drift=item.sweepTravel, strength=drift.length();
      if (!strength) continue;
      sweep.set(drift.x,drift.y,0).applyQuaternion(rackRotation).multiplyScalar(unit*1.08);
      // A small depth adjustment along the sightline preserves the swipe's
      // projected direction. Two moving discs share the free space between rims.
      const sightline=tangent.copy(galleryLens.position).sub(item.disc.position).sub(sweep).normalize();
      const planes=[], depthLimit=item.disc.scale.x*.14;
      for (const other of items) {
        if (item===other) continue;
        between.subVectors(other.anchor,item.anchor).add(other.approach).sub(item.approach);
        const distance=between.length();
        if (!distance) {planes.push({room:0,toward:1,slope:0});break}
        between.divideScalar(distance);
        const gap=distance-rimExtent(item,between)-rimExtent(other,between);
        const share=strength/(strength+other.sweepTravel.length());
        const room=.98*Math.max(0,gap)*share;
        planes.push({room,toward:sweep.dot(between),slope:sightline.dot(between)});
      }
      let travel=1, correction=sweepDepth(planes,travel,depthLimit);
      if (correction===null) {
        // Shorten continuously at a tight edge instead of snapping back to rest.
        let high=1;travel=0;correction=0;
        for (let j=0;j<9;j++) {
          const mid=(travel+high)/2, depth=sweepDepth(planes,mid,depthLimit);
          if (depth===null) high=mid;
          else {travel=mid;correction=depth}
        }
      }
      item.disc.position.addScaledVector(sweep,travel).addScaledVector(sightline,correction);
    }
    if (entering && entryTime>=entryDuration && lidReady) {
      phaseTo('browsing');
      if(earlyStep){go(goal+earlyStep);earlyStep=0}
    }
    if (!rackSettled()) {hover=-1;pointerDirty=true}
    if (phase==='browsing' && trackMouse && pointerDirty && !gesture && rackSettled()) {
      discScene.updateMatrixWorld(true);
      pointerDirty=false;
      const pointed=hitAtPointer();
      if (pointed!==hover) {
        hover=pointed;hoverInMotion=true;
        if (hover>=0) kickDisc(items[hover]);
      }
      sweepSpeed.set(0,0);
      stage.style.cursor=hover>=0 ? 'pointer' : 'grab';
    }
    movingSurface=hoverInMotion || spinning>=0;
    checkPick();
    if (!cameraAnimating && ((entering && entryTime<entryDuration) || hoverInMotion ||
        (!browsingDrag && (position!==goal || speed)) || (spinning>=0 && !gesture))) redraw();
  }
  function layoutInsertion() {
    const t=progress;
    const changeLens=smooth(.12,.65,t);
    lens=camera;
    if (changeLens<1) {
      // Dolly and focal length move together so the disc stays in frame at the handoff.
      const rackDistance=galleryLens.position.distanceTo(rig.position);
      const consoleDistance=-rig.position.clone().applyMatrix4(camera.matrixWorldInverse).z;
      const distance=mix(rackDistance,consoleDistance,changeLens);
      const halfFilm=mix(rackDistance*Math.tan(T.MathUtils.degToRad(20))/galleryLens.zoom,
        consoleDistance*Math.tan(T.MathUtils.degToRad(camera.fov/2)),changeLens);
      flightLens.position.lerpVectors(galleryLens.position,camera.position,changeLens);
      flightLens.quaternion.slerpQuaternions(galleryLens.quaternion,camera.quaternion,changeLens);
      flightLens.fov=T.MathUtils.radToDeg(2*Math.atan(halfFilm/distance));
      flightLens.aspect=camera.aspect;flightLens.near=mix(galleryLens.near,camera.near,changeLens);
      flightLens.far=mix(galleryLens.far,camera.far,changeLens);flightLens.updateProjectionMatrix();
      flightLens.projectionMatrix.elements[9]=camera.projectionMatrix.elements[9]*changeLens;
      flightLens.projectionMatrixInverse.copy(flightLens.projectionMatrix).invert();
      flightLens.updateMatrixWorld();lens=flightLens;
    }
    const side=new T.Vector3(1,0,0).applyQuaternion(camera.quaternion);
    const up=new T.Vector3(0,1,0).applyQuaternion(camera.quaternion);
    const travel=new T.Vector3(), turn=new T.Quaternion();
    for (let i=0;i<items.length;i++) {
      const {disc,surfaces}=items[i], from=snapshots[i];
      if (i!==selected) {
        const f=smooth(0,.49,t), direction=from.direction;
        disc.visible=f<1;
        if (!disc.visible) continue;
        disc.position.copy(from.p).addScaledVector(side,direction*f*from.r*2.8)
          .addScaledVector(up,f*from.r*.26);
        turn.setFromAxisAngle(up,direction*f*.62);
        disc.quaternion.copy(turn).multiply(from.q);
        disc.scale.setScalar(from.r*(1-.42*f));
        for (const mat of surfaces) mat.opacity=1-f;
        continue;
      }
      // One uninterrupted arc, approaching from the front and dropping onto the spindle.
      const approach=from.p.clone().lerp(new T.Vector3(0,90,102),.8);
      const aboveSpindle=new T.Vector3(rest.x,72,rest.z+8);
      const remaining=1-t;
      travel.copy(from.p).multiplyScalar(remaining**3)
        .addScaledVector(approach,3*remaining**2*t)
        .addScaledVector(aboveSpindle,3*remaining*t*t).addScaledVector(rest,t**3);
      disc.position.copy(travel);
      disc.quaternion.slerpQuaternions(from.q,flat,smooth(0,.68,t));
      disc.scale.setScalar(mix(from.r,60,smooth(0,.66,t)));
    }
  }
  function layout(cameraAnimating) {
    if (phase==='browsing' || phase==='entering') layoutRack(document.timeline.currentTime??performance.now(),cameraAnimating);
    else if (phase==='inserting' || phase==='ejecting') layoutInsertion();
  }
  // r160 derives its internal transmission target from this getter. Limit only
  // the refracted background, never the visible canvas, textures or viewport.
  const fullBuffer=renderer.getDrawingBufferSize;
  function hubBuffer(v){
    fullBuffer.call(renderer,v);
    return v.set(Math.max(1,Math.floor(v.x*.5)),Math.max(1,Math.floor(v.y*.5)));
  }
  function drawDiscs() {
    const blend=smooth(.30,.90,progress);
    for (const {light,power} of galleryLights) light.intensity=power*(1-blend);
    for (const {light,power} of studioLights) light.intensity=power*blend;
    const mapping=renderer.toneMapping, exposure=renderer.toneMappingExposure;
    renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=mix(.86,1.05,blend);
    const clear=renderer.autoClear, oldScale=renderer.transmissionResolutionScale;
    renderer.autoClear=false;
    try {
      if (lens!==camera) renderer.clearDepth();
      if('transmissionResolutionScale' in renderer)renderer.transmissionResolutionScale=.5;
      else if(T.REVISION==='160')renderer.getDrawingBufferSize=hubBuffer;
      renderer.render(discScene,lens);
    } finally {
      if(oldScale!==undefined)renderer.transmissionResolutionScale=oldScale;
      else if(T.REVISION==='160')renderer.getDrawingBufferSize=fullBuffer;
      renderer.autoClear=clear;
      renderer.toneMapping=mapping;renderer.toneMappingExposure=exposure;
    }
  }
  function render(lid) {
    // Conservatively below the last visible gap, in either direction of travel.
    if (phase==='away' || phase==='loaded' || (phase==='seated' && lid<.03)) return;
    drawDiscs();
    queueNavSurfaces();
  }
  // Check the actual projected discs underneath the lettering, including their
  // centre holes. Picking geometry keeps GPU pixel readbacks out of the animation.
  const navRay=new T.Raycaster(),navPoint=new T.Vector2();
  discSurfaceAt=(x,y,width)=>{
    if(!['entering','browsing','inserting','ejecting'].includes(phase))return 'light';
    const box=stage.getBoundingClientRect();
    const picks=items.filter(item=>item.disc.visible && item.surfaces[0].opacity>.5).map(item=>item.pick);
    const tones=[-.4,0,.4].map(offset=>{
      navPoint.set(2*(x+offset*width-box.left)/box.width-1,1-2*(y-box.top)/box.height);
      navRay.setFromCamera(navPoint,lens);
      for(const hit of navRay.intersectObjects(picks,false)){
        const radius=2*Math.hypot(hit.uv.x-.5,hit.uv.y-.5);
        if(radius>.24 && radius<.98)return items[hit.object.userData.index].game?.discNavSurface || 'dark';
      }
      return 'light';
    });
    if(tones.every(t=>t===tones[1]))return tones[1];
    return tones[1].endsWith('dark')?'busy-dark':'busy-light';
  };
  function hitAtPointer() {
    ray.setFromCamera(ndc,galleryLens);
    return ray.intersectObjects(items.map(item=>item.pick),false)[0]?.object.userData.index ?? -1;
  }
  function pointer(e) {
    if (e.type==='pointermove' || e.type==='pointerdown') {
      const rect=stage.getBoundingClientRect();
      ndc.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height);
      trackMouse=e.pointerType==='mouse';
      pointerDirty=true;
      const elapsed=e.timeStamp-mouseTime;
      sweepSpeed.set(0,0);
      if (trackMouse && e.type==='pointermove' && phase==='browsing' && !gesture && rackSettled()) {
        if (elapsed>=0 && elapsed<120)
          sweepSpeed.set(e.clientX-previousMouse.x,e.clientY-previousMouse.y).multiplyScalar(16.7/Math.max(8,elapsed));
        previousMouse.set(e.clientX,e.clientY);mouseTime=e.timeStamp;
      } else mouseTime=-Infinity;
    }
    if (phase!=='browsing') return;
    e.stopImmediatePropagation();
    if (e.type==='pointerdown') {
      if (e.button!==0 || gesture) return;
      cancelPick();
      const slot=hitAtPointer();
      gesture={id:e.pointerId, x:e.clientX, y:e.clientY, lastX:e.clientX, at:performance.now(),
        start:position, pick:slot, game:items[slot]?.game, intent, step:items[slot]?.step, mode:'pending'};
      stage.setPointerCapture(e.pointerId);
    } else if (e.type==='pointermove') {
      if (!gesture) {
        // The previous frame already updated all pick matrices. Keep tracking
        // the pointer, but don't redraw an idle rack over empty space.
        if (hover<0 && !movingSurface && !pending && rackSettled() && hitAtPointer()<0) {
          pointerDirty=false;stage.style.cursor='grab';return;
        }
        redraw(); return;
      }
      if (e.pointerId!==gesture.id) return;
      const dx=e.clientX-gesture.x, dy=e.clientY-gesture.y;
      if (gesture.mode==='pending') {
        if (Math.hypot(dx,dy)<5) return;
        const turnDisc=gesture.pick>=0 && (e.pointerType==='mouse' || Math.abs(dy)>Math.abs(dx));
        gesture.mode=turnDisc ? 'spin' : 'browse';
        if(!turnDisc)snap=null;
      }
      if (gesture.mode==='spin') {
        spinning=gesture.pick; spinX=clamp(dy*.0045*.95,-Math.PI,Math.PI); spinY=dx*.0045*.95;
      } else if (slotCount>1) {
        const span=stage.clientWidth/(camera.aspect<.9?2:5.7), now=performance.now();
        position=gesture.start-dx/span;
        const velocity=clamp((gesture.lastX-e.clientX)*1000/(span*Math.max(8,now-gesture.at)),-8,8);
        speed=mix(speed,velocity,.32); goal=Math.round(position);
        gesture.at=now; gesture.lastX=e.clientX;
      }
      hover=-1; stage.style.cursor='grabbing'; redraw();
    } else if (gesture && e.pointerId===gesture.id) {
      const last=gesture; gesture=null;
      if (last.mode==='pending' && e.type==='pointerup') {
        if (last.intent===intent && last.game===items[last.pick]?.game &&
            last.step===items[last.pick]?.step) pick(last.pick);
      }
      else {
        const flick=last.mode==='browse' && e.type==='pointerup' && performance.now()-last.at<150;
        let stop=Math.round(position);
        if (flick && Math.abs(speed)>.7) stop=speed>0 ? Math.ceil(position) : Math.floor(position);
        if(last.mode==='browse')go(stop,0);
      }
      stage.style.cursor=''; redraw();
    }
  }
  for (const event of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])
    stage.addEventListener(event,pointer,{capture:true,signal});
  stage.addEventListener('pointerleave',()=>{
    trackMouse=false;mouseTime=-Infinity;sweepSpeed.set(0,0);
    if(hover>=0){hover=-1;redraw()}
  },{signal});
  // A24's wheel gesture filter separates individual mouse detents from a trackpad's decay.
  let lastWheel=-Infinity,stepAt=-Infinity,envelope=0,peak=0,pulses=0;
  let armed=true,risingOnly=false,accumulated=0,wheelSign=0;
  flow.addEventListener('wheel',event=>{
    if(!canStep() || event.ctrlKey || gesture)return;
    cancelPick();
    event.preventDefault();
    const dx=event.deltaX*(event.deltaMode===1?16:event.deltaMode===2?innerWidth:1);
    const dy=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?innerHeight:1);
    const delta=Math.abs(dx)>Math.abs(dy)*1.25?dx:dy;
    const amount=Math.abs(delta),now=performance.now(),gap=now-lastWheel;
    lastWheel=now;
    if(gap>=150 || (wheelSign && Math.sign(delta)!==wheelSign && amount>=24)){armed=true;risingOnly=false;envelope=peak=accumulated=pulses=wheelSign=0}
    const decayed=envelope*Math.exp(-gap/550);
    envelope=decayed;
    if(amount<.3)return;
    envelope=Math.max(amount,decayed);
    if(!armed){
      pulses++;peak=Math.max(peak,amount);
      const elapsed=now-stepAt;
      const tick=gap>=34 && pulses<=2 && elapsed>=90 && amount>=peak;
      const sustained=elapsed>=480 && envelope>=peak*.8;
      const flick=amount>decayed*1.2 && elapsed>=190;
      if(!(gap>=130 || tick || sustained || flick))return;
      armed=true;risingOnly=!(gap>=130 || tick || sustained);accumulated=0;
    }
    const sign=Math.sign(delta);
    if(sign!==wheelSign){accumulated=0;wheelSign=sign}
    accumulated+=Math.min(24,risingOnly?Math.max(0,amount-decayed):amount);
    if(accumulated>=6){
      armed=false;stepAt=now;peak=amount;pulses=accumulated=0;
      stepBy(sign,500);
    }
  },{passive:false,signal});
  document.addEventListener('keydown',event=>{
    if (!canStep() || gesture || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key==='ArrowLeft' || event.key==='ArrowRight') {
      event.preventDefault();event.stopImmediatePropagation();stepBy(event.key==='ArrowRight'?1:-1,460);
    } else if (event.target===stage && (event.key==='Enter' || event.key===' ')) {
      event.preventDefault();event.stopImmediatePropagation();pick(centreSlot());
    }
  },{capture:true,signal});
  bindControl(previous,()=>go(goal-1),signal);
  bindControl(next,()=>go(goal+1),signal);
  bindControl(title,()=>{
    if (detail.hidden) pick(centreSlot());
    else flow.scrollTo({top:flow.clientHeight,behavior:reduced.matches?'instant':'smooth'});
  },signal);
  return {prepare,submitPrograms,prepareTransmissionPrograms,warm,enter,browse,clear,layout,render,phaseTo,
    travelling:()=>phase==='entering' || phase==='inserting' || phase==='ejecting' ||
      (phase==='browsing' && (!rackSettled() || movingSurface || gesture?.mode==='browse' ||
        gesture?.mode==='spin')),
    overlay:()=>lens!==camera && (phase==='entering' || phase==='browsing' || phase==='inserting'),setProgress(t){progress=t}};
}
