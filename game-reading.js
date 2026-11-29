const gameReading=(()=>{
 const flow=document.querySelector('#game-flow'),hero=document.querySelector('#game-hero');
 const detail=document.querySelector('#game-detail');
 const landing=document.querySelector('#game-landing'),boundary=document.querySelector('#game-boundary');
 let wave=null,frame=0,width=0,height=0,boundaryEnd=0;

 function prepare(gameId){
  const cover=document.getElementById('project-'+gameId)?.content.querySelector('img[fetchpriority=high]');
  if(!cover || document.getElementById('cover-preload-'+gameId))return;
  const link=document.createElement('link');
  link.id='cover-preload-'+gameId;link.rel='preload';link.as='image';
  link.href=cover.getAttribute('src');link.imageSrcset=cover.srcset;link.imageSizes=cover.sizes;
  document.head.append(link);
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
  wave.measure(height,lift);
  boundaryEnd=boundary.offsetHeight-lift;
  schedule();
 }
 function pointer(event){
  if(wave && !reduced.matches && !document.hidden && flow.scrollTop<boundaryEnd)wave.pointer(event);
 }
 new ResizeObserver(measure).observe(flow);
 detail.addEventListener('click',event=>{
  const control=event.target.closest('.lab-index button[aria-controls]');
  if(!control)return;
  const chapter=document.getElementById(control.getAttribute('aria-controls'));
  if(!chapter || !detail.contains(chapter))return;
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

 function open(gameId){
  resetScrollNav();
  detail.dataset.gameId=gameId;
  const project=document.getElementById('project-'+gameId);
  detail.parentElement.toggleAttribute('data-project',Boolean(project));
  if(project)detail.replaceChildren(project.content.cloneNode(true));
  detail.hidden=false;
  flow.setAttribute('data-reading','');
  updateFooter();
  flow.scrollTop=0;
  wave=createA24Dissolve(boundary,hero,flow);
  measure();
  window.addEventListener('pointermove',pointer,{passive:true});
  queueNavSurfaces();
 }
 function close(){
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
 return {prepare,open,close};
})();
