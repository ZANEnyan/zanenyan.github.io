const gameReading=(()=>{
 const flow=document.querySelector('#game-flow'),hero=document.querySelector('#game-hero');
 const detail=document.querySelector('#game-detail');
 const landing=document.querySelector('#game-landing'),boundary=document.querySelector('#game-boundary');
 let wave=null,frame=0,width=0,height=0,boundaryEnd=0;
 let chapterObserver=null;
 let visibleObserver=null;
 function prepareMedia(group){
  if(!group.hasAttribute('data-read-ahead'))return;
  for(const media of group.querySelectorAll('[data-read-src]')){
   media.setAttribute(media.localName==='image'?'href':'src',media.dataset.readSrc);
   media.removeAttribute('data-read-src');
  }
  group.prepareMedia?.();
  group.removeAttribute('data-read-ahead');
  chapterObserver?.unobserve(group);
 }
 function observeMedia(){
  chapterObserver=new IntersectionObserver(entries=>{
   for(const entry of entries)if(entry.isIntersecting && detail.contains(entry.target))prepareMedia(entry.target);
  },{root:flow,rootMargin:flow.clientHeight+'px 0px'});
  for(const group of detail.querySelectorAll('[data-read-ahead]'))chapterObserver.observe(group);
  visibleObserver=new IntersectionObserver((entries,observer)=>{
   for(const entry of entries){
    if(!entry.isIntersecting || !detail.contains(entry.target))continue;
    const image=entry.target;
    const section=image.closest('section[aria-labelledby]');
    if(section)projectMedia.focus(detail.dataset.gameId,section.getAttribute('aria-labelledby'));
    image.fetchPriority='high';
    projectMedia.need(image);
    observer.unobserve(image);
   }
  },{root:flow});
  for(const image of detail.querySelectorAll('img[src]'))visibleObserver.observe(image);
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
 function flushLayout(all=true){
  cancelAnimationFrame(layoutFrame);layoutFrame=0;
  while(pending.length){
   pending.shift().removeAttribute('data-layout-pending');
   if(!all)break;
  }
  if(pending.length)layoutFrame=requestAnimationFrame(()=>flushLayout(false));
 }
 function stageChapters(fragment){
  const body=fragment.querySelector('.folio-inner') || fragment.querySelector('.lab-story');
  if(!body)return;
  pending=Array.from(body.children).slice(1);
  for(const el of pending)el.setAttribute('data-layout-pending','');
  layoutFrame=requestAnimationFrame(()=>{
   if(pending.length)layoutFrame=requestAnimationFrame(()=>flushLayout(false));
  });
 }
 flow.addEventListener('scroll',()=>{
  if(pending.length && flow.scrollTop>0)flushLayout();
 },{passive:true});
 flow.addEventListener('keydown',()=>{if(pending.length)flushLayout()},true);

 function loadDots(){
  return dotModule ||= import('./lab-dot-field.js?v=4').catch(error=>{
   dotModule=null;console.warn('L.A.B. background unavailable',error);
  });
 }
 function primeWave(){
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
 function prepare(gameId){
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
 new ResizeObserver(measure).observe(flow);
 detail.addEventListener('click',event=>{
  const control=event.target.closest(':is(.lab-index,.folio-index) button[aria-controls]');
  if(!control)return;
  const chapter=document.getElementById(control.getAttribute('aria-controls'));
  if(!chapter || !detail.contains(chapter))return;
  flushLayout();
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

 function open(gameId,direct=false){
  flow.toggleAttribute('data-direct',direct);
  projectMedia.focus(gameId);
  resetScrollNav();
  detail.dataset.gameId=gameId;
  const project=document.getElementById('project-'+gameId);
  detail.parentElement.toggleAttribute('data-project',Boolean(project));
  if(project){
   const fragment=project.content.cloneNode(true);
   if(!direct)stageChapters(fragment);
   detail.replaceChildren(fragment);
  }
  if(gameId==='lab' && project){
   const story=detail.querySelector('.lab-story');
   loadDots().then(module=>{
    if(story?.isConnected)module?.mountLabDots(story);
   }).catch(error=>console.warn('L.A.B. background unavailable',error));
  }
  detail.hidden=false;
  flow.setAttribute('data-reading','');
  observeMedia();
  updateFooter();
  flow.scrollTop=0;
  if(!direct)wave=createA24Dissolve(boundary,hero,flow);
  measure();
  window.addEventListener('pointermove',pointer,{passive:true});
  queueNavSurfaces();
 }
 function close(){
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
 return {prepare,open,close,primeWave,primeType,planCover,readAhead:projectMedia.focus};
})();
