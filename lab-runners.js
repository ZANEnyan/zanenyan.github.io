customElements.define('lab-runners', class extends HTMLElement {
  connectedCallback() {
    const stage = this.querySelector('.runner-window');
    const sheet = new Image();
    const arrow = this.querySelector('.runner-arrow');
    const buttons = this.querySelectorAll('.runner-controls button');
    const [blue, red] = this.querySelectorAll('[data-direction]');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const controller = new AbortController();
    const options = {signal: controller.signal};

    // Both cropped portraits inherit the same tile coordinates and share a clock.
    const count = 38, frameTime = 1000 / 60, duration = count * frameTime;
    const columns = 5, rows = Math.ceil(count / columns);
    const frames = Array.from({length: count + 1}, (_, step) => {
      const i = step % count;
      return {
        '--stride-x': (i % columns) * 100 / (columns - 1) + '%',
        '--stride-y': Math.floor(i / columns) * 100 / (rows - 1) + '%',
        easing: 'steps(1, end)'
      };
    });
    const stride = stage.animate(frames, {duration, iterations: Infinity});
    stride.pause();
    stride.currentTime = 6.5 * frameTime; // Start on the pose used by the poster.

    let visible = false;
    this.prepareMedia = () => {
      if (!reduced.matches && !sheet.hasAttribute('src')) {
        delivery.decode(sheet,stage.dataset.atlas).then(()=>{
          stage.style.setProperty('--stride-sheet', 'url("' + sheet.src + '")');
        }).catch(()=>{});
        stage.style.setProperty('--stride-sheet', 'url("' + sheet.src + '")');
      }
    };
    const syncPlayback = () => {
      if (visible) this.prepareMedia();
      const ready = sheet.complete && sheet.naturalWidth > 0 && !reduced.matches;
      stage.toggleAttribute('data-animated', ready);
      if (visible && ready && !document.hidden) stride.play();
      else stride.pause();
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncPlayback();
    });
    observer.observe(stage);
    sheet.addEventListener('load', syncPlayback, options);
    reduced.addEventListener('change', syncPlayback, options);
    document.addEventListener('visibilitychange', syncPlayback, options);

    for (const button of buttons) {
      button.addEventListener('click', () => {
        if (button.getAttribute('aria-pressed') === 'true') return;
        const after = button.dataset.phase === 'after';
        // Reflect the playhead as well as the direction so the same pose stays on screen.
        const t = stride.currentTime % duration;
        stride.effect.updateTiming({direction: after ? 'reverse' : 'normal'});
        stride.currentTime = (duration - t) % duration;
        blue.textContent = after ? 'Backward in Time' : 'Forward in Time';
        red.textContent = after ? 'Forward in Time' : 'Backward in Time';
        this.dataset.phase = button.dataset.phase;
        arrow.setAttribute('aria-label', after ? 'Both move toward the lower left.' : 'Both move toward the upper right.');
        for (const item of buttons) item.setAttribute('aria-pressed', String(item === button));
      }, options);
    }
    this.cleanup = () => {
      observer.disconnect();
      controller.abort();
      stride.cancel();
    };
  }

  disconnectedCallback() {
    this.cleanup();
  }
});
