customElements.define('lab-asset-rail', class extends HTMLElement {
  connectedCallback() {
    const rail = this.querySelector('.lab-props');
    const figures = Array.from(rail.children);
    const status = this.querySelector('[role="status"]');
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const listeners = new AbortController();
    const options = {signal: listeners.signal};
    const count = figures.length;
    let position = 1;
    let target = position;
    let slots, width;
    let frame = 0;
    let wheelTimer = 0;
    let drag = null;

    const wrap = value => ((value % count) + count) % count;
    function paint() {
      figures.forEach((figure, index) => {
        // Reposition each real item only when it crosses the far side of the loop.
        const slot = wrap(index - position + count / 2) - count / 2;
        const edge = Math.max(0, Math.min(1, Math.abs(slot) - (slots / 2 - 1)));
        figure.style.setProperty('--slot', slot);
        figure.style.setProperty('--edge', edge);
      });
    }
    function measure() {
      slots = Number(getComputedStyle(rail).getPropertyValue('--slots'));
      width = rail.getBoundingClientRect().width / slots;
      paint();
    }
    function stopMotion() {
      cancelAnimationFrame(frame);
      clearTimeout(wheelTimer);
    }
    function settle() {
      position = target = wrap(target);
      paint();
      status.textContent = figures[position].querySelector('figcaption').textContent;
    }
    function snap(next) {
      stopMotion();
      const from = position;
      target = next;
      if (reducedMotion.matches || Math.abs(target - from) < .001) return settle();
      const start = performance.now();
      function tick(now) {
        const t = Math.min(1, (now - start) / 290);
        if (t === 1) return settle();
        position = from + (target - from) * (1 - (1 - t) ** 3);
        paint();
        frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    }
    function step(direction) {
      if (!drag) snap(Math.round(target) + direction);
    }
    this.querySelector('.scene-prev').addEventListener('click', () => step(-1), options);
    this.querySelector('.scene-next').addEventListener('click', () => step(1), options);
    this.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      step(event.key === 'ArrowRight' ? 1 : -1);
    }, options);

    rail.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0 || !width) return;
      stopMotion();
      drag = {id: event.pointerId, x: event.clientX, position};
      rail.setPointerCapture(event.pointerId);
      rail.setAttribute('data-dragging', '');
    }, options);
    rail.addEventListener('pointermove', event => {
      if (event.pointerId !== drag?.id || !width) return;
      position = drag.position - (event.clientX - drag.x) / width;
      paint();
    }, options);
    function release(event) {
      if (event.pointerId !== drag?.id) return;
      drag = null;
      rail.removeAttribute('data-dragging');
      snap(Math.round(position));
    }
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      rail.addEventListener(name, release, options);
    }
    rail.addEventListener('wheel', event => {
      if (event.ctrlKey || drag || !width || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      event.stopPropagation();
      stopMotion();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? rail.clientWidth : 1;
      position += event.deltaX * unit / width;
      target = position;
      paint();
      wheelTimer = setTimeout(() => snap(Math.round(position)), 120);
    }, {...options, passive: false});

    // The resize observer will measure a staged rail as soon as it has a box.
    if (!this.closest('[data-layout-pending]')) measure();
    const observer = new ResizeObserver(measure);
    observer.observe(rail);
    this.cleanup = () => {
      stopMotion();
      observer.disconnect();
      listeners.abort();
      rail.removeAttribute('data-dragging');
    };
  }
  disconnectedCallback() {
    this.cleanup?.();
  }
});
