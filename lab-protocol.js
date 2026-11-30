function mountLinkProtocol(hud, signal) {
  const imageUrl = name => 'assets/lab/protocol/' + name + '.png';
  const phaseButtons = hud.querySelectorAll('.protocol-controls [data-phase]');
  const stateButtons = hud.querySelectorAll('.protocol-controls [data-state]');
  const still = hud.querySelector('.rest');
  const caption = hud.querySelector('.protocol-label img');
  const motion = hud.querySelector('.motion');
  const ring = motion.querySelector('.ring');
  const parts = {};
  for (const image of motion.querySelectorAll('img')) {
    parts[image.dataset.part] = image;
  }
  const travelers = [...motion.querySelectorAll('.traveler')];
  const preferences = matchMedia('(prefers-reduced-motion: reduce)');
  let phase = 'Before';
  let state = 'Normal';
  let position = 0;
  let frameId = 0;
  const controlsReady = Promise.all(Object.values(parts).map(image => image.decode())).then(
    () => true, () => false
  );

  function showStill() {
    still.src = imageUrl(phase + state);
    window.projectMedia?.need(still,'hud-state');
    const group = phase === 'Before' ? 'Before the turnstile' : 'After the turnstile';
    const description = {Normal:'Both selves are linked', Self:'You die', Other:'Your counterpart dies'}[state];
    still.alt = group + '. ' + description + '.';
    caption.src = imageUrl(state==='Normal' ? 'captionActive' : 'captionLost');
    window.projectMedia?.need(caption,'hud-caption');
    caption.alt = state==='Normal' ? 'Link active' : 'Link lost';
  }
  showStill();
  function paintTurn() {
    const angle = position * Math.PI;
    const height = Math.sin(angle);
    const horizontal = Math.cos(angle);
    const mix = position * position * (3 - 2 * position);
    const blend = (start,end) => Number(start) * (1-mix) + Number(end) * mix;
    ring.style.transform = 'rotate(' + (180*position) + 'deg) scale(' + (1-.40*height) + ')';
    const failure = Number(state!=='Normal');
    parts.ringLit.style.opacity = 1-failure;
    parts.ringDim.style.opacity = failure;
    parts.error.style.opacity = failure * (1-.94*height);
    travelers.forEach(traveler => {
      const blue = traveler.dataset.color==='blue';
      const sign = blue ? 1 : -1;
      const startX = blue ? 106 : 768;
      const x = sign * 331 * (1-horizontal*(1-.73*height));
      const y = -sign * 145 * height;
      traveler.style.transformOrigin = (startX/882*100) + '% 50.8%';
      traveler.style.transform = 'translate('+ (x/882*100) +'%, '+ (y/431*100) +'%) scale('+ (1-.47*height) +')';
      const dim = blend(
        state === (blue ? 'Self' : 'Other'),
        state === (blue ? 'Other' : 'Self')
      );
      parts[traveler.dataset.color+'Lit'].style.opacity = 1-dim;
      parts[traveler.dataset.color+'Dim'].style.opacity = dim;
    });
  }
  function settle() {
    cancelAnimationFrame(frameId);
    frameId = 0;
    position = phase==='After' ? 1 : 0;
    still.hidden = false;
    motion.hidden = true;
  }
  function turnTo(destination) {
    cancelAnimationFrame(frameId);
    const start = position;
    const distance = Math.abs(destination-start);
    if (preferences.matches || distance<.001) { settle(); return; }
    const duration = 820 * Math.sqrt(distance);
    const began = performance.now();
    paintTurn();
    still.hidden = true;
    motion.hidden = false;
    function tick(now) {
      const t = Math.max(0,Math.min(1,(now-began)/duration));
      position = start + (destination-start) * (t*t*(3-2*t));
      if (t===1) { settle(); return; }
      paintTurn();
      frameId = requestAnimationFrame(tick);
    }
    frameId = requestAnimationFrame(tick);
  }
  let selectionId = 0;
  function choosePhase(button) {
    if (phase===button.dataset.phase) return;
    phase = button.dataset.phase;
    phaseButtons.forEach(item => item.setAttribute('aria-pressed',String(item===button)));
    showStill();
    const id = ++selectionId;
    const destination = phase==='After' ? 1 : 0;
    if (preferences.matches || position===destination) { settle(); return; }
    cancelAnimationFrame(frameId);
    frameId = 0;
    controlsReady.then(ready => {
      if (signal.aborted || id !== selectionId) return;
      if (ready && !preferences.matches) turnTo(destination);
      else settle();
    });
  }
  function chooseState(button) {
    state = state===button.dataset.state ? 'Normal' : button.dataset.state;
    stateButtons.forEach(item => item.setAttribute('aria-pressed',String(item.dataset.state===state)));
    showStill();
  }
  phaseButtons.forEach(button => button.addEventListener('click',() => choosePhase(button), {signal}));
  stateButtons.forEach(button => button.addEventListener('click',() => chooseState(button), {signal}));
  preferences.addEventListener('change',() => { if (preferences.matches) settle(); }, {signal});
  signal.addEventListener('abort', () => cancelAnimationFrame(frameId), {once:true});
}

customElements.define('lab-protocol', class extends HTMLElement {
  static backgroundImages() {
    const names=['Before','After'].flatMap(side=>['Normal','Self','Other'].map(state=>side+state));
    return [...names,'captionLost'].map(name=>'assets/lab/protocol/'+name+'.png');
  }
  connectedCallback() {
    if (!this.hasAttribute('data-read-ahead')) this.prepareMedia();
  }

  prepareMedia() {
    if (this.controller) return;
    this.controller = new AbortController();
    mountLinkProtocol(this, this.controller.signal);
  }

  disconnectedCallback() {
    this.controller?.abort();
    this.controller = null;
  }
});
