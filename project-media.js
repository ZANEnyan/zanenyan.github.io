// Project templates are inert until opened. Inventory them without mounting UI
// or decoding the art. The browser chooses the same srcset as the visible img.
window.projectMedia = (() => {
  const tasks = new Map();
  let ready = false, indexed = false, focusGame = portfolioGames[0]?.id, focusChapter = '';
  let demand = 0, wake = 0;
  const latest=new Map();
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const maxWait = 12000;

  function describe(source) {
    const element = typeof source === 'string' ? null : source;
    const path = element ? element.dataset.readSrc || element.getAttribute('src') || element.getAttribute('href') : source;
    if (!path || path.startsWith('#')) return;
    const url = new URL(path, document.baseURI);
    if (url.origin !== location.origin || !/\.(png|webp|jpe?g|svg|avif)$/i.test(url.pathname)) return;
    url.hash = '';
    const srcset = element?.getAttribute('srcset') || '', sizes = element?.getAttribute('sizes') || '';
    const key = [url.href,srcset,sizes].join('|');
    if (!tasks.has(key)) tasks.set(key,{src:url.href,srcset,sizes,places:[],state:'waiting',tries:0,retryAt:0,urgent:0});
    return tasks.get(key);
  }

  function inventory() {
    if (indexed) return;
    indexed = true;
    for (const {id} of portfolioGames) {
      const project = document.getElementById('project-'+id)?.content;
      if (!project) continue;
      for (const el of project.querySelectorAll('img[src], [data-read-src], [data-read-ahead], use[href], [data-atlas], [data-extra-images], .lab-zoom[href], .folio-enlarge[href]')) {
        const chapter = el.closest('section[aria-labelledby]')?.getAttribute('aria-labelledby');
        const opening = el.matches('img[fetchpriority=high]') || Boolean(el.closest('[data-opening-assets]'));
        const extra = customElements.get(el.localName)?.backgroundImages?.(el) || [];
        for (const source of [el,...extra,...(el.dataset.extraImages || '').split(/\s+/),el.dataset.atlas]) {
          const task = describe(source);
          if (task) task.places.push({id,chapter,opening,motionOnly:source===el.dataset.atlas});
        }
      }
    }
  }

  function start(task, urgent) {
    const img = new Image();
    task.state='loading'; task.image=img; task.tries++;
    const timeout=setTimeout(()=>finish(false),maxWait);
    function finish(ok) {
      clearTimeout(timeout);
      img.onload=img.onerror=null;
      if (!ok) {img.removeAttribute('srcset');img.removeAttribute('src')}
      task.image=null;task.urgent=0;
      if (!ok && !navigator.onLine) task.tries--;
      task.state=ok ? 'done' : task.tries<2 ? 'waiting' : 'failed';
      task.retryAt=ok ? 0 : Date.now()+1500;
      pump();
    }
    img.onload=()=>finish(true); img.onerror=()=>finish(false);
    img.fetchPriority=urgent ? 'high' : 'low'; img.decoding='async';
    if (task.srcset) {img.sizes=task.sizes;img.srcset=task.srcset}
    img.src=task.src;
  }

  function rank(task) {
    let best=5;
    for (const place of task.places) {
      if (place.id===focusGame && (place.opening || (focusChapter && place.chapter===focusChapter))) return 0;
      best=Math.min(best,place.opening ? 1 : place.id===focusGame ? 2 : 3);
    }
    return best;
  }
  function pump() {
    clearTimeout(wake);
    if (!ready || document.hidden || !navigator.onLine) return;
    const now=Date.now(), list=Array.from(tasks.values());
    const loading=list.filter(t=>t.state==='loading');
    const waiting=list.filter(t=>t.state==='waiting' && t.retryAt<=now);
    const urgent=waiting.filter(t=>t.urgent).sort((a,b)=>b.urgent-a.urgent);
    if (urgent.length && loading.filter(t=>t.urgent).length<2) {
      start(urgent[0],true);
      if (urgent.length>1) pump();
      return;
    }
    if (loading.length) return;
    const background=waiting.filter(task=>!reducedMotion.matches || task.places.some(place=>!place.motionOnly));
    if (!navigator.connection?.saveData && background.length) {
      background.sort((a,b)=>a.tries-b.tries || rank(a)-rank(b));
      start(background[0],false);
      return;
    }
    const retries=list.filter(t=>t.state==='waiting' && t.retryAt>now);
    if (retries.length) wake=setTimeout(pump,Math.min(...retries.map(t=>t.retryAt))-now+1);
  }
  function need(source,slot) {
    const task=describe(source);
    if (slot) {
      const previous=latest.get(slot);
      if (previous && previous!==task) previous.urgent=0;
      latest.set(slot,task);
    }
    if (!task || task.state==='done') return;
    if (task.state==='failed') {task.state='waiting';task.tries=0}
    task.retryAt=0;task.urgent=++demand;
    if (task.image) task.image.fetchPriority='high';
    pump();
  }
  function focus(gameId,chapter='') {
    if (!gameId || (focusGame===gameId && focusChapter===chapter)) return;
    focusGame=gameId;focusChapter=chapter;pump();
  }
  window.addEventListener('site-ready',()=>{
    inventory(); ready=true;pump();
  },{once:true});
  window.addEventListener('online',pump);
  document.addEventListener('visibilitychange',pump);
  navigator.connection?.addEventListener('change',pump);
  reducedMotion.addEventListener('change',pump);
  return {need,focus};
})();
