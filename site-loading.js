const siteLoading = (() => {
  const root = document.documentElement;
  const main = document.querySelector('main');
  const status = document.querySelector('#load-status');
  const progress = document.querySelector('#load-progress');
  const enter = document.querySelector('#load-enter');
  main.inert = true;

  // Prepare the homepage and the first project's opening. Deeper chapters load
  // as the reader approaches them. sceneReady still covers the entire disc rack.
  const images = new Set();
  function addImage(value) {
    if (!value) return;
    const url = new URL(value, document.baseURI);
    if (url.origin !== location.origin || !/\.(webp|png|jpe?g|svg|avif)$/i.test(url.pathname)) return;
    url.hash = '';
    images.add(url.href);
  }
  for (const el of document.querySelectorAll('#site-loader img[src], main use[href]')) {
    addImage(el.getAttribute('src') || el.getAttribute('href'));
  }
  addImage('assets/fallback.webp?v=13');
  const firstId = typeof portfolioGames === 'undefined' ? null :
    (portfolioGames.find(g=>location.hash==='#project/'+g.id) || portfolioGames[0])?.id;
  const project = firstId && document.getElementById('project-' + firstId)?.content;
  const cover = project?.querySelector('img[fetchpriority="high"]');
  const fonts = ['1em "EB Garamond"'];
  for (const use of project?.querySelectorAll('.lab-opening use[href]') || []) {
    addImage(use.getAttribute('href'));
  }
  if (project?.querySelector('.lab-opening')) fonts.push('1em "LAB Montserrat"');
  const jobs = [...fonts.map(font => () => document.fonts.load(font)),
    ...Array.from(images, url => () => {
      const img = new Image();
      img.src = url;
      return img.decode();
    })];
  if (cover) jobs.push(() => {
    const picture = new Image();
    picture.sizes = cover.sizes;
    picture.srcset = cover.srcset;
    picture.src = cover.getAttribute('src');
    return picture.decode();
  });
  let next = 0, done = 0, sceneProgress = 0;
  function update() {
    const percent = Math.floor(100 * (done + sceneProgress) / (jobs.length + 7));
    progress.textContent = percent + '%';
    status.setAttribute('aria-valuenow', percent);
  }
  async function loadBatch() {
    while (next < jobs.length) {
      const load = jobs[next++];
      try {
        await withTimeout(load);
      } catch {
        // Recover an interrupted transfer before opening the site. After a
        // second failure the normal page element can still request it later.
        try { await withTimeout(load); }
        catch (error) { console.warn('Could not prepare a website asset.', error); }
      }
      done++;
      update();
    }
  }
  async function withTimeout(load) {
    let timer;
    try {
      await Promise.race([load(),new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(new Error('Entry asset timed out')),12000);
      })]);
    } finally { clearTimeout(timer); }
  }
  update();
  const mediaReady = Promise.all(Array.from({length: 6}, loadBatch));
  const slowConnection = setTimeout(() => {
    if (!window.readerReady || document.querySelector('link[rel=stylesheet]:not([media=all])')) return offerReader();
    enter.disabled = false;
    enter.title = enter.getAttribute('aria-label');
    document.querySelector('#slow-projects').hidden=false;
    window.dispatchEvent(new Event('entry-delayed'));
  }, Math.max(0,18000-performance.now()));
  function reveal() {
    if (!root.classList.contains('site-starting')) return;
    clearTimeout(slowConnection);
    clearTimeout(window.readerDeadline);
    root.classList.remove('site-starting');
    main.inert = false;
    window.dispatchEvent(new Event('site-ready'));
  }
  enter.addEventListener('click', reveal, {once:true});
  document.querySelector('#slow-projects').addEventListener('click',event=>{
    if (!window.readerReady || document.querySelector('link[rel=stylesheet]:not([media=all])')) return;
    event.preventDefault();
    reveal();
    showProjects();
  });
  return {
    stage(n) { sceneProgress=Math.max(sceneProgress,Math.min(6,n));update(); },
    async finish(scene) {
      try {
        await scene;
      } finally {
        if (!window.readerReady) return offerReader();
        if (document.querySelector('link[rel=stylesheet]:not([media=all])')) {
          // Never reveal a partially styled project. A timed-out stylesheet
          // leaves the independent HTML link usable even with scripts blocked.
          const styles=[...document.querySelectorAll('link[rel=stylesheet]')];
          await Promise.all(styles.map(el=>el.media==='all'||el.dataset.failed ? null :
            new Promise(resolve=>{el.addEventListener('load',resolve,{once:true});el.addEventListener('error',resolve,{once:true})})));
          if(styles.some(el=>el.dataset.failed))return offerReader();
        }
        sceneProgress = 7;
        update();
        await mediaReady;
        reveal();
      }
    }
  };
})();
