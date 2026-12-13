customElements.define('folio-deck', class extends HTMLElement {
  connectedCallback() {
    if (this.classList.contains('dossiers')) {
      // Reuse the same eight cards when a row changes capacity.
      const cards = Array.from(this.querySelectorAll('.traveller'));
      const page = this.querySelector('.folio-slide');
      const cord = page.querySelector('.cord');
      const phone = matchMedia('(max-width:760px)');
      const narrow = matchMedia('(max-width:1280px)');
      const paginate = () => {
        const count = phone.matches ? 1 : narrow.matches ? 2 : 4;
        const current = cards.indexOf(this.querySelector('.folio-slide:not([hidden]) .traveller'));
        const restoreFocus = this.contains(document.activeElement);
        const pages = [];
        for (let i = 0; i < cards.length; i += count) {
          const group = page.cloneNode(false);
          const row = cord.cloneNode(false);
          const number = n => String(n).padStart(2, '0');
          group.dataset.label = count === 1 ? number(i+1) : 'Files ' + number(i+1) + '–' + number(i+count);
          row.append(...cards.slice(i,i+count));
          group.append(row);
          pages.push(group);
        }
        this.replaceChildren(...pages);
        this.setupDeck(Math.floor(Math.max(0,current)/count));
        if (restoreFocus) this.querySelector('[aria-pressed=true]').focus({preventScroll:true});
      };
      this.listeners = new AbortController();
      for (const query of [phone,narrow]) query.addEventListener('change',paginate,{signal:this.listeners.signal});
      paginate();
    } else if (!this.querySelector('.folio-switches')) {
      this.setupDeck();
    }
  }
  disconnectedCallback() {
    this.listeners?.abort();
  }
  setupDeck(initial = 0) {
    const slides = Array.from(this.children);
    const gallery = this.classList.contains('viewfinder');
    const camp = this.classList.contains('camp-return');
    const map = this.closest('.valley-route');
    const locations = map ? slides.map(s => s.querySelector('.route-location').textContent) : [];
    const controls = document.createElement('div');
    controls.className = 'folio-switches';
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', this.getAttribute('aria-label'));
    const buttons = slides.map((slide, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = slide.dataset.label;
      if (gallery || camp) {
        const preview = slide.querySelector('img').cloneNode();
        preview.alt = '';
        preview.loading = 'lazy';
        button.prepend(preview);
        button.setAttribute('aria-label', (index+1) + ' · ' + slide.dataset.label);
        if (gallery) {
          const caption = document.createElement('figcaption');
          caption.textContent = slide.dataset.label;
          slide.querySelector('figure').append(caption);
        }
      }
      if (map) {
        button.dataset.place = locations[index];
        button.setAttribute('aria-label', (index+1)+' · '+locations[index]+' · '+slide.dataset.label);
        button.title = slide.dataset.label;
      }
      button.addEventListener('click', () => select(index));
      controls.append(button);
      return button;
    });
    let currentIndex = initial;
    const select = index => {
      currentIndex = index;
      slides.forEach((slide, position) => {
        slide.hidden = position !== index;
        buttons[position].setAttribute('aria-pressed', String(position === index));
      });
      const image = slides[index].querySelector('img');
      if (image) window.projectMedia?.need(image, this.getAttribute('aria-label'));
      if (map) {
        map.dataset.step = index;
        map.parentElement.querySelector('h3').dataset.progress =
          [index+1,slides.length].map(n=>String(n).padStart(2,'0')).join(' / ');
        for (const marker of map.querySelectorAll('.map-stop, .map-jump')) {
          const active = marker.dataset.stop === locations[index];
          if (marker.matches('.map-stop')) marker.hidden = !active;
          else marker.setAttribute('aria-pressed',String(active));
        }
      }
    };
    controls.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key) &&
          !(map && ['ArrowUp','ArrowDown'].includes(event.key))) return;
      const index = buttons.indexOf(event.target);
      if (index < 0) return;
      event.preventDefault();
      const next = (index + (['ArrowLeft','ArrowUp'].includes(event.key) ? -1 : 1) + slides.length) % slides.length;
      buttons[next].focus();
      select(next);
    });
    this.prepend(controls);
    if (map) {
      map.dataset.step = 0;
      map.parentElement.querySelector('h3').dataset.progress =
        '01 / ' + String(slides.length).padStart(2,'0');
      for (const marker of map.querySelectorAll('.map-stop')) {
        const place = marker.dataset.stop;
        const jump = document.createElement('button');
        jump.className = 'map-jump';
        jump.type = 'button';
        jump.style.cssText = marker.style.cssText;
        jump.dataset.stop = place;
        const visits = locations.flatMap((name,i) => name === place ? [i] : []);
        jump.dataset.visits = visits.map(i=>String(i+1).padStart(2,'0')).join(' / ');
        jump.textContent = place;
        const label = place + ' · ' + visits.map(i => slides[i].dataset.label).join(' / ');
        jump.setAttribute('aria-label',label);
        jump.title = label;
        jump.setAttribute('aria-pressed',String(locations[0] === place));
        jump.addEventListener('click',() => {
          const current = visits.indexOf(Number(map.dataset.step));
          select(visits[(current+1) % visits.length]);
        });
        marker.after(jump);
      }
    }
    if (map || gallery || camp) this.setAttribute('aria-live','polite');
    if (map || camp) {
      for (const direction of [-1,1]) {
        const arrow = document.createElement('button');
        arrow.type='button';
        arrow.className='field-arrow '+(direction<0?'prev':'next');
        arrow.setAttribute('aria-label',(direction<0?'Previous ':'Next ')+(map?'stop':'scene'));
        arrow.textContent=direction<0?'⟵':'⟶';
        arrow.addEventListener('click',()=>select((currentIndex+direction+slides.length)%slides.length));
        this.append(arrow);
      }
    }
    if (map || this.classList.contains('camp-deck')) {
      // Each link opens the exact sequence that contains the featured screenshot.
      const targets = map ? [0,1,2,3,4,5,6] : [4,0,1,3,3];
      slides.forEach((slide, index) => {
        const jump = document.createElement('button');
        jump.type = 'button';
        jump.className = 'sequence-jump';
        jump.textContent = 'View sequence ↓';
        jump.addEventListener('click', () => {
          const story = this.closest('.field-story');
          const destination = story.querySelector('.walkthrough .folio-switches').children[targets[index]];
          destination.click();
          story.querySelector('.folio-index [aria-controls$="-display"]').click();
        });
        slide.querySelector('.folio-sub').append(jump);
      });
    }
    slides.forEach((slide, index) => {
      slide.hidden = index !== initial;
      buttons[index].setAttribute('aria-pressed', String(index === initial));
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
