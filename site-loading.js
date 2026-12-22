const siteLoading = (() => {
  const root = document.documentElement;
  const main = document.querySelector('main');
  const status = document.querySelector('#load-status');
  const progress = document.querySelector('#load-progress');
  main.inert = true;

  // The two fonts, all SVG symbols, styles and executable code travel
  // inside the entry. The only remote reading asset on the gate is a cover.
  const firstId = typeof portfolioGames === 'undefined' ? null :
    (portfolioGames.find(g=>location.hash==='#project/'+g.id) || portfolioGames[0])?.id;
  const project = firstId && document.getElementById('project-' + firstId)?.content;
  const cover = project?.querySelector('img[fetchpriority="high"]');
  const fonts = ['1em "EB Garamond"'];
  if (project?.querySelector('.lab-opening')) fonts.push('1em "LAB Montserrat"');
  const jobs=fonts.map(font=>()=>document.fonts.load(font));
  if (cover) jobs.push(() => {
    const picture = new Image();
    picture.sizes = cover.sizes;
    picture.srcset = cover.srcset;
    picture.src = cover.getAttribute('src');
    return delivery.decode(picture);
  });
  let done = 0, sceneProgress = 0;
  function update() {
    const percent = Math.floor(100 * (done + sceneProgress) / (jobs.length + 7));
    progress.textContent = percent + '%';
    status.setAttribute('aria-valuenow', percent);
  }
  update();
  const mediaReady = Promise.all(jobs.map(async load=>{
    let timer;
    try{
      // One bounded request and its alternate. Avoid restarting the entire
      // chain while an existing alternate is still being decoded.
      await Promise.race([load(),new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(new Error('Entry asset timed out')),18500);
      })]);
    }catch(error){console.warn('Could not prepare a website asset.',error)}
    finally{clearTimeout(timer);done++;update()}
  }));
  function reveal() {
    if (!root.classList.contains('site-starting') || document.getElementById('pdf-reader')) return;
    root.classList.remove('site-starting');
    main.inert = false;
    window.dispatchEvent(new Event('site-ready'));
  }
  return {
    stage(n) { sceneProgress=Math.max(sceneProgress,Math.min(6,n));update(); },
    async finish(scene) {
      try {
        await scene;
      } finally {
        if (!window.readerReady) return offerReader();
        sceneProgress = 7;
        update();
        await mediaReady;
        reveal();
      }
    }
  };
})();
