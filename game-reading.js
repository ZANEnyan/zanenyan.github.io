const gameReading=(()=>{
 const flow=document.querySelector('#game-flow'),hero=document.querySelector('#game-hero');
 const detail=document.querySelector('#game-detail');
 const landing=document.querySelector('#game-landing'),boundary=document.querySelector('#game-boundary');
 let wave=null,frame=0,width=0,height=0,boundaryEnd=0;
 let chapterObserver=null;
 let visibleObserver=null,sectionObserver=null;
 let layoutDelay=0,dotTimer=0;
 function watchImages(node){
  if(!visibleObserver)return;
  for(const img of node.querySelectorAll('img[src]'))visibleObserver.observe(img);
 }
 function prepareMedia(group){
  if(!group.hasAttribute('data-read-ahead'))return;
  for(const media of group.querySelectorAll('[data-read-src]')){
   media.setAttribute(media.localName==='image'?'href':'src',media.dataset.readSrc);
   media.removeAttribute('data-read-src');
  }
  group.prepareMedia?.();
  watchImages(group);
  group.removeAttribute('data-read-ahead');
  chapterObserver?.unobserve(group);
 }
 function observeMedia(viewHeight=flow.clientHeight){
  chapterObserver?.disconnect();visibleObserver?.disconnect();sectionObserver?.disconnect();
  chapterObserver=new IntersectionObserver(entries=>{
   for(const entry of entries)if(entry.isIntersecting && detail.contains(entry.target))prepareMedia(entry.target);
  },{root:flow,rootMargin:viewHeight+'px 0px'});
  for(const group of detail.querySelectorAll('[data-read-ahead]'))chapterObserver.observe(group);
  visibleObserver=new IntersectionObserver((entries,observer)=>{
   for(const entry of entries){
    if(!entry.isIntersecting || !detail.contains(entry.target))continue;
    const image=entry.target;
    image.fetchPriority='high';
    projectMedia.need(image);
    observer.unobserve(image);
   }
  },{root:flow});
  watchImages(detail);
  // Observe sections for their full lifetime, including return trips and text-only sections.
  const sections=[...detail.querySelectorAll('section[aria-labelledby]')];
  sectionObserver=new IntersectionObserver((entries,observer)=>{
   if(observer!==sectionObserver)return;
   const line=flow.getBoundingClientRect().top+viewHeight*.42;
   let current;
   for(let i=sections.length-1;i>=0;i--){
    const rect=sections[i].getBoundingClientRect();
    if(rect.top<=line+2 && rect.bottom>=line-2){current=sections[i];break}
   }
   if(current)projectMedia.focus(detail.dataset.gameId,current.getAttribute('aria-labelledby'));
  },{root:flow,rootMargin:'-'+Math.floor(viewHeight*.42-1)+'px 0px -'+Math.floor(viewHeight*.58-1)+'px 0px'});
  for(const section of sections)sectionObserver.observe(section);
 }
 function prepareFocusedMedia(event){
  const group=event.target.closest('[data-read-ahead]');
  if(group)prepareMedia(group);
 }
 detail.addEventListener('focusin',prepareFocusedMedia,true);
 detail.addEventListener('click',prepareFocusedMedia,true);

 let dotModule,layoutFrame=0,pending=[],coverImage,coverTimer;
 function planCover(id){
  clearTimeout(coverTimer);
  if(!id){coverImage=null;return}
  coverTimer=setTimeout(()=>{
   if(document.hidden || navigator.connection?.saveData)return;
   const src=document.getElementById('project-'+id)?.content.querySelector('img[fetchpriority=high]');
   if(!src)return;
   if(id==='lab')loadDots();
   const img=new Image();
   img.decoding='async';img.fetchPriority='low';
   img.sizes=src.sizes;img.srcset=src.srcset;img.src=src.getAttribute('src');
   coverImage=img;
   img.decode().catch(()=>{});
  },180);
 }
 // Keep the complete structure and its accessible IDs. Lay out offscreen
 // chapters in order, at most one per frame, while the opening is visible.
 function flushLayout(all=true,target=null){
  clearTimeout(layoutDelay);
  cancelAnimationFrame(layoutFrame);layoutFrame=0;
  while(pending.length){
   const next=pending.shift();
   next.removeAttribute('data-layout-pending');
   if(!all || (target && next.contains(target)))break;
  }
  if(pending.length)layoutFrame=requestAnimationFrame(()=>flushLayout(false));
 }
 function stageChapters(fragment){
  const body=fragment.querySelector('.folio-inner') || fragment.querySelector('.lab-story');
  if(!body)return;
  pending=Array.from(body.children).slice(1);
  for(const el of pending)el.setAttribute('data-layout-pending','');
 }
 function beginLayout(){
  if(!pending.length)return;
  // Let the first cover composite settle before exposing distant sections.
  layoutDelay=setTimeout(()=>{layoutDelay=0;layoutFrame=requestAnimationFrame(()=>flushLayout(false))},320);
 }
 flow.addEventListener('scroll',()=>{
  if(!pending.length)return;
  if(flow.scrollTop+flow.clientHeight*1.8>=detail.offsetHeight)flushLayout(false);
  else if(layoutDelay && flow.scrollTop>0)flushLayout(false);
 },{passive:true});
 flow.addEventListener('keydown',e=>{
  if(!pending.length)return;
  if(e.key==='End' || e.key==='Tab' || ((e.ctrlKey || e.metaKey) && e.key==='f'))flushLayout();
  else if(layoutDelay && ['PageDown','ArrowDown',' '].includes(e.key))flushLayout(false);
 },true);

 function loadDots(){
  return dotModule ||= import('./lab-dot-field.js?v=4').catch(error=>{
   dotModule=null;console.warn('L.A.B. background unavailable',error);
  });
 }
 function primeWave(){
  if(!hasTimeline || typeof createA24Dissolve!=='function')return;
  if(flow.clientHeight && boundary.clientWidth && !flow.hasAttribute('data-reading'))
   createA24Dissolve(boundary,hero,flow).measure(flow.clientHeight,true);
 }
 // Resolve the first real project fonts while other entry work is underway.
 function primeType(){
  for(const font of ['500 20px "LAB Gotham"','900 30px "LAB Gotham"','500 20px "LAB Montserrat"','900 40px "LAB Montserrat"'])
   document.fonts.load(font).catch(()=>{});
 }
 window.addEventListener('site-ready',()=>{
  if(portfolioGames[0]?.id==='lab')loadDots();
 },{once:true});
 // Prepare only the selected project underneath the running 3D scene.
 // Keep the cover laid out but inert; the wave, lift and scroll remain locked
 // to the actual mechanical handoff. A cancelled load never opens the article.
 let prepareFrame=0;
 function discardPreview(){
  cancelAnimationFrame(prepareFrame);prepareFrame=0;
  if(!detail.hasAttribute('data-staged'))return;
  detail.replaceChildren();
  detail.removeAttribute('data-staged');detail.inert=false;
  pending=[];
 }
 function prepare(gameId){
  discardPreview();
  if(!reduced.matches)prepareFrame=requestAnimationFrame(()=>{
   prepareFrame=0;
   if(stage.dataset.discs!=='inserting' || !detail.hidden)return;
   const project=document.getElementById('project-'+gameId);
   if(!project)return;
   const fragment=project.content.cloneNode(true);
   stageChapters(fragment);
   detail.inert=true;detail.dataset.staged=gameId;
   detail.replaceChildren(fragment);
  });
  clearTimeout(coverTimer);
  if(gameId==='lab')loadDots();
  projectMedia.focus(gameId);
  const cover=document.getElementById('project-'+gameId)?.content.querySelector('img[fetchpriority=high]');
  if(cover)projectMedia.need(cover);
 }
 function draw(now){
  frame=0;
  if(!wave || document.hidden || !height)return;
  const scroll=Math.max(0,flow.scrollTop);
  if(scroll>=height && hero.contains(document.activeElement))flow.focus({preventScroll:true});
  hero.inert=scroll>=height;
  if(scroll>=boundaryEnd){wave.pause();return}
  wave.draw(now,scroll,reduced.matches);
  if(scroll>.78*height)queueNavSurfaces();
  if(!reduced.matches)schedule();
 }
 function schedule(){
  if(wave && !frame && !document.hidden)frame=requestAnimationFrame(draw);
 }
 function measure(){
  if(!wave || (width===flow.clientWidth && height===flow.clientHeight))return;
  width=flow.clientWidth;height=flow.clientHeight;
  const lift=landing.offsetHeight-height;
  wave.measure(height);
  boundaryEnd=boundary.offsetHeight-lift;
  schedule();
 }
 function pointer(event){
  if(wave && !reduced.matches && !document.hidden && flow.scrollTop<boundaryEnd)wave.pointer(event);
 }
 let observedHeight=0;
 new ResizeObserver(()=>{
  measure();
  if(observedHeight!==flow.clientHeight){
   observedHeight=flow.clientHeight;
   if(flow.hasAttribute('data-reading'))observeMedia(observedHeight);
  }
 }).observe(flow);
 detail.addEventListener('click',event=>{
  const control=event.target.closest(':is(.lab-index,.folio-index) button[aria-controls]');
  if(!control)return;
  const chapter=document.getElementById(control.getAttribute('aria-controls'));
  if(!chapter || !detail.contains(chapter))return;
  if(chapter.closest('[data-layout-pending]'))flushLayout(true,chapter);
  projectMedia.focus(detail.dataset.gameId,chapter.id);
  const firstImage=chapter.closest('section')?.querySelector(':is(img[src], [data-read-src], .lab-zoom[href]):not([aria-hidden="true"] *)');
  if(firstImage)projectMedia.need(firstImage,'chapter-jump');
  const top=flow.scrollTop+chapter.getBoundingClientRect().top-flow.getBoundingClientRect().top
   -parseFloat(getComputedStyle(chapter).scrollMarginBlockStart);
  if(readingScroll)readingScroll.scrollTo(top,{immediate:true});
  else flow.scrollTop=top;
  chapter.focus({preventScroll:true});
 });
 flow.addEventListener('scroll',schedule,{passive:true});
 reduced.addEventListener('change',schedule);
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){cancelAnimationFrame(frame);frame=0;wave?.pause()}
  else schedule();
 });

 let mountLife;
 function open(gameId,direct=false){
  mountLife=new AbortController();
  flow.toggleAttribute('data-direct',direct);
  projectMedia.focus(gameId);
  resetScrollNav();
  detail.dataset.gameId=gameId;
  const project=document.getElementById('project-'+gameId);
  detail.parentElement.toggleAttribute('data-project',Boolean(project));
  if(!direct && detail.dataset.staged===gameId){
   detail.removeAttribute('data-staged');detail.inert=false;
  }else if(project){
   discardPreview();
   const fragment=project.content.cloneNode(true);
   if(!direct)stageChapters(fragment);
   detail.replaceChildren(fragment);
  }
  if(!direct)beginLayout();
  if(gameId==='lab' && project){
   const story=detail.querySelector('.lab-story');
   const attachDots=()=>{
    flow.removeEventListener('scroll',attachDots);
    clearTimeout(dotTimer);
    loadDots().then(module=>{
     if(story?.isConnected)module?.mountLabDots(story);
    }).catch(error=>console.warn('L.A.B. background unavailable',error));
   };
   if(direct)attachDots();
   else{
    dotTimer=setTimeout(attachDots,490);
    flow.addEventListener('scroll',attachDots,{once:true,signal:mountLife.signal});
   }
  }
  detail.hidden=false;
  flow.setAttribute('data-reading','');
  // Expose the footer before the first layout read so Lenis and the media
  // observers see the same dimensions without an intermediate layout pass.
  updateFooter();
  flow.scrollTop=0;
  observeMedia();
  if(!direct && hasTimeline && typeof createA24Dissolve==='function')wave=createA24Dissolve(boundary,hero,flow);
  if(!direct && !wave)boundary.style.clipPath='inset(0 0 calc(100% - 100svh) 0)';
  writeRoute('project/'+gameId);
  measure();
  window.addEventListener('pointermove',pointer,{passive:true});
  queueNavSurfaces();
 }
 function close(){
  discardPreview();
  mountLife?.abort();clearTimeout(layoutDelay);clearTimeout(dotTimer);
  sectionObserver?.disconnect();sectionObserver=null;
  clearTimeout(coverTimer);coverImage=null;
  cancelAnimationFrame(layoutFrame);layoutFrame=0;pending=[];
  visibleObserver?.disconnect();visibleObserver=null;
  chapterObserver?.disconnect();chapterObserver=null;
  flow.removeAttribute('data-direct');
  cancelAnimationFrame(frame);frame=0;
  window.removeEventListener('pointermove',pointer);
  wave?.dispose();wave=null;width=height=0;
  hero.inert=false;
  flow.scrollTop=0;flow.removeAttribute('data-reading');
  detail.hidden=true;
  detail.replaceChildren();detail.parentElement.removeAttribute('data-project');
  updateFooter();
  delete detail.dataset.gameId;
  boundary.style.removeProperty('clip-path');
  resetScrollNav();
 }
 return {prepare,discardPreview,open,close,primeWave,primeType,planCover,readAhead:projectMedia.focus};
})();

window.readerReady=typeof navigateTo==='function' && typeof portfolioGames!=='undefined' && typeof hasTimeline!=='undefined';
