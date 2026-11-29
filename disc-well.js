/* One continuous moulded surface for the PS1 disc well and the low rear cradle.
   Coordinates share the hinge model's millimetre scale. +Z faces the player. */
function buildDiscWell(T) {
 const radius=84.45,centreZ=-2,slotX=56,slotZ=-61.7;
 const pos=[],faces=[],indexByPoint=new Map(),wallNormals=new Map(),clippedTop=new Set();
 const fillet=T.MathUtils.smoothstep;
 function vertex(x,y,z) {
  const key=[x,y,z].map(n=>Math.round(n*10000)).join(',');
  if(indexByPoint.has(key))return indexByPoint.get(key);
  const index=pos.length/3;pos.push(x,y,z);indexByPoint.set(key,index);return index;
 }
 // Monotone cubic interpolation keeps the rounded lip smooth under grazing light.
 const profile=[[0,29],[68.8,29],[71.2,29.2],[73.5,30.15],[74.9,31.8],[78.7,40.7],[79.75,42.0],[81,42.54],[82.2,42.6],[84.45,42.6]];
 function radialHeight(r) {
  if(r>=radius)return 42.6;
  for(let i=1;i<profile.length;i++){
   const [ra,ha]=profile[i-1],[rb,hb]=profile[i];
   if(r>rb)continue;
   const slope=(j)=>{
    if(j<=0||j>=profile.length-1)return 0;
    const [lx,ly]=profile[j-1],[x,y]=profile[j],[rx,ry]=profile[j+1];
    const left=(y-ly)/(x-lx),right=(ry-y)/(rx-x);
    return left*right>0 ? 2*left*right/(left+right) : 0;
   };
   const t=(r-ra)/(rb-ra),m=slope(i-1)*(rb-ra),n=slope(i)*(rb-ra);
   return ha+(hb-ha)*t*t*(3-2*t)+m*t*(1-t)*(1-t)-n*t*t*(1-t);
  }
  return 29;
 }
 const outline=discTrayOutlines(T).outer;
 function height(x,z) {
  const dz=z-centreZ,r=Math.hypot(x,dz);
  // This is only the lower bowl. The pickup deck above it is a separate
  // constant-height moulding, with no height-field interpolation at all.
  const frontStep=.72*fillet(z,41.8,43.7)*(1-fillet(r,68,72));
  const arc=fillet(dz/Math.max(1,r),-.76,-.62);
  const backSector=1-fillet(Math.abs(x),57,66);
  let rim=(radialHeight(r)-29)*arc*(1-backSector*fillet(-z,46,57));
  if(r>68&&insideTrayLoop(outline,x,z))rim=0;
  const base=29+rim-frontStep;
  const shift=z+74,channel=41.85-Math.sqrt(Math.max(0,19.65**2-shift**2));
  const behind=fillet(-shift,.9,3.5)*(1-fillet(Math.abs(x),62.1,64.6));
  return T.MathUtils.lerp(base,Math.min(base,channel),behind);
 }
 function top(x,z){return vertex(x,height(x,z),z)}
 function quad(a,b,c,d){if(a!==c&&a!==b&&b!==c)faces.push(a,c,b);if(a!==c&&c!==d&&a!==d)faces.push(a,d,c)}
 const cutLeft=35,cutRight=64.8,cutBack=-88.5,cutFront=-51.5;
 const rows=new Set([cutBack,cutFront,centreZ,-90.4,centreZ+radius]);
 for(let z=-90;z<centreZ+radius;z+=1.25)rows.add(z);
 for(let z=41.75;z<44;z+=.25)rows.add(z);
 const elev=Array.from(rows).sort((a,b)=>a-b);
 let last=null;
 const counts=[76,12,20],leftIndices=counts[0],rightIndices=counts[0]+counts[1];
 for(let j=0;j<elev.length;j++){
  const z=elev[j],dz=z-centreZ;
  const chord=Math.sqrt(Math.max(0,radius*radius-dz*dz));
  const half=dz<0?Math.max(65.4,chord):chord;
  const frontScale=dz>0?half/radius:1;
  const xs=[-half,cutLeft*frontScale,cutRight*frontScale,half],row=[];
  for(let k=0;k<3;k++)for(let i=0;i<counts[k];i++){
   row.push(top(T.MathUtils.lerp(xs[k],xs[k+1],i/counts[k]),z));
  }
  row.push(top(half,z));
  if(last)for(let i=0;i<row.length-1;i++){
   if(elev[j-1]>=cutBack&&z<=cutFront&&i>=leftIndices&&i<rightIndices)continue;
   quad(last[i],last[i+1],row[i+1],row[i]);
  }
  last=row;
 }
 // The patch boundary has exactly the same vertices as the rest of the pan.
 const patch=[];
 for(let i=0;i<counts[1];i++)patch.push([cutLeft+(cutRight-cutLeft)*i/counts[1],cutBack]);
 const innerRows=elev.filter(z=>z>cutBack&&z<cutFront);
 for(const z of [cutBack,...innerRows])patch.push([cutRight,z]);
 for(let i=0;i<counts[1];i++)patch.push([cutRight-(cutRight-cutLeft)*i/counts[1],cutFront]);
 for(const z of [cutFront,...innerRows.slice().reverse()])patch.push([cutLeft,z]);
 function roundedBoundary(dx,dz,w,d,r) {
  let lo=0,hi=2;
  for(let i=0;i<22;i++){
   const t=(lo+hi)/2,a=Math.abs(dx*t)-(w/2-r),b=Math.abs(dz*t)-(d/2-r);
   const sdf=Math.hypot(Math.max(0,a),Math.max(0,b))+Math.min(Math.max(a,b),0)-r;
   if(sdf>0)hi=t;else lo=t;
  }
  return [slotX+dx*(lo+hi)/2,slotZ+dz*(lo+hi)/2];
 }
 // The outer moulding opens into a broad stepped bay on the left of the
 // toothed arm. Only the second aperture, in its floor, follows the gear sweep.
 const mouthX=50.35,mouthZ=-67.45;
 const dirs=patch.map(([x,z])=>[x-mouthX,z-mouthZ]);
 function boundary(cx,cz,w,d,r){
  return dirs.map(([dx,dz])=>{
   const [x,z]=roundedBoundary(dx,dz,w,d,r);
   return [x-slotX+cx,z-slotZ+cz];
  });
 }
 let previous=patch.map(([x,z])=>top(x,z));
 function addRing(coords,elevation){
  const ring=coords.map(([x,z])=>vertex(x,elevation(x,z),z));
  for(let j=0;j<ring.length;j++){const n=(j+1)%ring.length;quad(previous[j],previous[n],ring[n],ring[j]);}
  previous=ring;
 }
 function transition(start,end,n,elevation){
  for(let i=1;i<=n;i++){
   const t=i/n;
   addRing(start.map(([x,z],j)=>[x+(end[j][0]-x)*t,z+(end[j][1]-z)*t]),elevation);
  }
 }
 const upper=boundary(mouthX,mouthZ,26.0,29.65,2.35);
 transition(patch,upper,14,height);
 const floorY=(x,z)=>Math.min(26.85,height(x,z)-.58);
 for(const [inset,depth] of [[.35,.06],[.62,.26],[.78,.55],[.9,.92]]){
  addRing(boundary(mouthX,mouthZ,26-2*inset,29.65-2*inset,2.35-inset*.48),
   (x,z)=>Math.max(floorY(x,z),height(x,z)-depth));
 }
 const lower=boundary(mouthX,mouthZ,23.35,27.0,1.55);
 addRing(lower,(x,z)=>Math.min(height(x,z)-.96,floorY(x,z)+.4));
 const flat=boundary(mouthX,mouthZ,22.6,26.2,1.3);addRing(flat,floorY);
 const throat=boundary(56.92,-67.60,9.05,25.05,.62);
 transition(flat,throat,9,floorY);
 addRing(boundary(56.92,-67.60,8.85,24.85,.53),(x,z)=>floorY(x,z)-.35);
 addRing(boundary(56.92,-67.60,8.80,24.8,.52),(x,z)=>floorY(x,z)-2.25);
 // Cut the actual openings in the moulding. The drive carrier seats on the
 // lip around its aperture. The front latch opens into a triangular well.
 function cutOpening(coords,depth) {
  const outline=coords.map(([x,z])=>new T.Vector2(x,z));
  const clips=T.ShapeUtils.triangulateShape(outline,[]).map(t=>{
   const points=t.map(i=>outline[i]);
   return {points,minX:Math.min(...points.map(p=>p.x)),maxX:Math.max(...points.map(p=>p.x)),
    minZ:Math.min(...points.map(p=>p.y)),maxZ:Math.max(...points.map(p=>p.y))};
  });
  const xmin=Math.min(...coords.map(p=>p[0])),xmax=Math.max(...coords.map(p=>p[0]));
  const zmin=Math.min(...coords.map(p=>p[1])),zmax=Math.max(...coords.map(p=>p[1]));
  const triangles=faces.splice(0);
  function point(i){
   const p=new T.Vector2(pos[3*i],pos[3*i+2]);p.level=pos[3*i+1];return p;
  }
  const edgeVertices=new Set();
  function split(poly,a,b,sign){
   const inside=[],outside=[],edge=b.clone().sub(a);
   for(let i=0;i<poly.length;i++){
    const u=poly[i],v=poly[(i+1)%poly.length];
    const ru=(edge.x*(u.y-a.y)-edge.y*(u.x-a.x))*sign;
    const rv=(edge.x*(v.y-a.y)-edge.y*(v.x-a.x))*sign;
    (ru>=0?inside:outside).push(u);
    if((ru>0&&rv<0)||(ru<0&&rv>0)){
     const t=ru/(ru-rv),meet=u.clone().lerp(v,t);meet.level=T.MathUtils.lerp(u.level,v.level,t);inside.push(meet);outside.push(meet);
    }
   }
   return [inside,outside];
  }
  for(let i=0;i<triangles.length;i+=3){
   const ids=triangles.slice(i,i+3);
   if(ids.every(v=>pos[v*3]<xmin)||ids.every(v=>pos[v*3]>xmax)||ids.every(v=>pos[v*3+2]<zmin)||ids.every(v=>pos[v*3+2]>zmax)){faces.push(...ids);continue}
   const triangle=ids.map(point),minX=Math.min(...triangle.map(p=>p.x)),maxX=Math.max(...triangle.map(p=>p.x));
   const minZ=Math.min(...triangle.map(p=>p.y)),maxZ=Math.max(...triangle.map(p=>p.y));
   let pieces=[triangle];
   for(const bounds of clips){
    if(maxX<=bounds.minX||minX>=bounds.maxX||maxZ<=bounds.minZ||minZ>=bounds.maxZ)continue;
    const clip=bounds.points;
    const kept=[],sign=clip[1].clone().sub(clip[0]).cross(clip[2].clone().sub(clip[0]))>=0?1:-1;
    for(let poly of pieces)for(let k=0;k<3&&poly.length>=3;k++){
     const [inner,outer]=split(poly,clip[k],clip[(k+1)%3],sign);
     if(outer.length>=3)kept.push(outer);
     poly=inner;
    }
    pieces=kept;
   }
   for(const poly of pieces){
    const border=poly.map(v=>vertex(v.x,v.level,v.y));
    for(const v of border){edgeVertices.add(v);clippedTop.add(v)}
    for(let j=1;j+1<border.length;j++)if(border[0]!==border[j]&&border[j]!==border[j+1]&&border[j+1]!==border[0])faces.push(border[0],border[j],border[j+1]);
   }
  }
  // Stitch the wall to the actual clipped triangles. An independently sampled
  // curve leaves slivers at the latch where the top is steeply inclined.
  const sign=T.ShapeUtils.isClockWise(outline)?-1:1;
  for(let i=0;i<outline.length;i++){
   const a=outline[i],b=outline[(i+1)%outline.length],dx=b.x-a.x,dz=b.y-a.y;
   const length2=dx*dx+dz*dz;
   if(length2<1e-12)continue;
   const section=[];
   for(const id of edgeVertices){
    const x=pos[id*3]-a.x,z=pos[id*3+2]-a.y,t=(x*dx+z*dz)/length2;
    if(t<-.00001||t>1.00001||Math.abs(x*dz-z*dx)/Math.sqrt(length2)>.00012)continue;
    section.push([t,id]);
   }
   section.sort((u,v)=>u[0]-v[0]);
   for(let j=0;j<section.length-1;j++){
    if(section[j+1][0]-section[j][0]<.000001)continue;
    const u=section[j][1],v=section[j+1][1];
    // Duplicate the vertices at this crease: the bowl and the vertical cut
    // share positions, but the cut has one plane normal along its whole side.
    function wallVertex(id,drop){
     const index=pos.length/3;
     pos.push(pos[3*id],pos[3*id+1]-drop,pos[3*id+2]);
     wallNormals.set(index,[-sign*dz/Math.sqrt(length2),0,sign*dx/Math.sqrt(length2)]);
     return index;
    }
    const ut=wallVertex(u,0),vt=wallVertex(v,0),ub=wallVertex(u,depth),vb=wallVertex(v,depth);
    if(sign>0)faces.push(ut,vb,vt,ut,ub,vb);else faces.push(ut,vt,vb,ut,vb,ub);
   }
  }
 }
 cutOpening([[60.7,38.8],[71.4,39.0],[71.4,41.5],[65.1,52.7],[62.0,51.6]],3.1);
 cutOpening(discTrayOutlines(T).aperture.map(p=>[p.x,p.y]),2.2);
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(faces);geo.computeVertexNormals();
 const normals=geo.attributes.normal,epsilon=.025;
 for(let i=0;i<pos.length/3;i++){
  const x=pos[3*i],y=pos[3*i+1],z=pos[3*i+2];
  if(wallNormals.has(i)){const n=wallNormals.get(i);normals.setXYZ(i,n[0],n[1],n[2]);continue;}
  if(z<1||z>55||(!clippedTop.has(i)&&Math.abs(y-height(x,z))>.001))continue;
  const dx=(height(x+epsilon,z)-height(x-epsilon,z))/(2*epsilon);
  const dz=(height(x,z+epsilon)-height(x,z-epsilon))/(2*epsilon);
  const length=Math.hypot(dx,1,dz);normals.setXYZ(i,-dx/length,1/length,-dz/length);
 }
 geo.userData.height=height;return geo;
}

function insideTrayLoop(points,x,z){
 let inside=false;
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  const a=points[i],b=points[j];
  if((a.y>z)!==(b.y>z)&&x<(b.x-a.x)*(z-a.y)/(b.y-a.y)+a.x)inside=!inside;
 }
 return inside;
}

function offsetTrayLoop(T,points,distance){
 const orientation=Math.sign(T.ShapeUtils.area(points));
 return points.map((point,i)=>{
  const prev=points[(i+points.length-1)%points.length],next=points[(i+1)%points.length];
  const a=point.clone().sub(prev).normalize(),b=next.clone().sub(point).normalize();
  const na=new T.Vector2(a.y,-a.x).multiplyScalar(orientation);
  const nb=new T.Vector2(b.y,-b.x).multiplyScalar(orientation);
  const outward=na.clone().add(nb).normalize();
  return point.clone().addScaledVector(outward,distance/Math.max(.35,outward.dot(na)));
 });
}
function discTrayOutlines(T){
 // Trace one side of the photographed moulding and reflect it about the spindle.
 // X is left/right and the second coordinate is Z, positive towards the player.
 const half=new T.Path();half.moveTo(0,-72.5);half.lineTo(39.65,-72.5);
 half.quadraticCurveTo(40.65,-72.5,40.65,-71.45);half.lineTo(40.65,-66.35);
 half.quadraticCurveTo(40.65,-65.30,41.75,-64.98);
 half.bezierCurveTo(45.65,-64.00,48.30,-59.0,48.94,-55.65);
 half.quadraticCurveTo(49.1,-54.60,50.4,-54.35);
 half.quadraticCurveTo(51.4,-54.1,51.65,-52.85);half.lineTo(52.3,-49.9);
 half.bezierCurveTo(64.2,-40.3,72.0,-18.5,72.0,4.65);
 half.quadraticCurveTo(72.0,10.3,67.25,10.65);half.lineTo(37.15,10.65);
 half.bezierCurveTo(34.00,10.65,32.45,11.35,31.05,14.2);
 half.bezierCurveTo(25.8,26.1,14.8,33.2,0,33.2);
 const right=half.getPoints(20);
 const outer=[...right,...right.slice(1,-1).reverse().map(p=>new T.Vector2(-p.x,p.y))];
 // The recess and the installed optical housing share this tracing. The housing
 // has a small, uniform fitting clearance instead of overhanging the side rail.
 const corners=[[-55.8,-22.6],[-55.8,-38.75],[-53.6,-43.3],[-49.6,-47.7],
  [-49.2,-52.7],[-42.75,-61.85],[-20.0,-61.85],[-9.25,-53.9],[-6.7,-53.32],
  [-4.3,-53.95],[4.45,-62.5],[10.45,-62.5],[27.65,-48.1],
  [28.9,-45.75],[29.1,-10.2],[13.45,5.25],[11.8,10.2],[7.45,13.35],
  [-25.9,13.65],[-40.9,-2.55],[-43.0,-6.8]];
 const pts=corners.map(([x,z])=>new T.Vector2(x,z)),path=new T.Path();
 pts.forEach((p,i)=>{
  const prev=pts[(i+pts.length-1)%pts.length],next=pts[(i+1)%pts.length];
  const r=Math.min(1.23,p.distanceTo(prev)*.33,p.distanceTo(next)*.33);
  const a=p.clone().lerp(prev,r/p.distanceTo(prev)),b=p.clone().lerp(next,r/p.distanceTo(next));
  if(i===0)path.moveTo(a.x,a.y);else path.lineTo(a.x,a.y);
  path.quadraticCurveTo(p.x,p.y,b.x,b.y);
 });
 path.closePath();const aperture=path.getPoints(5);aperture.pop();
 return {outer,aperture};
}

function buildPickupDeck(T,loops){
 const pos=[],norm=[],faces=[];
 function vertex(p,y,n){const i=pos.length/3;pos.push(p.x,y,p.y);norm.push(n.x,n.y,n.z);return i;}
 const up=new T.Vector3(0,1,0);
 const dishes=[[-49.4,-2.8,2.48],[49.4,-2.8,2.48],[-49.8,-7.3,.73],[17.7,7.9,.72],[43.35,-56.7,2.7]];
 const dishLoops=dishes.map(([x,z,r])=>Array.from({length:56},(_,i)=>{
  const a=i*Math.PI*2/56;return new T.Vector2(x+r*Math.cos(a),z+r*Math.sin(a));
 }));
 const holes=[loops.aperture,...dishLoops],boundary=loops.outer;
 const all=[...boundary,...holes.flat()];for(const p of all)vertex(p,34.15,up);
 for(const [a,b,c] of T.ShapeUtils.triangulateShape(boundary,holes))faces.push(a,c,b);
 // The cap has one exact Y coordinate and one normal. Only the moulded return
 // changes direction, starting tangent to the cap before turning down.
 function returnRings(loop,bands,inner){
  const sign=Math.sign(T.ShapeUtils.area(loop));let prior;
  for(const [distance,y,horizontal,vertical] of bands){
   const ring=offsetTrayLoop(T,loop,distance).map((point,i)=>{
    const tangent=loop[(i+1)%loop.length].clone().sub(loop[(i+loop.length-1)%loop.length]).normalize();
    const side=sign*(inner?-1:1);
    const n=new T.Vector3(side*tangent.y*horizontal,vertical,-side*tangent.x*horizontal).normalize();
    return vertex(point,y,n);
   });
   if(prior)for(let i=0;i<ring.length;i++){
    const j=(i+1)%ring.length;
    if((sign>0)!==inner)faces.push(prior[i],ring[j],ring[i],prior[i],prior[j],ring[j]);
    else faces.push(prior[i],ring[i],ring[j],prior[i],ring[j],prior[j]);
   }
   prior=ring;
  }
  return prior;
 }
 returnRings(boundary,[[0,34.15,0,1],[.48,34.09,.26,.97],[.91,33.9,.50,.866],
  [1.29,33.6,.71,.71],[1.57,33.2,.87,.50],[1.74,32.75,.96,.27],
  [1.81,32.26,1,.05],[1.90,29.0,1,.03],[1.91,28.55,1,0]],false);
 returnRings(loops.aperture,[[0,34.15,0,1],[-.18,34.1,.47,.88],[-.32,33.88,.95,.3],
  [-.35,33.70,1,0],[-.35,29.05,1,0],[-.35,28.45,1,0]],true);
 dishLoops.forEach((loop,i)=>{
  const radius=dishes[i][2],depth=radius>1?.52:.17;
  const last=returnRings(loop,[[0,34.15,0,1],[-radius*.12,34.15-depth*.14,.43,.90],
   [-radius*.31,34.15-depth*.64,.41,.91],[-radius*.65,34.15-depth,.05,1]],true);
  const centre=vertex(new T.Vector2(dishes[i][0],dishes[i][1]),34.15-depth,up);
  for(let j=0;j<last.length;j++)faces.push(last[j],centre,last[(j+1)%last.length]);
 });
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
 geo.setIndex(faces);return geo;
}
