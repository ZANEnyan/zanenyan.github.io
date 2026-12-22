customElements.define('lab-scene-gallery', class extends HTMLElement {
  static thumbnail(path) { return path.replace(/([^/]+)$/, 'scene-thumbs/$1'); }
  static backgroundImages(root) {
    return Array.from(root.querySelectorAll('.scene-slide a'),a=>this.thumbnail(a.getAttribute('href')));
  }
  connectedCallback() {
    const strip = this.querySelector('.scene-thumbs');
    if (strip.childElementCount) return;

    const slides = Array.from(this.querySelectorAll('.scene-slide'));
    const titles = slides.map(slide => slide.querySelector('h5').textContent);
    const status = this.querySelector('[role="status"]');
    let current = 0;
    let requested = 0, intent = 0;

    const thumbs = slides.map((slide, index) => {
      const full = slide.querySelector('img');
      const image = new Image(288, 162);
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

    function prepareSlide(index) {
      const slide = slides[index];
      const image = slide.querySelector('img');
      image.loading = 'eager';
      if (!image.hasAttribute('src')) {
        image.src = slide.querySelector('a').href;
      }
      return image;
    }
    this.prepareMedia = () => {
      slides.forEach((slide, index) => {
        const image = thumbs[index].firstElementChild;
        if (!image.hasAttribute('src')) {
          image.src = this.constructor.thumbnail(slide.querySelector('a').href);
        }
      });
      prepareSlide(current);
      prepareSlide((current + 1) % slides.length);
    };
    if (!this.hasAttribute('data-read-ahead')) this.prepareMedia();

    async function select(index) {
      const next = (index + slides.length) % slides.length;
      const token=++intent;
      if(requested!==current){
        const stale=slides[requested].querySelector('img');
        stale.fetchPriority='low';
        if(!stale.complete)stale.removeAttribute('src');
      }
      requested = next;
      if(current===next){
        window.projectMedia?.need(null,'scene-slide');
        return;
      }
      await new Promise(resolve=>requestAnimationFrame(resolve));
      if(token!==intent || !strip.isConnected)return;
      const full = prepareSlide(next);
      full.fetchPriority='high';
      window.projectMedia?.need(full,'scene-slide');
      try {
        await delivery.decode(full);
      } catch {
        // Keep the local preview available if the larger asset fails to load.
        if (token!==intent || requested !== next || !thumbs[next].firstElementChild.naturalWidth) return;
        full.src = thumbs[next].firstElementChild.src;
      }
      if (token!==intent || requested !== next || current === next) return;
      slides[current].inert = true;
      thumbs[current].setAttribute('aria-pressed', 'false');
      current = next;
      prepareSlide((current + 1) % slides.length);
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
