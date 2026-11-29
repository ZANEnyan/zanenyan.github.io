// Disc construction and surface settings adapted from Ravi Klaassens' A24 gallery.
// The six local maps are baked from its reflection, print and track generators.
function makeDiscFactory(T, renderer, redraw, manager) {
  const loader = new T.TextureLoader(manager).setPath('assets/discs/');
  function texture(file, color = false) {
    const map = loader.load(file + '.webp', redraw);
    if (color) map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return map;
  }
  const reflection = texture('reflection');
  reflection.mapping = T.EquirectangularReflectionMapping;
  const surface = options => new T.MeshPhysicalMaterial({envMap: reflection, ...options});
  const face = surface({
    color: 0x19191c, metalness: .48, roughness: .42, clearcoat: .8, clearcoatRoughness: 0,
    roughnessMap: texture('print-roughness'), normalMap: texture('print-normal'),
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
    const pick = new T.Mesh(pickGeometry,pickMaterial);
    disc.add(pick);
    return {disc, pick, surfaces: disc.children.slice(0,-1).map(m=>m.material)};
  };
}
