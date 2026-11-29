const siteLoading = (() => {
  const root = document.documentElement;
  const main = document.querySelector('main');
  const label = document.querySelector('#load-label');
  const progress = document.querySelector('#load-progress');
  const enter = document.querySelector('#load-enter');
  main.inert = true;

  // The published views are templates. Read their real URLs, including cache keys,
  // without mounting them or starting their animations behind the entry screen.
  const images = new Set();
  function addImage(value) {
    if (!value) return;
    const url = new URL(value, document.baseURI);
    if (url.origin !== location.origin || !/\.(webp|png|jpe?g|svg|avif)$/i.test(url.pathname)) return;
    url.hash = '';
    images.add(url.href);
  }
  for (const tree of [document, ...Array.from(document.querySelectorAll('template'), t => t.content)]) {
    for (const el of tree.querySelectorAll('img[src], image[href], use[href], a[href], [data-atlas]')) {
      addImage(el.getAttribute('src') || el.getAttribute('href') || el.dataset.atlas);
    }
    for (const el of tree.querySelectorAll('img[srcset],source[srcset]')) {
      for (const candidate of el.getAttribute('srcset').split(',')) addImage(candidate.trim().split(/\s+/)[0]);
    }
    // These are the thumbnail and HUD variants used by the interactive controls.
    for (const img of tree.querySelectorAll('.scene-slide img')) {
      addImage(img.getAttribute('src').replace(/([^/]+)$/, 'scene-thumbs/$1'));
    }
    if (tree.querySelector('lab-protocol')) {
      for (const phase of ['Before','After']) {
        for (const state of ['Normal','Self','Other']) addImage('assets/lab/protocol/' + phase + state + '.png');
      }
      addImage('assets/lab/protocol/captionLost.png');
    }
    if (tree.querySelector('lab-runners')) {
      addImage('assets/lab/ground-direction.webp');
      addImage('assets/lab/character-run-poster.webp');
    }
  }
  addImage('assets/fallback.webp?v=13');

  const fonts = ['1em "EB Garamond"', '1em "LAB Montserrat"'];
  const jobs = [...fonts.map(font => () => document.fonts.load(font)),
    ...Array.from(images, url => () => {
      const img = new Image();
      img.src = url;
      return img.decode();
    })];
  let next = 0, done = 0, sceneReady = false;
  function update() {
    if (done === jobs.length && !sceneReady) {
      label.textContent = 'Preparing 3D';
      progress.textContent = '';
    } else {
      progress.textContent = Math.floor(100 * (done + Number(sceneReady)) / (jobs.length + 1)) + '%';
    }
  }
  async function loadBatch() {
    while (next < jobs.length) {
      const load = jobs[next++];
      try {
        await load();
      } catch {
        // Recover an interrupted transfer before opening the site. After a
        // second failure the normal page element can still request it later.
        try { await load(); }
        catch (error) { console.warn('Could not prepare a website asset.', error); }
      }
      done++;
      update();
    }
  }
  update();
  const mediaReady = Promise.all(Array.from({length: 6}, loadBatch));
  const slowConnection = setTimeout(() => { enter.hidden = false; }, 18000);
  function reveal() {
    if (!root.classList.contains('site-starting')) return;
    clearTimeout(slowConnection);
    root.classList.remove('site-starting');
    main.inert = false;
    window.dispatchEvent(new Event('site-ready'));
  }
  enter.addEventListener('click', reveal, {once:true});
  return {
    async finish(scene) {
      try {
        await scene;
      } finally {
        sceneReady = true;
        label.textContent = 'Loading';
        update();
        await mediaReady;
        reveal();
      }
    }
  };
})();
