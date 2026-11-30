customElements.define('lab-replay-chapters', class extends HTMLElement {
  constructor() {
    super();
    this.addEventListener('click', event => {
      const viewer = this.querySelector('.image-viewer');
      if (event.target === viewer) {
        viewer.close();
        return;
      }
      const link = event.target.closest('a[href$=".webp"]');
      if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

      const original = link.querySelector('img') || link.closest('figure')?.querySelector('img');
      if (!original) return;
      event.preventDefault();
      window.projectMedia?.need(link, 'replay-image-viewer');
      const image = viewer.querySelector('img');
      image.alt = original.alt;
      image.src = link.href;
      viewer.showModal();
      viewer.querySelector('.image-scroll').scrollTo(0, 0);
    });
    this.addEventListener('keydown', event => {
      // Let the native dialog handle Escape before it reaches site navigation.
      if (event.key === 'Escape' && event.target.closest('dialog[open]')) event.stopPropagation();
    });
  }
});
