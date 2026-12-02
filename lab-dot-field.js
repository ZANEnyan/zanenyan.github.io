const pitch = 18;
const textFeather = 48;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const coolInks = [[152,82,67],[166,126,60],[100,149,131],[56,146,173],[67,104,186]];
const warmInks = [[79,97,154],[138,100,137],[182,91,97],[199,118,79]];
const textSelector = 'h1,h2,h3,h4,h5,h6,p,figcaption,dt,dd,li,small';
const mediaSelector = 'img,video,svg,iframe,pre,table,button,a,[role="img"],.screen';
const protectedContent = textSelector + ',' + mediaSelector;
const epoch = performance.now();

function inkAt(inks, t) {
  const index = Math.max(0, Math.min(1,t)) * (inks.length-1);
  const left = Math.floor(index), right = Math.min(left+1,inks.length-1);
  return inks[left].map((c,i) => c+(inks[right][i]-c)*(index-left));
}
function jitter(col,row,seed) {
  const n = Math.sin(col*78.233+row*31.417+seed*19.19)*43758.5453;
  return n-Math.floor(n)-.5;
}
function breath(elapsed,offset) {
  const phase=(elapsed/6800+offset)%1;
  const t=phase<.43 ? phase/.43 : (1-phase)/.57;
  const fullness=t*t*(3-2*t);
  return {exponent:1/(.66+.70*fullness)**2, density:.72+.44*fullness};
}
function nearestBand(distance,period) {
  return distance-Math.round(distance/period)*period;
}
function smooth(value) {
  const t=Math.max(0,Math.min(1,value));
  return t*t*(3-2*t);
}
// The gallery fits portraits and landscapes into the same slot. Only the painted
// image needs protection. The portfolio's contained images use percentage object positions.
function imageBounds(el,box,style) {
  if (style.objectFit!=='contain') return box;
  const w=el.naturalWidth || Number(el.getAttribute('width'));
  const h=el.naturalHeight || Number(el.getAttribute('height'));
  if (!w || !h) return box;
  const scale=Math.min(box.width/w,box.height/h);
  const [x,y]=style.objectPosition.split(' ');
  const left=box.left+(box.width-w*scale)*parseFloat(x)/100;
  const top=box.top+(box.height-h*scale)*parseFloat(y)/100;
  return new DOMRect(left,top,w*scale,h*scale);
}

class LabDotField extends HTMLElement {
  connectedCallback() {
    this.story=this.parentElement;
    this.flow=this.closest('#game-flow');
    this.intro=this.story.querySelector('.lab-premise');
    this.cover=this.story.querySelector('.lab-cover');
    this.nav=document.querySelector('nav[aria-label="Portfolio"]');
    this.viewport=document.createElement('div');
    this.viewport.className='dot-window';
    this.canvas=document.createElement('canvas');
    this.viewport.append(this.canvas);
    this.append(this.viewport);
    this.ctx=this.canvas.getContext('2d');
    if (!this.ctx) return;
    this.controller=new AbortController();
    const options={passive:true,signal:this.controller.signal};
    this.ranges=new WeakMap();
    this.nearby=new Set();
    this.rows=new Map();
    this.frame=0;
    this.invalidate=()=>{
      this.needsMask=true;
      this.schedule();
    };
    this.measurements=new IntersectionObserver(entries=>{
      for (const entry of entries) {
        if (entry.isIntersecting) this.nearby.add(entry.target);
        else this.nearby.delete(entry.target);
      }
      this.invalidate();
    },{root:this.flow,rootMargin:'140px 0px'});
    const watch=(node,added)=>{
      if (node.nodeType!==1 || this.contains(node)) return;
      const items=node.querySelectorAll(protectedContent);
      for (const el of node.matches(protectedContent) ? [node,...items] : items) {
        if (added) this.measurements.observe(el);
        else { this.measurements.unobserve(el); this.nearby.delete(el); }
      }
    };
    watch(this.story,true);
    this.mutations=new MutationObserver(changes=>{
      for (const change of changes) {
        if (this.contains(change.target)) continue;
        for (const node of change.addedNodes) watch(node,true);
        for (const node of change.removedNodes) watch(node,false);
      }
      this.needsMask=true;
      this.settleUntil=performance.now()+550;
      this.schedule();
    });
    this.mutations.observe(this.story,{childList:true,subtree:true,attributes:true,
      attributeFilter:['class','hidden','inert','aria-hidden','aria-pressed','data-phase']});
    // The draggable asset rail moves figures with inline transforms; the page itself stays still.
    const props=this.story.querySelector('lab-asset-rail .lab-props');
    if (props) {
      this.railMoves=new MutationObserver(this.invalidate);
      this.railMoves.observe(props,{subtree:true,attributes:true,attributeFilter:['style']});
    }
    this.sizes=new ResizeObserver(()=>{
      this.layoutDirty=true;
      this.invalidate();
    });
    for (const el of [this.viewport,this.intro,this.cover,this.story]) this.sizes.observe(el);
    this.flow.addEventListener('scroll',this.invalidate,{capture:true,...options});
    this.story.addEventListener('load',this.invalidate,{capture:true,...options});
    reducedMotion.addEventListener('change',this.invalidate,options);
    document.addEventListener('visibilitychange',()=>this.activity(),options);
    this.visibility=new IntersectionObserver(([entry])=>{
      this.inView=entry.isIntersecting;
      this.activity();
    },{root:this.flow});
    this.visibility.observe(this.viewport);
  }

  activity() {
    this.active=this.inView && !document.hidden;
    if (this.active) this.invalidate();
    else { cancelAnimationFrame(this.frame); this.frame=0; }
  }
  disconnectedCallback() {
    this.controller?.abort();
    this.measurements?.disconnect();
    this.mutations?.disconnect();
    this.railMoves?.disconnect();
    this.sizes?.disconnect();
    this.visibility?.disconnect();
    cancelAnimationFrame(this.frame);
    this.viewport.remove();
  }
  schedule() {
    if (this.active && !this.frame) this.frame=requestAnimationFrame(t=>this.paint(t));
  }
  size() {
    this.layoutDirty=false;
    const width=this.viewport.clientWidth, height=this.viewport.clientHeight;
    if (!width || !height) return;
    const origin=parseFloat(getComputedStyle(this.story).paddingTop)+this.cover.offsetHeight;
    const spread=Math.min(height,Math.max(height*.53,this.intro.offsetHeight+38));
    // A page turning farther down the article can change its height without
    // changing our bitmap. Preserve the paper and its in-progress transitions.
    if (this.width===width && this.height===height && this.introOrigin===origin && this.spread===spread) return;
    this.width=width;
    this.height=height;
    this.cols=Math.ceil(this.width/pitch);
    this.countY=Math.ceil(this.height/pitch)+1;
    this.canvas.width=this.cols;
    this.canvas.height=this.countY;
    this.canvas.style.width=this.cols*pitch+'px';
    this.canvas.style.height=this.countY*pitch+'px';
    this.pixels=this.ctx.createImageData(this.cols,this.countY);
    this.gain=new Float32Array(this.cols*this.countY);
    this.rows.clear();
    this.introOrigin=origin;
    this.spread=spread;
    this.period=Math.max(this.height*.95,this.spread*1.45);
    this.needsMask=true;
  }
  inksFor(row) {
    if (this.rows.has(row)) return this.rows.get(row);
    const y=row*pitch+10-this.introOrigin;
    const coldY=nearestBand(y-this.spread*.51,this.period)/this.spread;
    const warmY=nearestBand(y-this.spread*.90,this.period)/this.spread;
    const frequency=2*Math.PI*this.spread/this.period;
    const v=.51+Math.sin(frequency*coldY)/frequency;
    const w=.90+Math.sin(frequency*warmY)/frequency;
    const dots=[];
    for (let col=0;col<this.cols;col++) {
      const u=(col*pitch+10)/this.width;
      const cool=Math.exp(-(((u-.22)/.193)**2+(coldY/.46)**2));
      const warm=Math.exp(-(((u-.86)/.178)**2+(warmY/.33)**2));
      const hue=.18*jitter(col,row,7);
      const blue=inkAt(coolInks,.04+.92*v+.65*(u-.18)+.13*Math.sin(10*u+5*v-2.8)+hue);
      const red=inkAt(warmInks,.29+.55*w+.20*Math.sin(12*u+2*w)+hue);
      const mix=warm/(warm+cool+.00001);
      const ink=blue.map((c,i)=>Math.round(c+(red[i]-c)*mix));
      const strength=.90+.24*jitter(col,row,11);
      dots.push({ink,cool,warm,strength,open:undefined});
    }
    this.rows.set(row,dots);
    return dots;
  }
  shade(rect,origin,shift,feather=textFeather) {
    const x0=rect.left-origin.left-10, x1=rect.right-origin.left-10;
    const y0=rect.top-origin.top+shift-10, y1=rect.bottom-origin.top+shift-10;
    const margin=feather+8;
    const left=Math.max(0,Math.ceil((x0-margin)/pitch)),right=Math.min(this.cols-1,Math.floor((x1+margin)/pitch));
    const top=Math.max(0,Math.ceil((y0-margin)/pitch)),bottom=Math.min(this.countY-1,Math.floor((y1+margin)/pitch));
    for (let row=top;row<=bottom;row++) {
      for (let col=left;col<=right;col++) {
        const i=row*this.cols+col;
        if (this.gain[i]===0) continue;
        const dx=Math.max(0,x0-col*pitch,col*pitch-x1);
        const dy=Math.max(0,y0-row*pitch,row*pitch-y1);
        const t=Math.max(0,Math.min(1,(Math.hypot(dx,dy)-8)/feather));
        this.gain[i]=Math.min(this.gain[i],t*t*(3-2*t));
      }
    }
  }
  mask(origin,shift) {
    this.gain.fill(1);
    for (const el of this.nearby) {
      if (!el.isConnected || el.closest('[hidden],.sr-only,dialog:not([open])')) continue;
      const style=getComputedStyle(el);
      if (style.visibility==='hidden') continue;
      // Let the actual picture or its SVG reserve its footprint inside a zoom link.
      if (el.matches('a.lab-zoom,a.route-image') && el.querySelector('img,svg')) continue;
      if (el.matches('figcaption') && el.querySelector('p,h4,h5')) continue;
      if (el.matches('.lab-heading') && el.querySelector('svg')) continue;
      // Keep the measures tight around each line, including the gaps at ragged line ends.
      if (el.matches(mediaSelector)) {
        const box=el.getBoundingClientRect();
        if (!box.width || !box.height) continue;
        const rect=el.localName==='img' ? imageBounds(el,box,style) : box;
        const art=el.matches('img,video,.screen,.route-image svg');
        const edge=art ? Math.min(115,Math.max(textFeather,Math.min(rect.width,rect.height)*.22)) : textFeather;
        this.shade(rect,origin,shift,edge);
      } else {
        let range=this.ranges.get(el);
        if (!range) { range=document.createRange();this.ranges.set(el,range); }
        range.selectNodeContents(el);
        for (const rect of range.getClientRects()) {
          if (rect.width>2 && rect.height>2) this.shade(rect,origin,shift);
        }
      }
    }
    if (this.nav) for (const button of this.nav.querySelectorAll('button')) this.shade(button.getBoundingClientRect(),origin,shift);
  }
  paint(now) {
    this.frame=0;
    if (!this.active) return;
    if (this.layoutDirty || !this.pixels) this.size();
    if (!this.pixels) return;
    const settling=now<this.settleUntil;
    const geometry=this.needsMask || settling;
    if (geometry || !this.lastPaint || now-this.lastPaint>=33) {
      if (geometry) {
        const origin=this.viewport.getBoundingClientRect();
        // The cover and INTRO briefly stick together. Anchor the paper to that spread
        // so its two colour clouds stay in place while the opening holds.
        const offset=Math.max(0,this.introOrigin+origin.top-this.intro.getBoundingClientRect().top);
        this.firstRow=Math.floor(offset/pitch);
        const shift=offset-this.firstRow*pitch;
        this.bottomDistance=this.getBoundingClientRect().bottom-origin.top+shift;
        this.canvas.style.transform='translateY('+(-shift)+'px)';
        this.mask(origin,shift);
        this.needsMask=false;
        for (const row of this.rows.keys()) if (row<this.firstRow-1 || row>this.firstRow+this.countY) this.rows.delete(row);
      }
      const clouds=[breath(now-epoch,.07),breath(now-epoch,.44)];
      const still=reducedMotion.matches;
      // New content stays legible on its first frame. Give the space it vacates
      // time to brighten, even if the gallery flips twice in quick succession.
      const release=still ? 1 : 1-Math.exp(-Math.min(50,now-(this.lastPaint || now))/150);
      const pixels=this.pixels.data;
      for (let r=0;r<this.countY;r++) {
        const dots=this.inksFor(this.firstRow+r);
        const tail=smooth((this.bottomDistance-r*pitch-10)/Math.min(148,this.height*.16));
        for (let c=0;c<this.cols;c++) {
          const d=dots[c], i=r*this.cols+c;
          const cool=still ? d.cool : clouds[0].density*d.cool**clouds[0].exponent;
          const warm=still ? d.warm : clouds[1].density*d.warm**clouds[1].exponent;
          const strength=Math.max(.025,Math.min(1,(.09+.77*cool+.49*warm)*d.strength));
          const target=this.gain[i]*tail;
          d.open=d.open===undefined || target<=d.open ? target : d.open+(target-d.open)*release;
          const floor=4+4*strength;
          const off=i*4;
          pixels[off]=d.ink[0];pixels[off+1]=d.ink[1];pixels[off+2]=d.ink[2];
          pixels[off+3]=Math.round(floor+(255*strength-floor)*d.open);
        }
      }
      this.ctx.putImageData(this.pixels,0,0);
      this.lastPaint=now;
    }
    if (!reducedMotion.matches || settling) this.schedule();
  }
}
customElements.define('lab-dot-field',LabDotField);

export function mountLabDots(story) {
  const field=document.createElement('lab-dot-field');
  field.setAttribute('aria-hidden','true');
  story.append(field);
}
