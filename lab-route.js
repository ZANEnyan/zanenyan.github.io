customElements.define('lab-route', class extends HTMLElement {
  connectedCallback() {
    const panel = this.closest('#game-flow');
    const scroller = panel || document.scrollingElement;
    const stage = this.querySelector('.route-pin');
    const stack = this.querySelector('.figure-stack');
    const [perceived, actual] = stack.querySelectorAll('.route-figure');
    const notes = this.querySelector('.lab-route-notes');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let distance = 0;
    let progress = 0;
    let entry = 0;
    // A staged route has no layout box yet. Its existing ResizeObserver
    // measures both rows before paint when the chapter becomes visible.
    const staged = Boolean(this.closest('[data-layout-pending]'));
    let previousY = staged ? 0 : scroller.scrollTop;

    // One unit of progress takes the travelling diagram from the upper row to the lower.
    // Reserve a short interval at the destination before revealing the upper copy.
    const revealStart = 1.12;
    const end = 1.54;
    const descentFollow = .65;
    const totalFollow = descentFollow + end - 1;
    const clamp = value => Math.max(0, Math.min(1, value));
    const write = (name, value) => this.style.setProperty('--route-' + name, value);
    const expose = (element, visible) => {
      if (element.getAttribute('aria-hidden') === String(!visible)) return;
      element.inert = !visible;
      element.setAttribute('aria-hidden', String(!visible));
    };
    const paint = () => {
      const drop = clamp(progress);
      const landed = progress >= 1;
      const reveal = clamp((progress - revealStart) / (end - revealStart));
      // Both full-size drawings travel on the same axis, at the same scale.
      write('perceived-y', (landed ? 0 : drop * distance) + 'px');
      write('actual-y', ((drop - 1) * distance) + 'px');
      write('mix-delay', (-430 * clamp((drop - .18) / .82)) + 'ms');
      write('return-delay', (-430 * reveal) + 'ms');
      this.toggleAttribute('data-landed', landed);
      const step = reveal > 0 ? 2 : drop >= .59 ? 1 : 0;
      this.dataset.step = String(step);
      expose(perceived, step !== 1);
      expose(actual, step !== 0);
      expose(notes, step === 2);
    };
    const update = (direction = 0) => {
      if (!distance || !scroller.clientHeight) return;
      const viewportTop = panel ? panel.getBoundingClientRect().top : 0;
      const relativeTop = this.getBoundingClientRect().top - viewportTop;
      const travel = (entry - relativeTop) / (distance * .9);
      const within = Math.max(0, Math.min(end, travel));
      // Once the lower drawing lands, hold it still while the upper drawing returns.
      // A completed comparison travels with the returning reader throughout the section.
      const follow = progress === end ? within * totalFollow / end
        : descentFollow * clamp(within) + Math.max(0, within - 1);
      write('follow', (follow * distance * .9) + 'px');
      if (direction < 0) {
        // The stack stays at the upper caption's resting position while the figure moves.
        if (progress && stack.getBoundingClientRect().top >= viewportTop + scroller.clientHeight) {
          progress = 0;
          paint();
        }
      } else if (direction > 0 && within > progress) {
        progress = within;
        paint();
      }
    };
    const measure = () => {
      // offsetTop is layout geometry and excludes the live transforms on both rows.
      distance = actual.offsetTop - perceived.offsetTop;
      entry = parseFloat(getComputedStyle(this).scrollMarginTop) || 0;
      write('space', (totalFollow * distance * .9) + 'px');
      paint();
      update();
    };
    this.classList.add('has-route-scroll');
    if (!staged) measure();
    this.controller = new AbortController();
    const options = {passive:true, signal:this.controller.signal};
    (panel || window).addEventListener('scroll', () => {
      const y = Math.max(0, scroller.scrollTop);
      if (previousY !== y) update(Math.sign(y - previousY));
      previousY = y;
    }, options);
    reduced.addEventListener('change', measure, options);
    this.observer = new ResizeObserver(measure);
    this.observer.observe(stack);
    this.observer.observe(stage);
  }

  disconnectedCallback() {
    this.controller.abort();
    this.observer.disconnect();
  }
});
