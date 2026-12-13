/* Model coordinates are millimetres. Front is +Z, up is +Y. */
function buildHardware(T, scene, redraw, castings, manager) {
 const root=new T.Group();root.name='PlayStation';scene.add(root);
 const material=(color,roughness=.76)=>new T.MeshStandardMaterial({color,roughness});
 const shell=material(0x99999a,.50), lower=material(0x939294,.56), key=material(0x98979a,.38);
 const graphite=material(0x202123,.43), shadow=material(0x19191b,.67), tray=material(0x989798,.50), steel=material(0xbabbbd,.26);
 steel.metalness=.90;
 // Height slope, gloss variation and pigment variation for each mould finish.
 shell.userData.finish=[.22,.095,.065];lower.userData.finish=[.24,.105,.075];
 key.userData.finish=[.13,.08,.035];tray.userData.finish=[.15,.09,.055];
 key.userData.keycap=true;
 graphite.userData.finish=[.17,.10,.11];shadow.userData.finish=[.14,.08,.08];
 function mesh(geo,mat,x,y,z,parent=root){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m}
 function box(w,h,d,mat,x,y,z,parent){return mesh(new T.BoxGeometry(w,h,d),mat,x,y,z,parent)}
 function disk(r,h,mat,x,y,z,parent){return mesh(new T.CylinderGeometry(r,r,h,96),mat,x,y,z,parent)}
 function moldedDisc(r,h,mat,x,y,z,parent){
  const profile=[[0,0],[r-1.4,0],[r-.35,.35],[r,.95],[r,h-1.1],[r-.35,h-.45],[r-1.3,h],[r-2.7,h+.13],[r*.87,h+.24],[r*.64,h+.46],[r*.35,h+.64],[0,h+.70]];
  return mesh(new T.LatheGeometry(profile.map(([radius,height])=>new T.Vector2(radius,height)),128),mat,x,y,z,parent);
 }
 function rounded(w,d,r){
  const x=-w/2,y=-d/2,s=new T.Shape();s.moveTo(x+r,y);s.lineTo(-x-r,y);s.quadraticCurveTo(-x,y,-x,y+r);s.lineTo(-x,-y-r);s.quadraticCurveTo(-x,-y,-x-r,-y);s.lineTo(x+r,-y);s.quadraticCurveTo(x,-y,x,-y-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s;
 }
 function softOutline(coords,trim){
  const p=coords.map(([x,y])=>new T.Vector2(x,y));
  const shape=new T.Shape();
  p.forEach((v,i)=>{
   const a=p[(i+p.length-1)%p.length],b=p[(i+1)%p.length];
   const d=Math.min(trim,v.distanceTo(a)*.37,v.distanceTo(b)*.37);
   const enter=v.clone().lerp(a,d/v.distanceTo(a)),exit=v.clone().lerp(b,d/v.distanceTo(b));
   if(i===0)shape.moveTo(enter.x,enter.y);else shape.lineTo(enter.x,enter.y);
   shape.quadraticCurveTo(v.x,v.y,exit.x,exit.y);
  });
  shape.closePath();return shape;
 }
 function slabGeometry(shape,h,bevel){
  const g=new T.ExtrudeGeometry(shape,{depth:h,curveSegments:64,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3});return g.rotateX(-Math.PI/2);
 }
 function slab(shape,h,bevel,mat,x,y,z,parent){
  return mesh(slabGeometry(shape,h,bevel),mat,x,y,z,parent);
 }
 // Silkscreen and relief legends are isolated from reference artwork.
 const markings=new Map();
 function decal(name,w,h,x,y,z,side='top',parent=root){
  if(!markings.has(name)){
   const texture=new T.TextureLoader(manager).load('assets/markings/'+name+'.png?v=11',redraw);
   texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;
   const ink=new T.MeshPhysicalMaterial({map:texture,roughness:.58,specularIntensity:.32,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
   markings.set(name,ink);
  }
  const part=mesh(new T.PlaneGeometry(w,h),markings.get(name),x,y,z,parent);
  if(side==='top')part.rotation.x=-Math.PI/2;
  if(side==='back')part.rotation.y=Math.PI;
  return part;
 }
 function relief(name,w,h,x,y,z,parent,strength,base){
  const load=suffix=>new T.TextureLoader(manager).load('assets/markings/'+name+suffix+'.png',redraw);
  const mat=base.clone();mat.map=mat.bumpMap=mat.roughnessMap=null;
  mat.normalMap=load('');mat.normalMap.anisotropy=8;mat.normalScale.set(strength,strength);
  if(name==='tablet-relief')mat.userData.tabletLetters=true;
  mat.alphaMap=load('-mask');mat.transparent=true;mat.depthWrite=false;
  const mark=mesh(new T.PlaneGeometry(w,h),mat,x,y,z,parent);
  mark.rotation.x=-Math.PI/2;return mark;
 }
 // Machine the front openings through one continuous upper case. Rounded outlines
 // catch the studio reflections even when the face occupies only a few pixels.
 function frontPlate(w,h,depth,bevel,mat,x,y,z,holes=[],parent=root){
  const shape=rounded(w,h,Math.min(2.4,h/4));
  for(const [offset,width,height] of holes){
   const points=rounded(width,height,2.4).getPoints(8).reverse();
   shape.holes.push(new T.Path(points.map(p=>new T.Vector2(p.x+offset,p.y-2))));
  }
  const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSegments:4,bevelThickness:bevel,bevelSize:bevel});
  return mesh(geo,mat,x,y,z,parent);
 }
 function ring(inner,outer,mat,x,y,z,parent=root){
  const geo=new T.RingGeometry(inner,outer,96);geo.rotateX(-Math.PI/2);return mesh(geo,mat,x,y,z,parent);
 }
 for(const x of [-102,102])for(const z of [-72,72])disk(9.25,2.6,graphite,x,1.3,z);
 slab(rounded(259,180,3.3),6.1,1.3,lower,0,3.6,0);
 slab(rounded(260,180,3.2),.37,.18,shadow,0,11.12,0);
 // The left and right shoulders are separate deep castings. Their inner
 // walls follow the lid instead of leaving a rectangular seam across the roof.
 const shaftY=42.6,shaftZ=-74.0;
 const leftPin=-50,rightPin=46,guideX=56;
 // Dimension the two halves of the shoulder seam from the same plane.
 const shoulderSeam=63.5,openingRadius=84.55;
 // All 70 slats use the same mould. The studio samples world position
 // separately for each mesh, so sharing the vertex buffers preserves lighting.
 const finGeometry=slabGeometry(rounded(3.6,2.2,.75),26,.46);
 const finPositions=finGeometry.attributes.position;
 for(let j=0;j<finPositions.count;j++){
  finPositions.setZ(j,finPositions.getZ(j)+.042*(finPositions.getY(j)-13));
 }
 finGeometry.computeVertexNormals();
 for(const sign of [-1,1]){
  const name=sign<0?'Left shoulder':'Right shoulder';
  mesh(castings.get(name),shell,0,0,0).name=name;
  box(.5,25,163,shadow,sign*128.7,30,-.3);
  // Deep slats cover nearly the whole side, terminating before the rounded corners.
  for(let i=0;i<35;i++)mesh(finGeometry,shell,sign*130.2,16.9,-80.6+i*4.72);
 }
 // In front, the two vertical seams turn over the nose of a single moulding.
 // Behind the lid there is a low cradle. The high rectangular tongue travels with the lid.
 const frontHalf=shoulderSeam-.42;
 // Open-bottom notches surround the two separate connector carriers. A
 // quarter-round turns from the front face onto the roof along the same edge.
 const lipY=44.7,frontZ=92.12,face=new T.Shape();
 face.moveTo(-frontHalf,lipY);face.lineTo(-frontHalf,12.6);
 face.quadraticCurveTo(-frontHalf,11.55,-frontHalf+1.0,11.55);
 for(const cx of [-32,32]){
  const l=cx-26.15,r=cx+26.15;
  face.lineTo(l-.7,11.55);face.quadraticCurveTo(l,11.55,l,12.25);
  face.lineTo(l,30.8);face.quadraticCurveTo(l,33.15,l+2.35,33.15);
  face.lineTo(r-2.35,33.15);face.quadraticCurveTo(r,33.15,r,30.8);
  face.lineTo(r,12.25);face.quadraticCurveTo(r,11.55,r+.7,11.55);
 }
 face.lineTo(frontHalf-.9,11.55);face.quadraticCurveTo(frontHalf,11.55,frontHalf,12.6);
 face.lineTo(frontHalf,lipY);face.closePath();
 mesh(new T.ExtrudeGeometry(face,{depth:2.25,bevelEnabled:false,curveSegments:16}),shell,0,0,frontZ-2.25).name='Front fascia';
 const noseVerts=[],noseIndices=[],nx=144,nBands=14;
 for(let j=0;j<nBands;j++){
  for(let i=0;i<=nx;i++){
   const x=(2*i/nx-1)*frontHalf;
   const innerZ=-2+Math.sqrt(openingRadius**2-x*x);
   let y,z;
   if(j<9){const a=j*Math.PI/16;y=lipY+1.47*Math.sin(a);z=frontZ-1.47*(1-Math.cos(a))}
   else if(j===9){y=46.17;z=innerZ+1.05}
   else{const a=(j-9)*Math.PI/8;y=45.12+1.05*Math.cos(a);z=innerZ+1.05-1.05*Math.sin(a)}
   noseVerts.push(x,y,z);
   if(j>0&&i>0){
    const d=j*(nx+1)+i,c=d-1,b=d-(nx+1),a=b-1;
    noseIndices.push(a,b,d,a,d,c);
   }
  }
 }
 const noseGeo=new T.BufferGeometry();noseGeo.setAttribute('position',new T.Float32BufferAttribute(noseVerts,3));
 noseGeo.setIndex(noseIndices);noseGeo.computeVertexNormals();mesh(noseGeo,shell,0,0,0).name='Rolled front deck';
 for(const sign of [-1,1]){
  const edge=new T.Shape();
  for(let j=0;j<nBands;j++){
   const k=(j*(nx+1)+(sign<0?0:nx))*3;
   const u=-noseVerts[k+2],v=noseVerts[k+1];
   if(j===0)edge.moveTo(u,v);else edge.lineTo(u,v);
  }
  edge.lineTo(-noseVerts[(13*(nx+1))*3+2],39.85);
  edge.lineTo(-frontZ+2.25,37.8);edge.lineTo(-frontZ,lipY);edge.closePath();
  const side=new T.ShapeGeometry(edge);side.rotateY(Math.PI/2);
  if(sign<0){
   const indices=side.index.array;
   for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
   side.computeVertexNormals();
  }
  mesh(side,shell,sign*frontHalf,0,0).name='Front deck return';
  const tongue=slab(softOutline([[0,0],[3.3,0],[3.3,-31],[0,-34]],.4),.85,.12,lower,sign*frontHalf-1.65,43.1,55.2);
  tongue.name='Shoulder seam ledge';
 }
 // The rear lid turns down into a lowered central section of the back wall.
 const rearOutline=softOutline([[-130,-17.7],[130,-17.7],[130,14.75],[63.8,14.75],
  [63.0,9.4],[-63.0,9.4],[-63.8,14.75],[-130,14.75]],1.5);
 const rectangularPorts=[[93,22,57,9.8],[0,22.2,112.4,16.5],[-96,23.5,18.4,11.6]];
 for(const [x,y,w,h] of rectangularPorts){
  const points=rounded(w+1.7,h+1.7,1.05).getPoints(10);
  rearOutline.holes.push(new T.Path(points.map(v=>new T.Vector2(x+v.x,y-29+v.y))));
 }
 mesh(new T.ExtrudeGeometry(rearOutline,{depth:1.4,bevelEnabled:true,bevelSize:.62,bevelThickness:.62,bevelSegments:3}),shell,0,29,-92.2).name='Rear I/O panel';
 const recessed=rounded(115.8,20.0,1.6);
 for(const [x,y,w,h] of [[43,22.2,15.2,5.8],[-43,22.2,19,6.0],[2,26,4.6,4.8]]){
  const points=rounded(w+1.25,h+1.25,.9).getPoints(8);
  recessed.holes.push(new T.Path(points.map(p=>new T.Vector2(x+p.x,y-22+p.y))));
 }
 for(const [x,y,r] of [[27,21.6,4.96],[12,21.6,4.96],[-9,21.6,4.96],[-24,22,6.05]]){
  const hole=new T.Path();hole.absarc(x,y-22,r,0,2*Math.PI,true);recessed.holes.push(hole);
 }
 mesh(new T.ExtrudeGeometry(recessed,{depth:.85,bevelEnabled:true,bevelSize:.18,bevelThickness:.18,bevelSegments:3}),lower,0,22,-89.4).name='Recessed A/V backplate';
 // Line the recess between the outer panel and the inset connector plate.
 const reveal=rounded(114.5,18.9,1.5);
 reveal.holes.push(new T.Path(rounded(112.1,16.3,1.2).getPoints(10)));
 mesh(new T.ExtrudeGeometry(reveal,{depth:2.95,bevelEnabled:true,bevelSize:.16,bevelThickness:.16,bevelSegments:3}),shell,0,22.2,-91.95).name='A/V recess reveal';
 for(const [i,x] of [-32,32].entries()){
  const module=new T.Group();module.position.y=-5.65;root.add(module);
  const flange=rounded(54.4,24.2,2.8);
  flange.holes.push(new T.Path(rounded(47.9,18.9,1.9).getPoints(12)));
  mesh(new T.ExtrudeGeometry(flange,{depth:1.1,bevelEnabled:false}),lower,x,27.3,87.65,module).name='Connector mounting flange';
  const frame=rounded(50.4,21.4,2.6);
  const cut=rounded(47.6,18.6,1.85).getPoints(12);
  frame.holes.push(new T.Path(cut));
  mesh(new T.ExtrudeGeometry(frame,{depth:1.9,bevelSize:.30,bevelThickness:.34,bevelSegments:3}),lower,x,27.3,89.55,module).name='Port carrier bezel';
  frontPlate(49,19.5,1,.5,graphite,x,27.2,85.8,[],module);
  frontPlate(46.8,7.3,1.6,.48,lower,x,32.9,88.65,[],module);
  decal('memory',25.2,2.8,x,32.9,90.84,'front',module);
  // Flexible dust shutter: molded end stops and side clearances at the pivots.
  for(const side of [-1,1]){
   box(.65,5.9,1.15,graphite,x+side*19.9,33,90.22,module);
   frontPlate(1.9,6,1,.35,lower,x+side*21.5,33,89.65,[],module);
  }
  decal(i===0?'one':'two',i===0?2.8:4.2,5.3,x,38.15,92.18,'front');
  frontPlate(46.2,9,1.3,.42,shadow,x,22.2,87.5,[],module);
  for(let cluster=-1;cluster<=1;cluster++){
   const sx=x+cluster*14;
   const insert=rounded(12.9,5.9,1.05);
   for(const pin of [-3.65,0,3.65]){
    const bore=new T.Path();bore.absarc(pin,0,1.03,0,2*Math.PI,true);insert.holes.push(bore);
   }
   const geo=new T.ExtrudeGeometry(insert,{depth:1.85,curveSegments:16,bevelEnabled:true,bevelSize:.18,bevelThickness:.18,bevelSegments:2});
   mesh(geo,lower,sx,22.3,88.2,module);
  }

 }
 const wellFloor=29.0;
 // SCPH-1000: grey formed well and stepped rear shelf, then the black
 // pickup housing directed towards the rear-left. Only the sled window is open.
 const pan=mesh(buildDiscWell(T),tray,0,0,0);pan.name='Disc well and cradle';
 const outlines=discTrayOutlines(T);
 mesh(buildPickupDeck(T,outlines),tray,0,0,0).name='Planar pickup deck';
 const drive=new T.Group();drive.position.set(0,9.45,-2);drive.rotation.y=.80;root.add(drive);
 const cosine=Math.cos(drive.rotation.y),sine=Math.sin(drive.rotation.y);
 const carrierLoop=offsetTrayLoop(T,outlines.aperture,-1.04);
 const carrierXY=carrierLoop.map(p=>{
  const z=p.y-drive.position.z;
  return new T.Vector2(p.x*cosine-z*sine,-p.x*sine-z*cosine);
 });
 const cover=new T.Shape(carrierXY);cover.closePath();
 const seatOuter=offsetTrayLoop(T,outlines.aperture,1.65),seatInner=offsetTrayLoop(T,outlines.aperture,-2.4);
 const seat=new T.Shape(seatOuter.map(p=>new T.Vector2(p.x,-p.y)));
 seat.holes.push(new T.Path(seatInner.map(p=>new T.Vector2(p.x,-p.y))));
 slab(seat,.50,.08,lower,0,32.92,0).name='Pickup seating ledge';
 const slot=rounded(13.2,46.0,1.75).getPoints(12);cover.holes.push(new T.Path(slot.map(p=>new T.Vector2(p.x-3.8,p.y+40.0))));
 slab(cover,1.88,.36,graphite,0,24.4,0,drive).name='Optical carrier';
 box(13.2,.8,46,shadow,-3.8,24.92,-40,drive);box(1,1,42,steel,-9.2,24.8,-40,drive);
 slab(rounded(10,11,1.25),.9,.25,graphite,-3.8,25.0,-24,drive);
 disk(4.1,.8,steel,-3.8,26,-24,drive);
 const glass=new T.MeshPhysicalMaterial({color:0x162a33,metalness:0,roughness:.083,ior:1.54,iridescence:.29,iridescenceIOR:1.43,iridescenceThicknessRange:[185,270]});
 const lens=mesh(new T.SphereGeometry(3.3,24,12),glass,-3.8,26.6,-24,drive);lens.scale.y=.37;
 disk(14.9,1.55,shadow,0,36.85,-2);disk(13.4,1.4,graphite,0,38.25,-2);ring(9.6,12.7,shadow,0,38.98,-2);
 moldedDisc(6.9,3.45,graphite,0,38.65,-2);
 for(let i=0;i<3;i++){const a=i*2*Math.PI/3;mesh(new T.SphereGeometry(1.25,12,8),steel,6.2*Math.cos(a),40.55,-2+6.2*Math.sin(a))}
 // Recessed cross drives break the reflection in the black-oxide steel heads.
 const oxide=material(0x606063,.36),fasteners=new T.TextureLoader(manager);
 oxide.metalness=.72;oxide.map=fasteners.load('assets/screw-oxide.png',redraw);oxide.map.colorSpace=T.SRGBColorSpace;
 oxide.normalMap=fasteners.load('assets/screw-normal.png',redraw);
 for(const [x,z,angle] of [[-19.74,-4.84,.24],[15.96,11.88,.77],[-22.6,-39.41,-.47]]){
  const screw=disk(1.7,.25,oxide,x,26.67,z,drive);screw.rotation.y=angle;
 }
 // The pickup travels inside the slotted plastic carriage. The lens is seated
 // in a stepped bezel; the thin rails are only exposed through the window.
 ring(3.30,4.05,graphite,-3.8,26.82,-24,drive);
 box(.75,.85,18,lower,1.6,25.45,-46,drive);
 for(const x of [-7.4,.1])box(.65,1.2,6.4,graphite,x,26.0,-24,drive);
 disk(1.18,.35,steel,0,42.8,-2);
 // The two silver labels follow the moulding. Their ink scatters the light
 // more broadly than the reflective stock visible between the letters.
 function sticker(name,x,z,w,h){
  const stock=material(0x8b8e8e,.38);
  stock.metalness=.80;stock.userData.silverLabel=true;stock.userData.finish=[.032,.07,.025];
  stock.map=new T.TextureLoader(manager).load('assets/markings/'+name+'.png?v=12',redraw);stock.map.anisotropy=8;
  const g=new T.PlaneGeometry(w,h,50,54),pos=g.attributes.position,uv=g.attributes.uv;
  const corner=.86;
  for(let i=0;i<pos.count;i++){
   const t=uv.getX(i),v=-pos.getY(i),edge=h/2-Math.abs(v);
   const dy=Math.max(0,corner-edge);
   const inset=corner-Math.sqrt(Math.max(0,corner*corner-dy*dy));
   const cut=Math.max(inset,2.45-(v+h/2));
   const left=name==='warning-left'?cut:inset,right=name==='warning-right'?cut:inset;
   const u=T.MathUtils.lerp(-w/2+left,w/2-right,t);
   const edgeDistance=Math.min(edge,(w-left-right)*Math.min(t,1-t));
   const lip=.052+.013*T.MathUtils.smoothstep(edgeDistance,0,.42);
   pos.setXYZ(i,u,pan.geometry.userData.height(x+u,z+v)+lip,v);
   uv.setX(i,u/w+.5);
  }
  g.computeVertexNormals();mesh(g,stock,x,0,z).name='Service label';
 }
 sticker('warning-left',-46.5,28.6,23.6,25);
 sticker('warning-right',46.4,28.6,24.2,25);
 const legendFrame=slab(rounded(45.6,10.4,.8),.095,.06,tray,0,wellFloor-.72,54.5);
 legendFrame.name='Moulded warning tablet';
 relief('tablet-relief',44,9,0,wellFloor-.54,54.5,root,.85,tray);
 const catchX=62.0,catchZ=42.0;
 const catchHousing=new T.Group();catchHousing.position.set(catchX,wellFloor,catchZ);root.add(catchHousing);
 slab(rounded(10.6,13,1.15),.45,.12,shadow,1.1,-2.6,.6,catchHousing);
 // The guide stays under the moulding. Only the tapered catch enters the opening.
 for(const side of [-1,1])slab(rounded(.85,7.0,.32),2.1,.1,lower,3.14+side*4.13,-3.1,0,catchHousing);
 // The slider rises from the lower guide. Its slanted nose emerges just
 // below the inner wall of the triangular catch opening.
 const sliderSection=softOutline([[.73,0],[2.22,0],[2.45,.4],[2.45,9.48],
  [1.9,10.50],[.08,11.38],[-.18,11.20],[-.18,10.59],[.63,10.57],[.63,.48]],.16);
 const pawl=mesh(new T.ExtrudeGeometry(sliderSection,{depth:3.55,bevelEnabled:true,bevelSize:.09,
  bevelThickness:.10,bevelSegments:3}),lower,catchX+1.81,27.26,catchZ-1.8);
 pawl.name='Pawl';
 // A single physical axis for the bracket bearings, spindle and lid rotation.
 const hinge=new T.Group();hinge.name='Lid';hinge.position.set(0,shaftY,shaftZ);root.add(hinge);
 function bearing(shape,length,x,y,z,parent,mat,bevel=.12){
  const g=new T.ExtrudeGeometry(shape,{depth:length,curveSegments:20,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3});
  g.rotateY(Math.PI/2);return mesh(g,mat,x,y,z,parent);
 }
 // The pin ends are retained from behind. The bearing web flares backwards
 // to its foot, leaving the rectangular floor in front of the sector clear.
 for(const [x,plates,pinCentre,pinLength] of [
  [leftPin,[-53.6,-46.4],leftPin,10.2],[rightPin,[49.35,61.05],55.28,14.3]
 ]){
  for(const station of plates){
   const ear=new T.Shape();ear.moveTo(-2.66,0);
   ear.absarc(0,0,2.66,Math.PI,0,true);
   ear.bezierCurveTo(3.2,-2.7,4.65,-4.6,5.25,-7.1);
   ear.lineTo(5.25,-10.65);ear.lineTo(1.3,-10.65);
   ear.bezierCurveTo(.75,-7.0,.48,-4.9,-1.45,-2.75);
   ear.quadraticCurveTo(-2.66,-1.65,-2.66,0);ear.closePath();
   const bore=new T.Path();bore.absarc(0,0,1.52,0,2*Math.PI,true);ear.holes.push(bore);
   bearing(ear,1.75,station-.875,shaftY,shaftZ,root,lower,.11).name='Bearing cheek';
  }
  const pin=disk(1.38,pinLength,lower,pinCentre,shaftY,shaftZ);pin.rotation.z=Math.PI/2;pin.name='Hinge pin';
 }
 // A dark, open-topped pocket shows where the sector disappears into the case.
 const frontOfPocket=shaftZ+19.1;
 slab(rounded(7.2,27,1.5),.75,.15,graphite,guideX,21.25,shaftZ+3.5).name='Guide floor';
 for(const side of [-1,1])slab(rounded(.75,19,.32),6.3,.12,graphite,guideX+side*4.55,22.7,shaftZ+6.3).name='Guide side';
 slab(rounded(6.15,.75,.3),6.45,.12,graphite,guideX,22.7,frontOfPocket).name='Guide end';
 const lidShell=new T.Group();hinge.add(lidShell);
 // Loft the circular lid and rear hinge cover as a single moulding.
 // The tongue is thin above the bearings; the front lip has a thicker return.
 const shellRadius=83.25,lidCentre=72,steps=512;
 // Trace the union of the round lid and the rear tongue with rounded outer corners.
 // The back of the tongue extends past the pivot, descending into the cutaway as the lid opens.
 const tongue=rounded(125.3,86.8,2.7).getPoints(36).map(p=>[p.x,p.y-43.4]);
 const contour=[];
 for(let i=0;i<steps;i++){
  const a=i*2*Math.PI/steps,dx=Math.sin(a),dz=Math.cos(a);
  let radius=shellRadius;
  if(dz<0)for(let k=0;k<tongue.length-1;k++){
   const [x,z]=tongue[k],ex=tongue[k+1][0]-x,ez=tongue[k+1][1]-z;
   const den=dx*ez-dz*ex;if(Math.abs(den)<1e-8)continue;
   const u=(x*dz-z*dx)/den;
   if(u>=0&&u<=1)radius=Math.max(radius,(x*ez-z*ex)/den);
  }
  contour.push([dx*radius,dz*radius]);
 }
 const verts=[],indices=[];
 // Each ray crosses the circular crown at the same radius, even where the
 // tongue continues farther back. A rolled drop leads onto the flatter tongue.
 function lidBand(radius,height){
  for(const [dx,dz] of contour){
   const length=Math.hypot(dx,dz),r=radius(length);
   verts.push(dx*r/length,height(r,length),lidCentre+dz*r/length);
  }
 }
 const flat=(r)=>()=>r, height=(y)=>()=>y;
 lidBand(flat(0),height(4.24));
 lidBand(flat(78),height(4.24));
 lidBand(L=>L-.65,height(4.24));
 lidBand(L=>L-.20,height(4.35));
 lidBand(L=>L,height(4.68));
 lidBand(L=>L-.12,height(4.93));
 lidBand(L=>L-.49,height(5.08));
 lidBand(L=>83.0+.5*(L-.49-83),height(5.13));
 lidBand(flat(82.6),height(5.16));
 lidBand(flat(82.25),height(5.27));
 lidBand(flat(81.8),height(5.73));
 lidBand(flat(81.15),height(6.42));
 lidBand(flat(80.45),height(6.79));
 lidBand(flat(79.55),height(6.94));
 lidBand(flat(77.4),height(7.03));
 lidBand(flat(62),height(7.25));
 lidBand(flat(38),height(7.51));
 lidBand(flat(0),height(7.69));
 const bands=verts.length/(steps*3);
 for(let j=0;j<bands-1;j++)for(let i=0;i<steps;i++){
  const next=(i+1)%steps,a=j*steps+i,b=j*steps+next;
  if(j>0)indices.push(a,b,a+steps);
  if(j+1<bands-1)indices.push(b,b+steps,a+steps);
 }
 const lidGeo=new T.BufferGeometry();lidGeo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
 lidGeo.setIndex(indices);lidGeo.computeVertexNormals();mesh(lidGeo,shell,0,0,0,lidShell).name='Moulded lid';
 // An integral downward return closes the back of the moving lid. Its
 // bottom rolls into the fixed crescent-shaped relief behind the pivot.
 const apronSection=[[13.0,4.45],[13.18,-1.58],[13.40,-1.94],[13.72,-2.13],
  [14.21,-2.13],[14.53,-1.92],[14.73,-1.59],[14.73,4.57],[14.52,4.88],[13.3,4.88]];
 const apron=softOutline(apronSection,.17);
 bearing(apron,121.1,-60.55,0,0,hinge,shell,.08).name='Rear lid return';
 // Both hinge ears grow out of moulded ribs with broad feet and a radiused nose.
 const rimProfile=[[78,.45],[78,-1.5],[78.45,-2.85],[79.2,-3.65],[81.5,-3.65],[82.45,-2.55],[82.8,.7]];
 const lip=new T.LatheGeometry(rimProfile.map(([r,y])=>new T.Vector2(r,y)),192);
 const lv=lip.attributes.position;
 for(let i=0;i<lv.count;i++){
  const x=lv.getX(i),z=lv.getZ(i)+lidCentre;
  const relief=(1-T.MathUtils.smoothstep(Math.abs(z),9.5,19))*(1-T.MathUtils.smoothstep(Math.min(Math.abs(x-leftPin),Math.abs(x-rightPin),Math.abs(x-37.15)),5.5,12));
  lv.setY(i,4.24+T.MathUtils.lerp(lv.getY(i),Math.max(.18,lv.getY(i)),relief));
 }
 lip.computeVertexNormals();mesh(lip,shell,0,0,lidCentre,lidShell).name='Rolled inner lip';
 
 const hubSection=[[9.1,.2],[9.05,-2.9],[9.6,-4.25],[10.9,-4.3],[12.05,-3.05],[12.5,-.6],[13,.2]];
 mesh(new T.LatheGeometry(hubSection.map(([r,y])=>new T.Vector2(r,y)),96),shell,0,4.24,lidCentre,lidShell).name='Hollow centre boss';
 for(const x of [leftPin,rightPin]){
  const lug=new T.Shape();lug.moveTo(-25.5,4.52);
  lug.quadraticCurveTo(-26,3.85,-24.75,3.30);
  lug.bezierCurveTo(-20,1.30,-12.8,-.1,-6.4,-.95);
  lug.bezierCurveTo(-3.8,-1.25,-2.9,-3.1,0,-3.1);
  lug.absarc(0,0,3.1,-Math.PI/2,Math.PI/2,false);
  lug.quadraticCurveTo(-5.7,3.25,-7.1,4.48);
  lug.lineTo(-25.5,4.52);lug.closePath();
  const bore=new T.Path();bore.absarc(0,0,1.57,0,2*Math.PI,true);lug.holes.push(bore);
  const station=x===rightPin?56.55:x;
  bearing(lug,3.45,station-1.725,0,0,hinge,shell).name='Lid lug';
 }
 // The two long flanges on the lid enclose the moving spring leg.
 // Between them the wire seats in a blind-ended groove under the cover.
 const springRail=softOutline([[-24.8,4.52],[-24.5,2.75],[-15.2,1.52],[-6.75,2.43],[-4.95,3.37],[-4.9,4.52]],.5);
 for(const x of [52.46,54.38]){
  bearing(springRail,.66,x,0,0,hinge,shell,.075).name='Spring groove rail';
 }
 // A pair of lengthwise webs stiffens the cover to the left of the gear.
 // Their rounded free ends stop above the bearing. The open channel between
 // them remains visible from the front, as on the moulded underside.
 const rib=softOutline([[-26.4,4.51],[-26.1,1.40],[-23.3,.45],[-11,-1.88],
  [-8.55,-1.48],[-7.65,-.58],[-7.65,.32],[-10.1,1.22],[-17.8,4.51]],.62);
 for(const station of [42.70,45.96])bearing(rib,1.03,station,0,0,hinge,shell,.12).name='Paired lid rib';
 const ribBed=softOutline([[-26.5,4.53],[-26.2,2.61],[-11.65,.42],[-8.15,-.03],
  [-8.03,.67],[-10.2,1.46],[-18.2,4.53]],.32);
 bearing(ribBed,3.75,43.0,0,0,hinge,shell,.07).name='Lid rib valley';
 // One moulded sector continuous with its mounting web. u=-z and v=y
 // describe the side section in the coordinate system of the physical spindle.
 const sector=new T.Shape(),start=-.35,end=1.19,count=14;
 const point=(a,r)=>new T.Vector2(-r*Math.sin(a),-r*Math.cos(a));
 // Turn into the lid along a curved strap; a solid triangular web would leave
 // a straight diagonal silhouette between the teeth and the underside.
 const innerEnd=point(end,14.6),outerEnd=point(end,17.65);
 sector.moveTo(innerEnd.x,innerEnd.y);
 for(let i=1;i<=48;i++){
  const q=point(end+(start-end)*i/48,14.6);sector.lineTo(q.x,q.y);
 }
 for(let i=0;i<count;i++){
  for(const [p,r] of [[0,17.38],[.12,17.48],[.28,18.12],[.36,18.22],[.62,18.22],[.70,18.12],[.89,17.45],[1,17.38]]){
   const q=point(start+(i+p)*(end-start)/count,r);sector.lineTo(q.x,q.y);
  }
 }
 sector.quadraticCurveTo(outerEnd.x-.85,outerEnd.y+1.8,-18.3,-2.2);
 sector.bezierCurveTo(-18.8,1.0,-21,1.5,-24,2.0);
 sector.quadraticCurveTo(-26,3.8,-24.8,4.47);
 sector.lineTo(-15.65,4.47);sector.quadraticCurveTo(-15.36,2.75,-15.65,1.0);
 sector.quadraticCurveTo(-15.35,-3.0,innerEnd.x,innerEnd.y);sector.closePath();
 bearing(sector,4.95,guideX-1.525,0,0,hinge,lower,.085).name='Lid sector';
 // A small follower gear is recessed beneath the guide. Its pitch is derived
 // from the sector; the two pitch circles roll in opposite directions.
 const pitchAngle=(end-start)/count,pitchRadius=17.79,pinionTeeth=11;
 const smallPitch=pitchRadius*pitchAngle*pinionTeeth/(2*Math.PI);
 const contactAngle=.69,spacing=pitchRadius+smallPitch+.12;
 const pinion=new T.Group();
 pinion.position.set(guideX,shaftY-Math.cos(contactAngle)*spacing,shaftZ+Math.sin(contactAngle)*spacing);
 root.add(pinion);
 const teeth=[];
 const phase=contactAngle+Math.PI+(contactAngle-start)/pitchAngle*2*Math.PI/pinionTeeth;
 for(let i=0;i<pinionTeeth;i++)for(const [u,delta] of [[-.5,-.57],[-.35,-.57],[-.22,-.37],[-.105,.21],[.105,.21],[.22,-.37],[.35,-.57]]){
  const a=phase+(i+u)*2*Math.PI/pinionTeeth,q=point(a,smallPitch+delta);teeth.push(q);
 }
 const wheel=new T.Shape(teeth);wheel.closePath();
 const axleHole=new T.Path();axleHole.absarc(0,0,.87,0,2*Math.PI,true);wheel.holes.push(axleHole);
 bearing(wheel,2.65,-1.325,0,0,pinion,graphite,.025).name='Damper pinion';
 const axle=disk(.72,7.3,steel,guideX,pinion.position.y,pinion.position.z);axle.rotation.z=Math.PI/2;axle.name='Follower axle';
 const ratio=pitchRadius/smallPitch;
 const coilStart=51.17,coilEnd=53.78,coilRadius=2.15;
 class ReturnSpringPath extends T.Curve {
  constructor(angle){super();this.angle=angle}
  getPoint(t,target=new T.Vector3()){
   // The two legs follow their bearings. The coil winds gradually along its length.
   let x,y,z;
   if(t<.10){
    const f=t/.10;x=coilStart;y=-coilRadius;z=-2.35*(1-f);
   }else if(t<=.88){
    const f=(t-.10)/.78,a=f*(11*Math.PI+this.angle);
    x=T.MathUtils.lerp(coilStart,coilEnd,f);y=-coilRadius*Math.cos(a);z=coilRadius*Math.sin(a);
   }else{
    const f=(t-.88)/.12,dy=coilRadius+1.88*f,dz=7.4*f;
    x=coilEnd;y=dy*Math.cos(this.angle)+dz*Math.sin(this.angle);
    z=dz*Math.cos(this.angle)-dy*Math.sin(this.angle);
   }
   return target.set(x,shaftY+y,shaftZ+z);
  }
 }
 function coilGeometry(a){return new T.TubeGeometry(new ReturnSpringPath(a),112,.16,6,false)}
 const spring=mesh(coilGeometry(0),steel,0,0,0);
 spring.name='Lid return spring';
 let lastSpringAngle=0;
 function windSpring(a){
  if(a===lastSpringAngle)return;
  const old=spring.geometry;spring.geometry=coilGeometry(a);old.dispose();lastSpringAngle=a;
 }
 // Retaining shoes and screw bosses sit below the fixed pan, one at each bearing.
 for(const [x,side] of [[leftPin,-1],[rightPin,1]]){
  const bx=side<0?x-6.9:x+.9;
  const foot=slab(rounded(10.3,18,1.2),1.35,.2,lower,bx,24.35,shaftZ+4.5);
  foot.name='Bearing carrier';
  for(const d of [-3.6,3.6])slab(rounded(.8,16.5,.3),2.0,.1,lower,bx+d,22.3,shaftZ+4.5);
  disk(2.5,1.8,lower,bx,23.5,shaftZ+4.8);
  disk(1.65,.55,steel,bx,22.37,shaftZ+4.8);
 }
 const anchor=slab(rounded(1.25,2.2,.35),7.4,.15,lower,coilStart,32.7,shaftZ-2.9);
 anchor.name='Spring anchor';

 // The stop is on the left spindle. Both faces are radial so contact is
 // reached at the end of travel independently of the teeth on the right.
 const maxLidAngle=T.MathUtils.degToRad(57);
 function radialFace(a,b,innerR,outerR){
  const points=[];
  for(let j=0;j<=14;j++)points.push(point(a+(b-a)*j/14,outerR));
  for(let j=14;j>=0;j--)points.push(point(a+(b-a)*j/14,innerR));
  const shape=new T.Shape(points);shape.closePath();return shape;
 }
 bearing(radialFace(-1.15,-.80,2.66,5.8),2.2,leftPin-1.1,0,0,hinge,shell,.025).name='Opening stop lug';
 bearing(radialFace(maxLidAngle-.80+.011,maxLidAngle-.42,4.9,9.65),2.45,leftPin-1.225,shaftY,shaftZ,root,lower,.022).name='Opening stop seat';
 // At rest the turned hem seats on two lands formed into the front tray wall.
 for(const sign of [-1,1]){
  const a=sign*.41,x=80.4*Math.sin(a),z=-2+80.4*Math.cos(a);
  const land=slab(rounded(4.25,1.95,.84),.395,.2725,tray,x,42.522,z);
  land.rotation.y=a;land.name='Closed lid land';
 }
 // The hook lands at the same x/z location as the spring catch on the deck.
 const lockSection=softOutline([[-2.25,4.35],[2.25,4.35],[2.1,-6.15],[.95,-6.75],[-1.55,-6.15],[-2.05,-4.8]],.55);
 bearing(lockSection,1.55,catchX-.78,0,catchZ-shaftZ,hinge,shell,.12).name='Latch stem';
 const hook=softOutline([[-2.25,-5.05],[2.1,-5.05],[1.95,-6.03],[1.1,-6.90],[-1.55,-6.63],[-2.05,-5.80]],.33);
 bearing(hook,2.66,catchX-.76,0,catchZ-shaftZ,hinge,shell,.12).name='Latch hook';
 // ABS resin legend and date wheel occupy the hinge half of the underside.
 // A relief normal map follows the scene light as the lid turns.
 const stamp=relief('lid-relief',34,45,0,4.225,lidCentre-39,lidShell,.65,shell);
 stamp.rotation.x=Math.PI/2;
 // Tactile dots on the lid near the OPEN side, following its turned crown.
 for(const r of [64,67.5]){
  for(let i=0;i<5;i++){
   const a=.20+i*.047;
   const dot=mesh(new T.SphereGeometry(.5,10,6),shell,r*Math.cos(a),7.18,lidCentre+r*Math.sin(a),lidShell);
   dot.scale.y=.62;
  }
 }
 // The screen print follows the shallow crown and picks up the same studio lights.
 function lidPrint(name,w,h,z){
  const ink=decal(name,w,h,0,0,z,'top',lidShell);
  ink.geometry.dispose();ink.geometry=new T.PlaneGeometry(w,h,20,14);
  const grid=ink.geometry.attributes.position;
  const crown=[[0,7.69],[38,7.51],[62,7.25],[77.4,7.03]];
  for(let i=0;i<grid.count;i++){
   const r=Math.hypot(grid.getX(i),z-grid.getY(i)-lidCentre);
   const k=crown.findIndex(([radius])=>radius>=r);
   const [a,ha]=crown[Math.max(0,k-1)],[b,hb]=crown[k];
   grid.setZ(i,ha+(hb-ha)*(r-a)/Math.max(.001,b-a)+.015);
  }
  ink.geometry.computeVertexNormals();
 }
 lidPrint('sony',31.2,5.5,29.5);lidPrint('ps-jp',28.5,22.4,110);
 function button(x,z,r,name){
  // The cap sits inside a tapered recess, with a fine gap all around its skirt.
  disk(r+2.4,1.2,shadow,x,41.1,z);
  const seat=[[r+.48,43.2],[r+.58,44.9],[r+1.6,46.1],[r+2.8,46.18]];
  let groove;
  if(name==='open'){
   // Continue the case groove across the curved bezel all the way to the
   // clearance around the key. Extra angular stations retain its true width.
   const axis=Math.PI+Math.atan2(.831,.556),angles=Array.from({length:97},(_,i)=>i*Math.PI/48);
   for(const delta of [-.045,-.031,-.022,-.012,0,.012,.022,.031,.045])angles.push(axis+delta);
   angles.sort((a,b)=>a-b);
   const vs=[],indices=[];
   for(const angle of angles)for(const [radius,height] of seat){
    const fromLine=Math.abs(angle-axis)*radius;
    const cut=.72*(1-T.MathUtils.smoothstep(fromLine,.16,.55));
    vs.push(Math.sin(angle)*radius,height-cut,Math.cos(angle)*radius);
   }
   for(let i=0;i<angles.length-1;i++)for(let j=0;j<seat.length-1;j++){
    const a=i*seat.length+j,b=a+seat.length;
    indices.push(a,a+1,b,b,a+1,b+1);
   }
   groove=new T.BufferGeometry();groove.setAttribute('position',new T.Float32BufferAttribute(vs,3));
   groove.setIndex(indices);groove.computeVertexNormals();
  }else groove=new T.LatheGeometry(seat.reverse().map(([radius,height])=>new T.Vector2(radius,height)),96);
  mesh(groove,shell,x,0,z);
  const cap=moldedDisc(r,2.6,key,x,43.4,z);cap.name=name+' keycap';
  const w=r*({open:.85,power:1.03,reset:1.02}[name]),h=r*.20;
  const l=decal(name,w,h,x,46.80,z);
  l.geometry.dispose();l.geometry=new T.PlaneGeometry(w,h,22,5);
  const points=l.geometry.attributes.position;
  for(let i=0;i<points.count;i++){
   const radius=Math.hypot(points.getX(i),points.getY(i))/r;
   const arch=radius<.35?T.MathUtils.lerp(.70,.64,radius/.35):T.MathUtils.lerp(.64,.46,(radius-.35)/.29);
   points.setZ(i,arch-.80+.035);
  }
  const capRest=cap.position.y,inkRest=l.position.y;
  return {cap,l,setPress(amount){
   const travel=2.05*amount;
   cap.position.y=capRest-travel;l.position.y=inkRest-travel;
  }};
 }
 const powerKey=button(-98,62.5,17.8,'power');
 button(-106,25.2,8.15,'reset');
 const openKey=button(98.5,63,17.8,'open');
 // Green power lens behind the narrow dark split at the front of the left wing.
 slab(rounded(3.15,9.3,.65),2.68,.12,graphite,-98,42.84,87.64);
 const powerLens=new T.MeshPhysicalMaterial({color:0x20452b,roughness:.32,specularIntensity:.42,emissiveIntensity:0});
 powerLens.emissive.setRGB(.17,1,.028);powerLens.userData.powerLight=true;
 const powerIndicator=slab(rounded(2.35,6.8,.46),.44,.11,powerLens,-98,45.50,87.26);
 powerIndicator.name='Power indicator';
 // Japanese launch rear panel, viewed from behind: expansion, Serial I/O,
 // RCA audio/video, power output, S-video, AV Multi Out and mains inlet.
 function rearSocket(x,y,w,h,inset=0){
  box(w+.7,h+.7,.65,shadow,x,y,-86.6+inset);
  for(const side of [-1,1]){
   box(.55,h+.55,4.5,graphite,x+side*w/2,y,-89+inset);
   box(w,.55,4.5,graphite,x,y+side*h/2,-89+inset);
  }
 }
 function rearCircle(x,y,r,h,mat,z=-93.6){
  const m=disk(r,h,mat,x,y,z);m.rotation.x=Math.PI/2;return m;
 }
 rearSocket(93,22,57,9.8);box(48,1,1.2,graphite,93,22.1,-88.3);
 for(let i=0;i<30;i++)box(.55,1,.7,steel,69+i*1.63,21.8,-89.0);
 for(const x of [63.4,122.4])rearCircle(x,28.4,.9,.7,shadow);
 rearSocket(43,22.2,15.2,5.8,2.8);rearSocket(-43,22.2,19,6.0,2.8);
 for(const x of [43,-43])box(12,.75,1.3,lower,x,21.8,-86.5);
 for(const [x,c] of [[27,0x9b4440],[12,0xd8cebd],[-9,0xc8a34f]]){
  rearCircle(x,21.6,4.7,3.1,steel,-90.45);
  rearCircle(x,21.6,3.7,.62,material(c),-92.24);rearCircle(x,21.6,2.05,.40,shadow,-92.65);
 }
 rearSocket(2,26,4.6,4.8,2.8);rearCircle(2,26,1.35,.6,graphite,-90.2);
 rearCircle(-24,22,5.8,2.7,steel,-90.45);rearCircle(-24,22,4.7,.9,graphite,-92.0);
 for(const [dx,dy] of [[-1.7,1.8],[1.7,1.8],[-2,-.9],[2,-.9]])rearCircle(-24+dx,22+dy,.7,.45,shadow,-92.6);
 rearSocket(-96,23.5,18.4,11.6);
 for(const x of [-99.5,-92.5])rearCircle(x,23.5,3.5,.9,graphite,-94.4);
 decal('rear-ext',18.8,3.4,93,39,-93.35,'back');
 decal('rear-av',102,5.4,0,33.65,-93.35,'back');
 decal('rear-ac',15,3.5,-96,36,-93.35,'back');
 // The mains lead disappears into the rear inlet through a ribbed strain relief.
 box(13,8,7,graphite,-96,23.5,-97);
 for(let i=0;i<4;i++)rearCircle(-96,23.5,4.5-.15*i,1.1,graphite,-101-i*1.6);
 return {root,hinge,powerKey,openKey,powerIndicator,pawl,catchRestX:catchX+1.81,pinion,spring,windSpring,ratio,maxLidAngle};
}
