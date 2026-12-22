// Linear-space surface finishes and softbox visibility in model millimetres.
async function loadStudio(T){
 const read=async path=>{
  const response=await delivery.fetch('assets/'+path);
  if(!response.ok)throw new Error('Unable to load '+path);
  return response;
 };
 const loader=delivery.textureLoader(T).setPath('assets/');
 // Supply stable texture objects to the shader compiler while the large maps stream.
 let finish,visibility;
 const lighting=Promise.all([
  read('studio-rig.json?v=13').then(r=>r.json()),read('softbox-ltc.bin').then(r=>r.arrayBuffer()),
  loader.loadAsync('contact-proximity.webp'),loader.loadAsync('return-visibility.webp')
 ]);
 // The 3D renderer is capped at a 1080p pixel budget on every display.
 // This is the original finish's first GPU mip, including its tint channel.
 const maps=Promise.all(['mould-finish-512.webp','studio-visibility.webp?v=13'].map((path,i)=>
  new Promise((resolve,reject)=>{
   const texture=loader.load(path,resolve,undefined,reject);
   if(i===0)finish=texture;else visibility=texture;
  })
 )).then(()=>null,error=>({error}));
 const [rig,table,nearFloor,returns]=await lighting;
 // Three.js r160 area-light lookup tables (Heitz, Dupuy, Hill and Neubelt).
 for(let i=0;i<2;i++){
  const data=new Uint16Array(table,i*32768,16384);
  const map=new T.DataTexture(data,64,64,T.RGBAFormat,T.HalfFloatType);
  map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
  T.UniformsLib['LTC_FLOAT_'+(i+1)]=T.UniformsLib['LTC_HALF_'+(i+1)]=map;
 }
 finish.wrapS=finish.wrapT=T.RepeatWrapping;finish.flipY=false;
 visibility.flipY=false;visibility.generateMipmaps=false;visibility.minFilter=T.LinearFilter;
 nearFloor.flipY=false;
 // The three colour channels store hemispherical, key and strip visibility for each receiver vertex.
 const pixels=document.createElement('canvas');pixels.width=returns.image.width;pixels.height=returns.image.height;
 const ctx=pixels.getContext('2d');ctx.drawImage(returns.image,0,0);
 const returnPixels=ctx.getImageData(0,0,pixels.width,pixels.height).data;returns.dispose();
 return {maps,rig,finish,visibility,nearFloor,returnPixels,pose:{value:0}};
}

function installStudio(T,renderer,scene,studio){
 // Keep print colours linear through the midtones, with a soft shoulder for metal and glass.
 T.ShaderChunk.tonemapping_pars_fragment=T.ShaderChunk.tonemapping_pars_fragment.replace(
  /vec3 CustomToneMapping\s*\([^)]*\)\s*\{[^}]*\}/,
  'vec3 CustomToneMapping(vec3 rgb){rgb*=toneMappingExposure;float peak=max(max(rgb.r,rgb.g),rgb.b);if(peak>.67)rgb*=(.67+.33*(1.-exp(-max(peak-.67,0.)/.33)))/peak;return rgb;}');
 renderer.toneMapping=T.CustomToneMapping;renderer.toneMappingExposure=1.05;
 studio.finish.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 const power=[8.90,4.90],colour=[0xfffaf3,0xf2f5ff];
 studio.floorBounce=1.15;
 studio.emitters=studio.rig.lights.map(([position,target,w,h],i)=>{
  const light=new T.RectAreaLight(colour[i],power[i],w,h);
  light.position.set(...position);light.lookAt(...target);scene.add(light);
  return {
   centre:light.position,normal:new T.Vector3(...target).sub(light.position).normalize(),
   halfWidth:w*.5,halfHeight:h*.5,
   right:new T.Vector3(1,0,0).applyQuaternion(light.quaternion),up:new T.Vector3(0,1,0).applyQuaternion(light.quaternion),
   area:w*h,radiance:power[i]*(.2126*light.color.r+.7152*light.color.g+.0722*light.color.b)
  };
 });
 // Passive white cards, black flags and the seamless sweep supply reflected fill.
 // These are passive surfaces only. Both luminous panels already supply their own LTC reflections.
 const room=new T.Scene();room.background=new T.Color(.080,.082,.087);
 function card(w,h,p,rgb){
  const mat=new T.MeshBasicMaterial({color:new T.Color(...rgb),side:T.DoubleSide});
  const panel=new T.Mesh(new T.PlaneGeometry(w,h),mat);
  panel.position.set(...p);panel.lookAt(0,0,0);room.add(panel);
 }
 card(18,18,[0,-3.8,0],[.33,.325,.32]);
 card(7.1,4.5,[-1.75,1.5,4.7],[.88,.87,.85]);
 card(4.8,2.5,[-2.7,2.3,-4.6],[.64,.65,.67]);
 card(4.1,2.1,[1.2,4.8,-1.8],[.35,.36,.375]);
 card(4.3,5.1,[3.9,.65,1.3],[.009,.010,.012]);
 card(3.4,2.0,[-2,.5,-4.8],[.037,.039,.042]);
 const filter=new T.PMREMGenerator(renderer),env=filter.fromScene(room,.025,.1,24);
 scene.environment=env.texture;filter.dispose();
 room.traverse(part=>{if(part.isMesh){part.geometry.dispose();part.material.dispose()}});
}

// Lookup functions are generated from the exact same projection rectangles as the bake.
function studioLookup(studio,names){
 const functions=names.map(name=>{
  const [x,y,w,h,u0,u1,v0,v1]=studio.rig.tiles[name];
  return `vec3 sample_${name}(vec2 p){
   vec2 uv=clamp((p-vec2(${u0}.,${v0}.))/vec2(${u1-u0}.,${v1-v0}.),vec2(0.),vec2(1.));
   return readStudio((vec2(${x}.,${y}.)+clamp(uv*vec2(${w}.,${h}.),vec2(.5),vec2(${w-.5},${h-.5})))/2048.);
  }`;
 }).join('\n');
 return `uniform sampler2D studioMap;uniform float lidPose;
 vec2 poseOffset(float n){return .5*vec2(mod(n,2.),floor(n*.5));}
 vec3 readStudio(vec2 uv){
  float t=clamp(lidPose,0.,1.)*3.,a=floor(t);
  return mix(texture2D(studioMap,uv+poseOffset(a)).rgb,
             texture2D(studioMap,uv+poseOffset(min(3.,a+1.))).rgb,fract(t));
 }
 ${functions}`;
}

function finishHardware(T,hw,studio){
 const cache=new Map(),occurrences=new Map();
 // Projection works on broad faces; the narrow vertical mould returns need their own ray samples.
 function attachReturnLighting(part){
  const number=occurrences.get(part.name)||0;
  occurrences.set(part.name,number+1);
  const entry=studio.rig.local[part.name+'#'+number];
  if(!entry)return false;
  const [count,start]=entry,geometry=part.geometry;
  if(count!==geometry.attributes.position.count)return false;
  const stride=studio.rig.localRows*512;
  for(const [channel,name] of ['returnAmbient','returnKey','returnStrip'].entries()){
   const values=new Uint8Array(count*4);
   for(let pose=0;pose<4;pose++){
    let read=(pose*stride+start)*4+channel;
    for(let i=0;i<count;i++,read+=4)values[i*4+pose]=studio.returnPixels[read];
   }
   geometry.setAttribute(name,new T.BufferAttribute(values,4,true));
  }
  return true;
 }
 const movable=studioLookup(studio,['lidTop','lidBottom']);
 const fixed=studioLookup(studio,['top','front','back','right','left','ground']);
 const lidLight=`vec2 radial=studioP.xz-vec2(0.,-2.);
  float rim=smoothstep(76.,80.,length(radial));
  vec2 uv=studioP.xz-rim*normalize(radial+vec2(.00001))*1.9;
  vec3 incident=mix(sample_lidBottom(uv),sample_lidTop(uv),smoothstep(-.63,.07,studioN.y));`;
 const bodyLight=`float steep=1.-smoothstep(.12,.65,abs(studioN.y));
  vec3 incident=sample_top(studioP.xz-studioN.xz*steep*1.25);
  if(abs(studioP.z)>84. && abs(studioN.z)>.12){
   vec3 wall=studioP.z>0.?sample_front(studioP.xy):sample_back(studioP.xy);
   incident=mix(incident,wall,smoothstep(.12,.87,abs(studioN.z))*smoothstep(84.,88.,abs(studioP.z)));
  }
  if(abs(studioP.x)>123. && abs(studioN.x)>.12){
   vec3 wall=studioP.x>0.?sample_right(studioP.zy):sample_left(studioP.zy);
   incident=mix(incident,wall,smoothstep(.12,.87,abs(studioN.x))*smoothstep(123.,128.,abs(studioP.x)));
  }
  if(studioP.y<13. && studioN.y<.25){
   vec3 ground=sample_ground(studioP.xz);
   float bounce=.16+.84*dot(ground,vec3(.29,.52,.19));
   incident.r*=mix(1.,bounce,(1.-smoothstep(3.,13.,studioP.y))*(1.-smoothstep(-.65,.25,studioN.y)));
  }`;
 const rotate='vec3 turnX(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);}';
 hw.root.traverse(part=>{
  if(!part.isMesh)return;
  let node=part;while(node&&node!==hw.hinge)node=node.parent;
  const lid=node===hw.hinge,original=part.material;
  const local=attachReturnLighting(part);
  const key=original.uuid+(lid?'L':'F')+(local?'return':'');
  if(cache.has(key)){part.material=cache.get(key);return}
  const mat=original.clone(),grain=original.userData.finish,isKeycap=!!original.userData.keycap;
  const isLabel=!!original.userData.silverLabel,isLamp=!!original.userData.powerLight;
  const letters=!!original.userData.tabletLetters;
  mat.dithering=true;
  mat.customProgramCacheKey=()=>'studio-13-'+(local?'return':'')+(lid?'lid':'case')+(grain?'grain':'smooth')+(isKeycap?'key':'')+(isLabel?'foil':'')+(isLamp?'lamp':'')+(letters?'letters':'');
  mat.onBeforeCompile=shader=>{
   shader.uniforms.studioMap={value:studio.visibility};shader.uniforms.lidPose=studio.pose;
   shader.uniforms.finishMap={value:studio.finish};
   shader.uniforms.finishStrength={value:new T.Vector3(...(grain||[0,0,0]))};
   const vary='varying vec3 studioP,studioN;';
   const pivot='vec3(0.,42.6,-74.)',angle='lidPose*.994837674';
   const localVary=local?'varying vec3 returnAccess;':'';
   shader.vertexShader=localVary+(local?'attribute vec4 returnAmbient,returnKey,returnStrip;':'')+vary+'uniform float lidPose;'+rotate+'\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    studioP=(modelMatrix*vec4(transformed,1.)).xyz;
    studioN=inverseTransformDirection(transformedNormal,viewMatrix);
    ${local?`vec4 poseWeights=max(vec4(0.),1.-abs(clamp(lidPose,0.,1.)*3.-vec4(0.,1.,2.,3.)));
    returnAccess=vec3(dot(returnAmbient,poseWeights),dot(returnKey,poseWeights),dot(returnStrip,poseWeights));`:''}
    ${lid?`studioP=turnX(studioP-${pivot},${angle})+${pivot};studioN=turnX(studioN,${angle});`:''}`);
   shader.fragmentShader=localVary+vary+rotate+'\n'+(lid?movable:fixed)+
    '\nuniform sampler2D finishMap;uniform vec3 finishStrength;\n'+shader.fragmentShader;
   const finish=`vec3 weights=pow(abs(normalize(studioN)),vec3(6.));weights/=max(dot(weights,vec3(1.)),.001);
    vec3 p=studioP/33.;
    vec4 yz=texture2D(finishMap,p.zy+vec2(.24,.71)),xz=texture2D(finishMap,p.xz),xy=texture2D(finishMap,p.xy+vec2(.62,.17));
    vec4 finish=weights.x*yz+weights.y*xz+weights.z*xy;
    diffuseColor.rgb*=1.+(finish.a-.7059)*finishStrength.z;
    vec2 gx=yz.rg*2.-1.,gy=xz.rg*2.-1.,gz=xy.rg*2.-1.;
    vec3 grainSlope=weights.x*vec3(0.,gx.y,gx.x)+weights.y*vec3(gy.x,0.,gy.y)+weights.z*vec3(gz.x,gz.y,0.);
    grainSlope-=normalize(studioN)*dot(normalize(studioN),grainSlope);`;
   const capLight=`vec2 capCentre=studioP.x>0.?vec2(98.5,63.):(studioP.z>43.?vec2(-98.,62.5):vec2(-106.,25.2));
    vec2 capOffset=studioP.xz-capCentre;
    vec3 incident=sample_top(capCentre+capOffset*.944);`;
   const returnLight=local?`
    float returnWeight=1.-smoothstep(.22,.88,studioN.y);
    if(studioP.z>84.)returnWeight*=1.-smoothstep(.55,.97,abs(studioN.z));
    incident=mix(incident,returnAccess,returnWeight);`:'';
   // One die-cut surface. The print mask changes both reflectance and gloss.
   const labelPrint=`float printed=texture2D(map,vMapUv).a;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.170,.168,.163),printed);`;
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',(isLabel?labelPrint:'#include <map_fragment>')+'\n'+(grain?finish:'')+(lid?lidLight:(isKeycap?capLight:bodyLight))+returnLight);
   if(isLabel){
    shader.fragmentShader=shader.fragmentShader
     .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.42,printed);')
     .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.22,printed);');
   }
   if(letters){
    // Restrict the mould detail to the three lines of text inside the embossed border.
    const detail=`vec2 edgeMM=min(vAlphaMapUv,1.-vAlphaMapUv)*vec2(44.,9.);
     float glyph=smoothstep(.44,.78,min(edgeMM.x,edgeMM.y));`;
    shader.fragmentShader=shader.fragmentShader
     .replace('#include <alphamap_fragment>',detail+'\n#include <alphamap_fragment>')
     .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor-=.055*glyph;');
   }
   if(isLamp){
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
     vec2 lampUV=(studioP.xz-vec2(-98.,87.26))/vec2(1.18,3.40);
     float core=exp(-dot(lampUV,lampUV)*1.12);
     float rim=smoothstep(.70,1.04,max(abs(lampUV.x),abs(lampUV.y)));
     totalEmissiveRadiance*=(.70+.30*core)*(1.-.46*rim);`);
   }
   if(grain){
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(finish.b-.54)*finishStrength.y,.13,.92);');
    const direction=lid?`turnX(grainSlope,-${angle})`:'grainSlope';
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     normal=normalize(normal-mat3(viewMatrix)*${direction}*finishStrength.x);`);
   }
   if(letters){
    const glyphNormals=T.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;',
     'mapN.xy *= normalScale*(1.+.34*glyph);');
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',glyphNormals);
   }
   const lights=T.ShaderChunk.lights_fragment_begin.replace('rectAreaLight = rectAreaLights[ i ];',
    'rectAreaLight = rectAreaLights[ i ];\nrectAreaLight.color *= (UNROLLED_LOOP_INDEX==0 ? incident.g : incident.b);');
   shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',lights);
   shader.fragmentShader=shader.fragmentShader.replace('#include <aomap_fragment>',`#include <aomap_fragment>
    float roomAccess=clamp(incident.r,0.,1.);
    reflectedLight.indirectDiffuse*=mix(.065,1.,pow(roomAccess,1.55));
    ${letters?'reflectedLight.indirectDiffuse*=1.-.12*glyph;':''}
    reflectedLight.indirectSpecular*=mix(.015,1.,pow(roomAccess,.80+.44*roughnessFactor));`);
  };
  cache.set(key,mat);part.material=mat;
 });
 studio.returnPixels=null;
}

function studioFloor(T,scene,studio){
 const [, , , ,x0,x1,z0,z1]=studio.rig.tiles.ground;
 const emitters=studio.emitters;
 const mat=new T.ShaderMaterial({
  uniforms:{studioMap:{value:studio.visibility},lidPose:studio.pose,contactMap:{value:studio.nearFloor},floorBounce:{value:studio.floorBounce},
   centres:{value:emitters.map(e=>e.centre)},facing:{value:emitters.map(e=>e.normal)},
   lamps:{value:emitters.map(e=>new T.Vector2(e.area,e.radiance))}},
  vertexShader:'varying vec2 floorXZ;void main(){vec4 p=modelMatrix*vec4(position,1.);floorXZ=p.xz;gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader:studioLookup(studio,['ground'])+`
   varying vec2 floorXZ;uniform sampler2D contactMap;uniform float floorBounce;
   uniform vec3 centres[2],facing[2];uniform vec2 lamps[2];
   float floorLight(vec3 p,vec3 centre,vec3 direction,vec2 lamp){
    vec3 delta=centre-p;float distanceSq=dot(delta,delta);
    vec3 toward=delta*inversesqrt(distanceSq);
    return lamp.y*lamp.x*toward.y*max(0.,dot(-toward,direction))/(distanceSq+lamp.x*.31831);
   }
   void main(){
    vec3 visible=sample_ground(floorXZ);
    vec3 p=vec3(floorXZ.x,0.,floorXZ.y);
    float key=floorLight(p,centres[0],facing[0],lamps[0]);
    float fill=floorLight(p,centres[1],facing[1],lamps[1]);
    vec2 groundUV=(floorXZ-vec2(${x0}.,${z0}.))/vec2(${x1-x0}.,${z1-z0}.);
    float nearBlock=texture2D(contactMap,groundUV).r;
    float bounce=visible.r*(1.-.84*nearBlock);
    float exposure=(floorBounce*bounce+key*visible.g+fill*visible.b)/(floorBounce+key+fill);
    // Convert the lost linear irradiance to display opacity on the white sweep.
    float density=(1.-pow(max(exposure,.002),.46))*smoothstep(.018,.37,1.-exposure);
    vec2 margin=min(floorXZ-vec2(${x0}.,${z0}.),vec2(${x1}.,${z1}.)-floorXZ);
    float falloff=smoothstep(0.,75.,min(margin.x,margin.y));
    gl_FragColor=vec4(vec3(.059,.055,.052),density*falloff);
   }`,transparent:true,depthWrite:false,toneMapped:false
 });
 const floor=new T.Mesh(new T.PlaneGeometry(x1-x0,z1-z0),mat);
 floor.rotation.x=-Math.PI/2;floor.position.set((x0+x1)/2,.02,(z0+z1)/2);
 floor.renderOrder=-2;scene.add(floor);return floor;
}

// Install once after finishHardware(), before any renderer.compile* calls.
// updateVents(cam) runs after cam.updateMatrixWorld(), before renderer.render().
function batchVentRows(T, hw, renderer) {
  const skip = () => {};
  if (!renderer.capabilities.isWebGL2 || T.REVISION!=='160' || !hw.finGeometry) return skip;
  const fins = hw.root.children.filter(m => m.geometry === hw.finGeometry);
  const shell = fins[0]?.material;
  // Preserve traversal order for baked lighting, hidden meshes and raycasting.
  // Only the 70 stationary, identical, translation-only parts are supported.
  const rows = [-1, 1].map(sign => fins.filter(m => sign*m.position.x > 0));
  if (rows.some(r => r.length !== 35) || hw.finGeometry.attributes.returnAmbient ||
      fins.some(m => !m.visible || m.material !== shell || m.quaternion.w !== 1 ||
        m.scale.x !== 1 || m.scale.y !== 1 || m.scale.z !== 1)) return skip;

  // A regular Mesh with instanced attributes does not add USE_INSTANCING
  // to the program cache key in r160. Patch every user of the same studio key.
  const key = shell.customProgramCacheKey(), materials = new Set();
  hw.root.traverse(m => {
    if (m.isMesh && m.material.customProgramCacheKey() === key) materials.add(m.material);
  });
  // All variants sharing the patched sources must also share the same key.
  for (const mat of materials) {
    mat.customProgramCacheKey = () => key + '-vent-rows';
    const compile = mat.onBeforeCompile;
    mat.onBeforeCompile = function(shader, renderer) {
      compile.call(this, shader, renderer);
      const project = T.ShaderChunk.project_vertex.replace('modelViewMatrix', 'rowMV');
      // Non-instanced draws and the first slat use the usual uniform matrices.
      shader.vertexShader = 'attribute vec3 ventWorld,ventEye;\n' + shader.vertexShader
        .replace('#include <project_vertex>', `
          mat4 rowMV = modelViewMatrix, rowModel = modelMatrix;
          if (gl_InstanceID != 0) {
            rowMV[3].xyz = ventEye;
            rowModel[3].xyz = ventWorld;
          }
          ${project}`)
        .replace('studioP=(modelMatrix*', 'studioP=(rowModel*');
    };
  }

  // Each row reuses the original vertex arrays. The source meshes remain
  // in the hierarchy, so the existing hardware raycast sees each real slat.
  hw.root.updateWorldMatrix(true, true);
  const buffers = rows.map(row => {
    const g = new T.InstancedBufferGeometry(), base = hw.finGeometry;
    for (const [name, attr] of Object.entries(base.attributes)) g.setAttribute(name, attr);
    g.setIndex(base.index);
    g.instanceCount = row.length;
    const world = new T.InstancedBufferAttribute(new Float32Array(row.length*3), 3);
    const eye = new T.InstancedBufferAttribute(new Float32Array(row.length*3), 3);
    eye.setUsage(T.DynamicDrawUsage);
    g.setAttribute('ventWorld', world);
    g.setAttribute('ventEye', eye);
    const xyz = new T.Vector3();
    base.computeBoundingBox();
    g.boundingBox = new T.Box3();
    row.forEach((m,i) => {
      xyz.setFromMatrixPosition(m.matrixWorld);
      world.setXYZ(i, xyz.x, xyz.y, xyz.z);
      xyz.subVectors(m.position, row[0].position);
      g.boundingBox.union(base.boundingBox.clone().translate(xyz));
      if (i) m.visible = false;
    });
    g.boundingSphere = g.boundingBox.getBoundingSphere(new T.Sphere());
    row[0].geometry = g;
    return {row, eye};
  });
  const previous = new T.Matrix4(), mv = new T.Matrix4();
  return function updateVents(camera) {
    const view = camera.matrixWorldInverse;
    if (previous.equals(view)) return;
    previous.copy(view);
    for (const {row, eye} of buffers) {
      // Match Object3D.modelViewMatrix before rounding to Float32. Adding
      // offsets to a pre-rounded eye-space origin changes edge pixels.
      for (let i = 0; i < row.length; i++) {
        const e = mv.multiplyMatrices(view, row[i].matrixWorld).elements;
        eye.setXYZ(i, e[12], e[13], e[14]);
      }
      eye.needsUpdate = true;
    }
  };
}
