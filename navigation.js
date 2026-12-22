const main = document.querySelector('main');
const heading = document.querySelector('h1');
const word = document.querySelector('#word');
const headingArt = heading.querySelector('svg');
const homeButton = document.querySelector('#home');
const dockArt = homeButton.querySelector('svg');
const dockWord = dockArt.querySelector('use');
const sectionButtons = Array.from(document.querySelectorAll('.nav-label'));
const navigationLabels = document.querySelectorAll('use[data-slot]');
const footerWord = document.querySelector('.footer-word use');
const siteFooter = document.querySelector('#site-footer');
const footerButtons = Array.from(siteFooter.querySelectorAll('button[data-view]'));
const gameFlow = document.querySelector('#game-flow');
const topNav = document.querySelector('nav[aria-label="Portfolio"]');
const stage = document.querySelector('#stage');
const gamePanel = document.querySelector('#panel');
const gameStatus = document.querySelector('#status');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const wordmarks = ['en','th','fr','ko','ar','cs','ru','ja','zh-Hant','zh-Hans'];
const englishHold = 4200, fastestCut = 125, slowestCut = 720;
const nameAsset = '#';
let wordFrame = 0, wordTimer;
let currentView = 'home', flight = null;
let setGameCamera = null, resumeConsole = null, gameUnavailable = false;
let directProjects=false;
const choices=document.querySelector('#project-choices');
function showProjectAccess(selectedId){
 stage.setAttribute('data-unavailable','');
 // Keep the static console as the accessible project shortcut in reading mode.
 if(!stage.querySelector('#view-projects')){
  stage.removeAttribute('tabindex');
  stage.setAttribute('role','region');
  stage.setAttribute('aria-label','PlayStation');
  const shortcut=document.createElement('button');
  shortcut.type='button';
  shortcut.id='view-projects';
  shortcut.setAttribute('aria-label','View projects');
  shortcut.onclick=()=>{
   if(currentView==='games' && choices.childElementCount)choices.querySelector('button')?.focus();
   else showProjects();
  };
  stage.append(shortcut);
 }
 if(currentView==='games' && !directProjects)showProjects(selectedId);
}
function showProjects(selectedId){
 directProjects=true;
 if(currentView!=='games')navigateTo('games');
 if(gameFlow.hasAttribute('data-reading'))gameReading.close();
 const available=portfolioGames.filter(game=>document.getElementById('project-'+game.id));
 const read=game=>{
  gamePanel.hidden=true;
  gameReading.prepare(game.id);
  gameReading.open(game.id,true);
  gameFlow.focus({preventScroll:true});
 };
 const requested=available.find(game=>game.id===selectedId);
 if(requested){read(requested);return}
 writeRoute('games');
 if(available.length===1){read(available[0]);return}
 gamePanel.hidden=false;gameStatus.textContent='Projects';
 choices.replaceChildren(...available.map(game=>{
  const button=document.createElement('button');
  button.dataset.gameId=game.id;
  const item=document.createElement('div');
  const name=document.createElement('span');
  const details=document.createElement('small');
  name.textContent=game.title;
  if(game.featured){
   name.className='featured';
   button.setAttribute('aria-label',game.title+', featured project');
  }
  details.id='choice-'+game.id;
  details.textContent=game.genre || '';
  if(game.year){
   const year=document.createElement('span');
   year.textContent=(game.genre?' · ':'')+game.year;
   details.append(year);
  }
  button.setAttribute('aria-describedby',details.id);
  button.append(name);
  button.onclick=()=>read(game);
  item.append(button,details);
  return item;
 }));
 choices.querySelector('button')?.focus();
}
let returnToGameDiscs = null;
const hasTimeline=Boolean(window.gsap && window.ScrollTrigger);
if(hasTimeline){
 gsap.registerPlugin(ScrollTrigger);
 gsap.ticker.lagSmoothing(0);
}
let readingScroll=null;
function tickReadingScroll(seconds){readingScroll?.raf(seconds*1000)}
function setReadingScroll(panel){
 const wrapper=reduced.matches || !hasTimeline || !window.Lenis ? null : panel;
 if((readingScroll?.options.wrapper || null)===wrapper)return;
 gsap.ticker.remove(tickReadingScroll);
 readingScroll?.destroy();readingScroll=null;
 if(!wrapper)return;
 const coarse=matchMedia('(pointer:coarse)').matches;
 // Staged chapters change scrollHeight without resizing the fixed viewport.
 // Read the live limit so the wheel and chapter links can reach the footer.
 readingScroll=new Lenis({wrapper,content:wrapper,naiveDimensions:true,lerp:coarse?1:.165,
  wheelMultiplier:coarse?1:1.25,touchMultiplier:1,allowNestedScroll:true});
 readingScroll.on('scroll',ScrollTrigger.update);
 gsap.ticker.add(tickReadingScroll);
}

function updateFooter(){
 const page=document.getElementById(currentView+'-view');
 const host=page || gameFlow;
 if(siteFooter.parentElement!==host)host.append(siteFooter);
 siteFooter.hidden=!(page || (currentView==='games' && gameFlow.hasAttribute('data-reading')));
 setReadingScroll(siteFooter.hidden?null:host);
 for(const button of footerButtons){
  if(button.dataset.view===currentView)button.setAttribute('aria-current','page');
  else button.removeAttribute('aria-current');
 }
}
reduced.addEventListener('change',updateFooter);
// A section may specify one background or three, ordered left / centre / right.
// Busy surfaces use the same foreground contrast as their solid counterparts.
let discSurfaceAt=null,surfaceTimer=0,lastSurfaceUpdate=-Infinity;
function refreshNavSurfaces(){
 clearTimeout(surfaceTimer);
 surfaceTimer=0;
 lastSurfaceUpdate=performance.now();
 const flow=document.querySelector('#game-flow');
 const reading=flow.hasAttribute('data-reading');
 for(const [column,label] of sectionButtons.entries()){
  const button=label.inert?homeButton:label;
  const ink=button.querySelector('use').getBoundingClientRect();
  const slot=button.getBoundingClientRect();
  const x=ink.width?ink.x+ink.width/2:slot.x+slot.width/2;
  const y=topNav.offsetTop+slot.height/2;
  let tone='light';
  if(currentView==='games' && reading){
   const surface=document.elementsFromPoint(x,y).find(el=>el.hasAttribute('data-nav-surface'));
   const tones=surface?.dataset.navSurface.trim().split(/\s+/);
   tone=tones?.[column] || tones?.[0] || 'light';
  }else if(currentView==='games' && discSurfaceAt){
   tone=discSurfaceAt(x,y,ink.width || slot.width);
  }
  if(button.dataset.surface!==tone)button.dataset.surface=tone;
 }
}
function queueNavSurfaces(){
 if(surfaceTimer)return;
 surfaceTimer=setTimeout(refreshNavSurfaces,Math.max(0,100-(performance.now()-lastSurfaceUpdate)));
}
window.addEventListener('resize',queueNavSurfaces);
window.addEventListener('load',queueNavSurfaces);

// Listen to the panel that actually scrolls. Wheel events on the disc rack
// change the selected game without changing the panel's vertical position.
let navPreviousY=0,navReversalOrigin=0;
function resetScrollNav(){
 navPreviousY=navReversalOrigin=0;
 topNav.removeAttribute('data-scroll-hidden');
}
for(const panel of document.querySelectorAll('#game-flow,.page')){
 panel.addEventListener('scroll',()=>{
  const reading=panel.id==='game-flow' ? panel.hasAttribute('data-reading') : panel.hasAttribute('data-open');
  if(!reading)return;
  const y=Math.max(0,Math.min(panel.scrollTop,panel.scrollHeight-panel.clientHeight));
  if(y<=50 || (y<navPreviousY && navReversalOrigin-y>=6))topNav.removeAttribute('data-scroll-hidden');
  else if(y>navPreviousY && y>50)topNav.setAttribute('data-scroll-hidden','');
  if(y>=navPreviousY || !topNav.hasAttribute('data-scroll-hidden'))navReversalOrigin=y;
  navPreviousY=y;
  queueNavSurfaces();
 },{passive:true});
}
topNav.addEventListener('focusin',()=>topNav.removeAttribute('data-scroll-hidden'));

function showWordmark(){
 const id = wordmarks[wordFrame];
 word.setAttribute('href', nameAsset + id);
 dockWord.setAttribute('href', nameAsset + id);
 footerWord.setAttribute('href',nameAsset + id);
 if(flight)flight.word.setAttribute('href', nameAsset + id);
 for(const label of navigationLabels){
  label.setAttribute('href','#' + label.dataset.slot + '-' + id);
 }
 queueNavSurfaces();
 if(reduced.matches || document.hidden || document.documentElement.classList.contains('site-starting'))return;
 const progress = (wordFrame - 1) / (wordmarks.length - 2);
 const hold = wordFrame === 0 ? englishHold : fastestCut * Math.pow(slowestCut / fastestCut,progress);
 wordTimer = setTimeout(()=>{
  wordFrame = (wordFrame + 1) % wordmarks.length;
  showWordmark();
 },hold);
}

function restartWordmarks(startFrame = 0){
 clearTimeout(wordTimer);
 wordFrame = reduced.matches ? 0 : startFrame;
 showWordmark();
}

// The return button occupies the same spot as the section just tapped. The
// browser can dispatch the touch's compatibility click to that new button.
let handledTouch=false;
document.addEventListener('pointerdown',()=>{handledTouch=false},true);
document.addEventListener('click',event=>{
 if(!handledTouch || event.detail===0)return;
 handledTouch=false;
 event.preventDefault();
 event.stopImmediatePropagation();
},true);

function bindControl(button,command,signal){
 let start = null;
 button.addEventListener('pointerdown',event=>{
  start = event.pointerType === 'touch' && event.isPrimary
   ? {id:event.pointerId,x:event.clientX,y:event.clientY} : null;
 },{signal});
 button.addEventListener('pointercancel',()=>{start=null},{signal});
 button.addEventListener('pointerup',event=>{
  if(!start || event.pointerId !== start.id)return;
  const distance = Math.hypot(event.clientX-start.x,event.clientY-start.y);
  start=null;handledTouch=true;
  const rect=button.getBoundingClientRect();
  if(distance<10 && event.clientX>=rect.left && event.clientX<=rect.right &&
     event.clientY>=rect.top && event.clientY<=rect.bottom)command();
 },{signal});
 button.addEventListener('click',command,{signal});
}

function endFlight(){
 if(!flight)return;
 const previous=flight;
 flight=null;
 previous.animation.onfinish=null;
 previous.animation.cancel();
 previous.art.remove();
 delete main.dataset.flying;
}

function moveSignature(start,finish,duration){
 if(reduced.matches || document.hidden || !start.width || !finish.width)return;
 // Render at the larger endpoint's resolution throughout the flight, even on the way home.
 const width=Math.max(start.width,finish.width),height=Math.max(start.height,finish.height);
 const art=dockArt.cloneNode(true);
 art.setAttribute('class','signature-flight');
 art.style.width=width+'px';
 art.style.height=height+'px';
 main.append(art);
 main.dataset.flying='';
 const transform=rect=>'translate('+rect.left+'px,'+rect.top+'px) scale('+rect.width/width+','+rect.height/height+')';
 const animation=art.animate([{transform:transform(start)},{transform:transform(finish)}],
  {duration,easing:'cubic-bezier(.32,.03,.18,1)',fill:'both'});
 flight={art,word:art.querySelector('use'),animation};
 animation.onfinish=()=>{if(flight?.animation===animation)endFlight()};
}

function navigateTo(next){
 if(next===currentView)return;
 resetScrollNav();
 // A footer action can switch sections while the header is still sliding back.
 // Measure both ends of the signature flight in their final navigation slots.
 for(const animation of topNav.getAnimations())animation.finish();
 const previous=currentView;
 if(directProjects && next!=='games'){
  directProjects=false;gameReading.close();choices.replaceChildren();
 }
 gamePanel.hidden=true;
 const source=flight?.art || (previous==='home'?headingArt:dockArt);
 const start=source.getBoundingClientRect();
 endFlight();
 currentView=next;
 writeRoute(next);
 if(next==='home' || (next==='games' && !directProjects))window.ensureConsole?.();
 gameReading.readAhead(next==='home' || next==='games' ? portfolioGames[0]?.id : null);
 main.dataset.view=next;
 updateFooter();
 const atHome=next==='home';
 heading.hidden=!atHome;
 homeButton.hidden=atHome;
 if(!atHome)homeButton.dataset.slot=next;
 for(const button of sectionButtons)button.inert=(button.id===next);
 refreshNavSurfaces();
 for(const page of document.querySelectorAll('.page')){
  const open=page.id===next+'-view';
  page.inert=!open;
  page.toggleAttribute('data-open',open);
  if(open)page.scrollTop=0;
 }
 const wasInert=stage.inert;
 stage.inert=next==='contact' || next==='resume';
 if(wasInert && !stage.inert)resumeConsole?.();
 const target=atHome?headingArt:dockArt;
 moveSignature(start,target.getBoundingClientRect(),
  previous==='home'?820:atHome?740:500);
 (atHome?document.getElementById(previous):homeButton).focus({preventScroll:true});

 if(previous==='games' || next==='games'){
  gamePanel.hidden=true;
  if(directProjects)return;
  if(setGameCamera)setGameCamera(next==='games');
  else if(next==='games'){
   if(gameUnavailable)showProjects();
   else{gamePanel.hidden=false;gameStatus.textContent='Loading console…'}
  }
 }
}

for(const button of sectionButtons)bindControl(button,()=>navigateTo(button.id));
bindControl(homeButton,()=>navigateTo('home'));
for(const button of footerButtons){
 bindControl(button,()=>{
  const target=button.dataset.view;
  if(target!==currentView){navigateTo(target);return}
  if(target==='games'){toRack();return}
  const page=button.closest('.page');
  if(page){
   page.querySelector('h2').focus({preventScroll:true});
   page.scrollTo({top:0,behavior:reduced.matches?'instant':'smooth'});
  }
 });
}
document.addEventListener('keydown',event=>{
 if(event.key==='Escape' && currentView!=='home'){event.preventDefault();navigateTo('home')}
});
window.addEventListener('resize',endFlight);
reduced.addEventListener('change',()=>{endFlight();restartWordmarks()});
document.addEventListener('visibilitychange',()=>{
 endFlight();
 clearTimeout(wordTimer);
 if(!document.hidden)showWordmark();
});
// Continue the loader's language cuts immediately. The usual English hold
// starts when the cycle first wraps back to the English signature.
if(document.documentElement.classList.contains('site-starting')){
 window.addEventListener('site-ready',()=>restartWordmarks(1),{once:true});
}else{
 restartWordmarks(1);
}

// Shareable hash routes also work on static hosts and under a project subpath.
let restoringRoute=false;
function writeRoute(route,replace=false){
 if(restoringRoute)return;
 const hash=route==='home'?'':'#'+route;
 if(location.hash===hash)return;
 const fromRack=route.startsWith('project/') && location.hash==='#games';
 if(replace && route==='games' && history.state?.fromRack && history.state.route===location.hash.slice(1)){
  history.back();
  return;
 }
 history[replace?'replaceState':'pushState']({route,fromRack},'',location.pathname+location.search+hash);
}
function toRack(){
 if(directProjects){
  gameReading.close();choices.replaceChildren();
  if(!setGameCamera){
   if(gameUnavailable){showProjects();return}
   directProjects=false;
   writeRoute('games',true);
   gamePanel.hidden=false;gameStatus.textContent='Loading console…';
   window.ensureConsole?.();return;
  }
  directProjects=false;gamePanel.hidden=true;
  writeRoute('games',true);setGameCamera(true);
 }else returnToGameDiscs?.();
}
function restoreRoute(){
 const route=location.hash.slice(1);
 const id=route.startsWith('project/') && route.slice(8);
 restoringRoute=true;
 try{
  if(id && portfolioGames.some(g=>g.id===id)){
   if(gameFlow.hasAttribute('data-reading') && document.getElementById('game-detail').dataset.gameId===id)return;
   if(currentView==='games' && !directProjects)setGameCamera?.(false);
   showProjects(id);
  }else if(route==='games' && currentView==='games'){
   if(gameFlow.hasAttribute('data-reading'))toRack();
  }else navigateTo(['games','resume','contact'].includes(route)?route:'home');
 }finally{restoringRoute=false}
}
window.addEventListener('site-ready',()=>{
 restoreRoute();
 window.addEventListener('hashchange',restoreRoute);
},{once:true});
