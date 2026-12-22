/* All executable code is part of the HTML. Only failed media can reach the
   read-only mirror, pinned to an approved snapshot of this site's own assets. */
const delivery = (() => {
  const {base,files,checks}=window.portfolioAssets;
  const here=new URL('.',location.href).href;
  const saved=new Map(),repairs=new WeakMap();
  function key(url){
    if(!url)return '';
    const full=new URL(url,here).href.split(/[?#]/)[0];
    const path=full.startsWith(here)?full.slice(here.length):'';
    return Object.prototype.hasOwnProperty.call(files,path)?path:'';
  }
  function mirror(url){
    const path=key(url);
    return path ? base+path : '';
  }
  function source(url){return saved.get(key(url)) || url}
  async function timed(job,ms=9000){
    let timer;
    try{
      return await Promise.race([job,new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(new Error('Asset did not finish')),ms);
      })]);
    }finally{clearTimeout(timer)}
  }
  // A 200 response is not proof that its body matches the current build.
  // The deadline covers both headers and bytes; don't let a stalled read leak.
  async function read(url,options={}){
    const path=key(url);
    let last;
    for(const target of new Set([source(url),mirror(url)])){
      if(!target)continue;
      const controller=new AbortController();
      try{
        const result=await timed((async()=>{
          const response=await fetch(target,{...options,signal:controller.signal});
          if(response.status!==200)throw new Error('HTTP '+response.status);
          const body=await response.arrayBuffer();
          if(!body.byteLength || (path && body.byteLength!==files[path]))throw new Error('Invalid asset length');
          if(checks[path] && globalThis.crypto?.subtle){
            const sum=new Uint8Array(await crypto.subtle.digest('SHA-256',body));
            if(Array.from(sum,b=>b.toString(16).padStart(2,'0')).join('')!==checks[path])throw new Error('Invalid asset contents');
          }
          return new Response(body);
        })());
        if(target===mirror(url))saved.set(path,target);
        return result;
      }catch(e){last=e;controller.abort()}
    }
    throw last || new Error('Missing asset');
  }
  function selected(img){
    return img.localName==='image' ? img.getAttribute('href') : img.currentSrc || img.src;
  }
  function repair(img){
    if(repairs.has(img))return repairs.get(img);
    const original=selected(img),target=mirror(original);
    if(!target)return Promise.reject(new Error('No alternate image'));
    const request=(async()=>{
      if(img.localName==='image'){
        img.setAttribute('href',target);
        return;
      }
      img.removeAttribute('srcset');
      img.src=target;
      await timed(img.decode());
      if(img.naturalWidth)saved.set(key(original),target);
    })().finally(()=>repairs.delete(img));
    repairs.set(img,request);
    return request;
  }
  async function decode(img,url){
    if(url)img.src=source(url);
    const initial=img.src;
    try{await timed(img.decode())}
    catch(error){
      // A header can expose naturalWidth long before all pixels arrive.
      // Don't overwrite a gallery image changed by the reader in the meantime.
      if(repairs.has(img))await repairs.get(img);
      else if(initial===img.src)await repair(img);
      else if(!img.complete || !img.naturalWidth)throw error;
    }
    if(!img.complete || !img.naturalWidth)throw new Error('Undecodable asset');
  }
  // Visible images, including lazily mounted chapters and <svg image>, have
  // their own error path. A successful prefetch is never taken as proof of display.
  document.addEventListener('error',event=>{
    const img=event.target;
    if(!['img','image'].includes(img.localName) || !img.isConnected)return;
    if(mirror(selected(img)))repair(img).catch(()=>{});
    else if(selected(img)?.startsWith(base) && img.closest('#game-detail')){
      document.getElementById('media-help').hidden=false;
    }
  },true);
  function watch(img){
    if(img.complete || !img.src || !mirror(selected(img)))return;
    const start=img.src;
    // Only arm a deadline on entering the viewport. Leave off-screen and
    // intentionally deferred assets under the existing media scheduler.
    setTimeout(()=>{
      if(!img.isConnected || img.complete || img.src!==start || repairs.has(img))return;
      repair(img).catch(()=>{
        if(img.isConnected && img.closest('#game-detail'))document.getElementById('media-help').hidden=false;
      });
    },12000);
  }
  function textureLoader(T,manager=T.DefaultLoadingManager){
    let path='';
    return {
      setPath(value){path=value;return this},
      loadAsync(url){return new Promise((ok,bad)=>this.load(url,ok,undefined,bad))},
      load(url,ok,progress,bad){
        const file=manager.resolveURL(path+url),texture=new T.Texture();
        const img=new Image();
        img.crossOrigin='anonymous';
        manager.itemStart(file);
        decode(img,file).then(()=>{
          texture.image=img;texture.needsUpdate=true;
          ok?.(texture);
        },error=>{
          manager.itemError(file);
          bad?.(error);
        }).finally(()=>manager.itemEnd(file));
        return texture;
      }
    };
  }
  return {watch,decode,fetch:read,textureLoader,source,repair,mirror};
})();
