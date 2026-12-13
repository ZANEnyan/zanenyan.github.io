// Disc construction and surface settings adapted from Ravi Klaassens' A24 gallery.
// The six local maps are baked from its reflection, print and track generators.
// The environment controls Three's program variant. Start the small source map
// alongside the case, without waiting for the printed labels or surface maps.
function loadDiscReflection(T,renderer) {
  let texture;
  const ready=new Promise(resolve=>{
    texture=new T.TextureLoader().load('assets/discs/reflection.webp',resolve,undefined,error=>{
      console.warn('Disc reflection unavailable.',error);
      resolve(null);
    });
  });
  texture.mapping=T.EquirectangularReflectionMapping;
  texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return {texture,ready};
}

function makeDiscFactory(T, renderer, redraw, manager, games, reflection) {
  const loader = new T.TextureLoader(manager).setPath('assets/discs/');
  function texture(file, color = false) {
    const map = loader.load(file + '.webp', redraw);
    if (color) map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return map;
  }
  const surface = options => new T.MeshPhysicalMaterial({envMap: reflection, ...options});
  // All games share one relief on the shelf. Rotate its UV frame once, never
  // per frame or per slot. This keeps the eight orientations on one GPU texture.
  const relief=texture('print-normal');
  relief.center.set(.5,.5);
  relief.rotation=Math.floor(Math.random()*8)*Math.PI/4;
  // Keep USE_MAP active even when a new project has no print or a file failed.
  const blank=new T.DataTexture(new Uint8Array([25,25,28,255]),1,1);
  blank.colorSpace=T.SRGBColorSpace;
  blank.needsUpdate=true;
  const prints=new Map();
  const pendingPrints=new Set(), subscribers=new Set();
  function loadPrint(game,required){
    if(!game?.discPrint || pendingPrints.has(game.id))return;
    pendingPrints.add(game.id);
    const url='assets/discs/'+game.discPrint;
    const img=new Image();
    if(required)manager.itemStart(url);
    let timer;
    img.src=url;
    Promise.race([img.decode(),new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(new Error('Disc print timeout')),10000);
    })]).then(()=>{
      const map=new T.Texture(img);
      map.name=game.id;
      map.colorSpace=T.SRGBColorSpace;
      map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
      map.needsUpdate=true;
      prints.set(game.id,map);
      renderer.initTexture(map);
      if(!required){for(const refresh of subscribers)refresh(game.id,map);redraw()}
    }).catch(error=>{
      console.warn('Using blank disc for '+game.id,error);
      prints.delete(game.id);
    }).finally(()=>{clearTimeout(timer);if(required)manager.itemEnd(url)});
  }
  // Exactly the logical steps used by the first four physical slots.
  const visible=Math.min(games.length,4);
  for(let i=0;i<visible;i++)loadPrint(games[(i-Math.floor(visible/2)+games.length)%games.length],true);
  if(games.length>visible)window.addEventListener('site-ready',async()=>{
    for(const game of games){
      if(pendingPrints.has(game.id))continue;
      await new Promise(resolve=>setTimeout(resolve,240));
      loadPrint(game,false);
    }
  },{once:true});
  const face = surface({
    map: blank, metalness: .48, roughness: .42, clearcoat: .8, clearcoatRoughness: 0,
    roughnessMap: texture('print-roughness'), normalMap: relief,
    normalScale: new T.Vector2(.3, .3), envMapIntensity: .85
  });
  const back = surface({
    color: 0x1a1e2a, metalness: 1, roughness: .23, clearcoat: .34, clearcoatRoughness: .06,
    iridescence: 1, iridescenceIOR: 1.86, iridescenceThicknessRange: [140, 900],
    normalMap: texture('track-normal'), normalScale: new T.Vector2(.5, .5),
    roughnessMap: texture('track-roughness'), envMapIntensity: 1.5
  });
  const edge = surface({metalness: .55, roughness: .04, clearcoat: .7, clearcoatRoughness: .05,
    envMapIntensity: 1.8, side: T.DoubleSide});
  const hub = surface({roughness: .38, transmission: .68, thickness: .6, ior: 2,
    clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.3, side: T.DoubleSide});
  const matrix = surface({color: 0xdfe2e9, map: texture('matrix', true), roughness: .28,
    metalness: .82, clearcoat: .7, clearcoatRoughness: .12, envMapIntensity: 1.45, side: T.DoubleSide});
  const frost = surface({color: 0xeef1f5, roughness: .547, transmission: .23,
    thickness: .3, ior: 1.5, clearcoat: .4, clearcoatRoughness: .3, envMapIntensity: .9, side: T.DoubleSide});
  const profile = (points, segments) => new T.LatheGeometry(points.map(([r,y]) => new T.Vector2(r,y)), segments);
  const thickness = .01, hole = .125, hubEdge = .24;
  const frostEdge = hole + (hubEdge-hole)*.34, matrixEdge = frostEdge + (hubEdge-hole)*.4;
  const half = thickness/2, bevel = .0015 + .55*thickness;
  const rim = profile([[.974, half],[1-bevel, half],[1, half-bevel],[1, bevel-half],[1-bevel, -half],[.974,-half]], 256);
  function hubBand(inner, outer, depth, ripple, segments) {
    const half = depth/2, points = [[inner, -half], [inner, half]];
    const peak = t => half*(1-ripple+ripple*(.6+.4*Math.cos(t*Math.PI*3)));
    for (let j=0;j<=5;j++) points.push([inner+(outer-inner)*j/5, peak(j/5)]);
    points.push([outer, half*.92], [outer, -half*.92]);
    for (let j=5;j>=0;j--) points.push([inner+(outer-inner)*j/5, -peak(j/5)]);
    return profile(points, segments);
  }
  const ring = new T.RingGeometry(hubEdge,.974,220);
  const pos = ring.attributes.position, uv = ring.attributes.uv;
  for (let j=0;j<pos.count;j++) uv.setXY(j,pos.getX(j)*.5+.5,pos.getY(j)*.5+.5);
  const bands = [[rim, edge], [hubBand(matrixEdge,hubEdge,thickness*1.02,.22,160),hub],
    [hubBand(frostEdge,matrixEdge,thickness*.898,.12,128),matrix],
    [hubBand(hole,frostEdge,thickness*.979,.4,128),frost]];
  const pickGeometry = new T.CircleGeometry(1,64);
  const pickMaterial = new T.MeshBasicMaterial({visible:false, side:T.DoubleSide});
  // One shared, bevelled foil die. Its 16 facets pick up the rack's moving lights.
  function foilGeometry() {
    const highlights=[0xf3f3f1,0x8f929c,0xfdfaf6,0xc4c3bc,0xfffdfa,0x878582,0xc4c3c0,0x78777a,
      0xf7f5f0,0xbabcbf,0xfefefe,0x8a8e92,0xe8ebf1,0xbfbfbf,0xfefdfa,0x72777b];
    const vertices=[], colors=[];
    function vertex(i,scale,height) {
      const radius=scale*(i%2 ? .39 : i%4 ? .87 : 1);
      return [radius*Math.cos(i*Math.PI/8),radius*Math.sin(i*Math.PI/8),height];
    }
    function triangle(a,b,c,shade) {
      vertices.push(...a,...b,...c);
      const rgb=new T.Color(shade).toArray();
      colors.push(...rgb,...rgb,...rgb);
    }
    for(let i=0;i<16;i++){
      const edge=vertex(i,1,0), next=vertex(i+1,1,0);
      const a=vertex(i,.92,.012), b=vertex(i+1,.92,.012);
      const rim=i<8 ? 0xfefcf9 : 0x5a5754;
      triangle([0,0,.052],a,b,highlights[i]);
      triangle(edge,next,b,rim);
      triangle(edge,b,a,rim);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.computeVertexNormals();
    return geometry;
  }
  const stamp=games.some(game=>game.featured) ? foilGeometry() : null;
  return function createDisc() {
    const disc = new T.Group();
    const front = new T.Mesh(ring, face.clone()), reverse = new T.Mesh(ring, back.clone());
    front.position.z = half+.0006;
    reverse.position.z = -front.position.z;
    reverse.rotation.y = Math.PI;
    disc.add(front,reverse);
    for (const [geometry,material] of bands) {
      const band = new T.Mesh(geometry,material.clone());
      band.rotation.x = Math.PI/2;
      disc.add(band);
    }
    // Include the foil in the same warm-up, lighting and fade passes as the face.
    const foil=stamp && new T.Mesh(stamp,surface({vertexColors:true,metalness:.76,
      roughness:.24,envMapIntensity:2.05,clearcoat:.35,emissive:0x262627}));
    if(foil){
      foil.name='featured-foil';
      foil.visible=false;
      foil.scale.setScalar(.070);
      foil.position.set(0,-.812,front.position.z+.001);
      foil.renderOrder=1;
      disc.add(foil);
    }
    const pick = new T.Mesh(pickGeometry,pickMaterial);
    disc.add(pick);
    let assigned;
    subscribers.add((id,map)=>{if(id===assigned)front.material.map=map});
    function setPrint(id,featured) {
      assigned=id;
      if(!pendingPrints.has(id))loadPrint(games.find(g=>g.id===id),false);
      front.material.map=prints.get(id) || blank;
      if(foil)foil.visible=!!featured;
    }
    return {disc, pick, setPrint, surfaces: disc.children.slice(0,-1).map(m=>m.material)};
  };
}
