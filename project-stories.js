customElements.define('folio-deck', class extends HTMLElement {
  connectedCallback() {
    if (this.querySelector('.folio-switches')) return;
    const slides = Array.from(this.children);
    const controls = document.createElement('div');
    controls.className = 'folio-switches';
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', this.getAttribute('aria-label'));
    const buttons = slides.map((slide, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = slide.dataset.label;
      button.addEventListener('click', () => select(index));
      controls.append(button);
      return button;
    });
    const select = index => {
      slides.forEach((slide, position) => {
        slide.hidden = position !== index;
        buttons[position].setAttribute('aria-pressed', String(position === index));
      });
      const image = slides[index].querySelector('img');
      if (image) window.projectMedia?.need(image, this.getAttribute('aria-label'));
      const map = this.closest('.valley-route');
      if (map) {
        for (const marker of map.querySelectorAll('.map-stop')) {
          marker.hidden = marker.dataset.stop !== slides[index].querySelector('.route-location').textContent;
        }
      }
    };
    controls.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      const index = buttons.indexOf(event.target);
      if (index < 0) return;
      event.preventDefault();
      const next = (index + (event.key === 'ArrowLeft' ? -1 : 1) + slides.length) % slides.length;
      buttons[next].focus();
      select(next);
    });
    this.prepend(controls);
    slides.forEach((slide, index) => {
      slide.hidden = index !== 0;
      buttons[index].setAttribute('aria-pressed', String(index === 0));
    });
  }
});
document.querySelector('#game-detail').addEventListener('click', event => {
  const zoom = event.target.closest('.folio-viewer [data-zoom]');
  if (zoom) {
    const actual = zoom.closest('dialog').toggleAttribute('data-actual-size');
    zoom.setAttribute('aria-pressed', String(actual));
    return;
  }
  const link = event.target.closest('a.folio-enlarge');
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const dialog = link.closest('.folio').querySelector('.folio-viewer');
  event.preventDefault();
  const img = dialog.querySelector('img');
  img.alt = link.querySelector('img')?.alt || link.getAttribute('aria-label');
  img.src = link.href;
  window.projectMedia?.need(link, 'folio-artwork');
  dialog.removeAttribute('data-actual-size');
  dialog.querySelector('[data-zoom]').setAttribute('aria-pressed','false');
  dialog.showModal();
  dialog.querySelector('div').scrollTo(0, 0);
});
document.querySelector('#game-detail').addEventListener('keydown', event => {
  if (event.key === 'Escape' && event.target.closest('.folio-viewer[open]')) event.stopPropagation();
});
