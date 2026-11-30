function mountDisplayPages(article) {
  const title = article.querySelector('.lab-heading');
  const masthead = document.createElement('div');
  masthead.className = 'step-masthead';
  masthead.append(title);
  const book = document.createElement('div');
  book.className = 'step-book';
  book.id = 'display-steps';
  book.setAttribute('role', 'region');
  book.setAttribute('aria-labelledby', title.id);

  const pages = Array.from(article.querySelectorAll('.phase li'), (step, index) => {
    const phase = step.closest('.phase');
    const page = document.createElement('div');
    page.className = 'step-page';
    page.setAttribute('role', 'group');
    page.hidden = index !== 0;
    const phaseLabel = document.createElement('p');
    phaseLabel.textContent = phase.firstElementChild.textContent;
    phaseLabel.className = 'step-phase';
    const header = step.querySelector('header');
    header.className = 'step-info';
    header.inert = page.hidden;
    const identity = document.createElement('div');
    identity.className = 'step-identity';
    const name = header.firstElementChild;
    const label = name.textContent;
    const heading = document.createElement(title.localName === 'h1' ? 'h2' : 'h4');
    heading.id = 'display-step-' + (index + 1);
    phaseLabel.classList.toggle('after', phase.classList.contains('after'));
    const number = document.createElement('span');
    number.className = 'step-number';
    number.textContent = String(index + 1).padStart(2, '0');
    const stepName = document.createElement('span');
    stepName.textContent = label;
    heading.append(number, ' ', stepName);
    identity.append(heading, phaseLabel);
    name.replaceWith(identity);
    masthead.append(header);
    page.setAttribute('aria-labelledby', heading.id);
    const artboard = document.createElement('div');
    artboard.className = 'step-artboard';
    artboard.append(step.querySelector('.frames'));
    page.append(artboard);
    book.append(page);
    return { page, header, label };
  });

  const nav = document.createElement('div');
  nav.className = 'step-navigation';
  nav.setAttribute('role', 'navigation');
  nav.setAttribute('aria-label', 'Display steps');
  function addButton(className, label, direction) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-controls', book.id);
    button.addEventListener('click', () => goTo(current + direction));
    nav.append(button);
    return button;
  }
  const previous = addButton('step-previous', 'Previous step', -1);
  const next = addButton('step-next', 'Next step', 1);
  const announcement = document.createElement('span');
  announcement.className = 'step-announcement';
  announcement.setAttribute('role', 'status');
  article.replaceChildren(masthead, book, nav, announcement);

  let current = 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function update(index) {
    current = index;
    previous.disabled = index === 0;
    next.disabled = index === pages.length - 1;
    announcement.textContent = (index + 1) + ' / ' + pages.length + ', ' + pages[index].label;
  }
  function goTo(index) {
    if (index < 0 || index >= pages.length || index === current) return;
    const direction = Math.sign(index - current);
    const focused = document.activeElement;
    pages[current].page.hidden = true;
    pages[current].header.inert = true;
    const { page, header } = pages[index];
    page.hidden = false;
    header.inert = false;
    window.projectMedia?.need(page.querySelector('img'), 'lab-display-page');
    update(index);
    if (!reduced.matches) {
      page.animate([{ opacity: 0, transform: `translateY(${direction * 16}px)` },
        { opacity: 1, transform: 'none' }], { duration: 200, easing: 'ease-out' });
    }
    if (focused === next && next.disabled) previous.focus({ preventScroll: true });
    if (focused === previous && previous.disabled) next.focus({ preventScroll: true });
  }
  update(0);
}

customElements.define('lab-display-pages', class extends HTMLElement {
  connectedCallback() {
    if (!this.querySelector('.step-book')) mountDisplayPages(this);
  }
});
