customElements.define('lab-scene-gallery', class extends HTMLElement {
  connectedCallback() {
    const strip = this.querySelector('.scene-thumbs');
    if (strip.childElementCount) return;

    const slides = Array.from(this.querySelectorAll('.scene-slide'));
    const titles = slides.map(slide => slide.querySelector('h5').textContent);
    const status = this.querySelector('[role="status"]');
    let current = 0;
    let requested = 0;

    const thumbs = slides.map((slide, index) => {
      const full = slide.querySelector('img');
      const image = new Image(288, 162);
      image.src = full.getAttribute('src').replace(/([^/]+)$/, 'scene-thumbs/$1');
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label', titles[index] + '. ' + full.alt);
      button.setAttribute('aria-pressed', String(index === current));
      image.alt = '';
      button.append(image);
      button.addEventListener('click', () => select(index));
      return button;
    });
    strip.append(...thumbs);

    async function select(index) {
      const next = (index + slides.length) % slides.length;
      requested = next;
      if (current === next) return;
      const full = slides[next].querySelector('img');
      full.loading = 'eager';
      try {
        await full.decode();
      } catch {
        // Keep the local preview available if the larger asset fails to load.
        if (requested !== next || !thumbs[next].firstElementChild.naturalWidth) return;
        full.src = thumbs[next].firstElementChild.src;
      }
      if (requested !== next || current === next) return;
      slides[current].inert = true;
      thumbs[current].setAttribute('aria-pressed', 'false');
      current = next;
      slides[current].inert = false;
      const thumb = thumbs[current];
      thumb.setAttribute('aria-pressed', 'true');
      status.textContent = thumb.getAttribute('aria-label');

      if (strip.scrollWidth > strip.clientWidth) {
        const bounds = strip.getBoundingClientRect();
        const tile = thumb.getBoundingClientRect();
        strip.scrollLeft += Math.min(0, tile.left - bounds.left) + Math.max(0, tile.right - bounds.right);
      }
    }

    this.querySelector('.scene-prev').addEventListener('click', () => select(requested - 1));
    this.querySelector('.scene-next').addEventListener('click', () => select(requested + 1));
    this.addEventListener('keydown', event => {
      if (!event.target.closest('button') || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      select(requested + (event.key === 'ArrowRight' ? 1 : -1));
      if (strip.contains(event.target)) thumbs[requested].focus({preventScroll:true});
    });
  }
});
