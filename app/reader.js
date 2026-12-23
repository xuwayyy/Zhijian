import {read,saveDoc} from './storage.js';
import {$,$$,esc,icon,ib,menu,clamp,toast} from './ui.js';
import {loadPDF,pdfjs,pageText,linkHits,thumbnail} from './pdf.js';
import {initTranslation,closeTranslation,stopTranslation} from './translation.js';

const themes=[
  ['纯白','#ffffff'],['暖杏','#faf1db'],['青瓷','#e2f1e6'],['雾蓝','#e6eef9'],['夜读','#29323c']
];
let theme=Number(localStorage.getItem('theme'))||0;
let active=null;
const zoomLevels=[40,50,60,75,85,90,100,110,125,140,150,175,200,250,300,400];
function colors(n){
  theme=themes[n]?n:0;localStorage.setItem('theme',theme);
  $('colors').innerHTML=themes.map(([name,c],i)=>`<button aria-label="${name}背景" aria-pressed="${theme===i}" title="${name}背景" data-act="theme" data-index="${i}" style="--swatch:${c}"></button>`).join('');
  $('pages').style.setProperty('--paper',themes[theme][1]);
  $('pages').classList.toggle('night',theme===4);
  $('pages').classList.toggle('tinted',theme>0&&theme!==4);
  document.body.classList.toggle('darkReader',theme===4&&!$('reader').hidden);
}
const percent=n=>n+'%';
const px=n=>n+'px';
// Budget cached full-size pages by pixels as well as count. Near-viewport
// pages stay pinned so an eviction never blanks a visible canvas.
const maxPagePixels=7_000_000, cachePixels=23_000_000;
const maxCachedPages=7,maxCachedThumbs=18;
const yieldToUI=()=>globalThis.scheduler?.yield?.()??new Promise(r=>setTimeout(r,0));
function panel(tab){
  $('rail').classList.toggle('showRefs',tab==='refs');
  $('thumbs').hidden=tab!=='thumbs';$('refs').hidden=tab!=='refs';
  $$('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.act===tab));
  closePopup();
  if(tab==='thumbs')active?.trackThumb();
}
let currentAnchor=null;
function closePopup(){
  if(!currentAnchor)return;
  currentAnchor.classList.remove('citing');
  currentAnchor=null;
  const box=$('popup');
  box.hidden=true;box.onclick=null;box.replaceChildren();
}
function showPopup(anchor,ids,index=0){
  closeTranslation();
  closePopup();
  const refs=ids.map(id=>active?.refMap.get(id)).filter(Boolean);
  const r=refs[index];if(!r)return;
  const box=$('popup'),rect=anchor.getBoundingClientRect();
  currentAnchor=anchor;anchor.classList.add('citing');
  const group=refs.length>1;
  box.innerHTML=`<div class="popHead row">
     ${icon('Quote',17)} 参考文献 <span class="popLabel truncate">${esc(r.label)}</span>
     <div class="flex"></div>
     ${group?`<div class="pager row">${ib('priorRef','ChevronLeft','上一条引用')}${index+1} / ${refs.length}${ib('nextRef','ChevronRight','下一条引用')}</div>`:''}
     ${ib('closeRef','X','关闭')}
    </div>
    <div class="popContent">
      ${r.title?`<h3>${esc(r.title)}</h3>`:''}
      ${r.title&&r.authors?`<div class="detail">${icon('UsersRound',16)}<span>${esc(r.authors)}</span></div>`:''}
      ${r.title&&(r.source||r.year)?`<div class="detail">${icon('BookOpen',16)}<span>${esc([r.source,r.year&&!r.source?.includes(r.year)?r.year:''].filter(Boolean).join(' · '))}</span></div>`:''}
      <p class="raw" ${r.title?'hidden':''}>${esc(r.raw)}</p>
    </div>
    <div class="popFoot row">
     ${r.title?`<button data-act="showRaw">${icon('AlignLeft',15)}查看原文条目</button>`:`<span>第 ${r.page} 页</span>`}
     <div class="flex"></div>
     <button data-act="copy">${icon('Copy',15)}复制引用</button>
    </div>`;
  box.hidden=false;
  const layout=()=>{
    const w=box.offsetWidth, h=box.offsetHeight;
    const fromRail=anchor.classList.contains('refItem');
    const gap=11,cx=rect.x+rect.width/2;
    const left=fromRail?rect.right+12:clamp(cx-w*.31,10,innerWidth-w-16);
    const above=rect.bottom+h+gap>innerHeight-10&&rect.top>innerHeight-rect.bottom;
    let top=fromRail?rect.top-8:above?rect.top-h-gap:rect.bottom+gap;
    box.style.left=px(left);box.style.top=px(clamp(top,9,innerHeight-h-10));
    box.style.setProperty('--tip',px(clamp(cx-left,18,w-18)));
    box.classList.toggle('above',above);
    box.classList.toggle('noTip',fromRail||Math.abs(parseFloat(box.style.top)-top)>3);
  };
  layout();
  box.onclick=async ev=>{
    const b=ev.target.closest('button');
    switch(b?.dataset.act){
      case 'priorRef':showPopup(anchor,ids,(index+refs.length-1)%refs.length);break;
      case 'nextRef':showPopup(anchor,ids,(index+1)%refs.length);break;
      case 'showRaw':{
        const raw=box.querySelector('.raw');raw.hidden=!raw.hidden;
        b.innerHTML=icon('AlignLeft',15)+(raw.hidden?'查看原文条目':'收起原文条目');
        layout();if(!raw.hidden)raw.scrollIntoView({block:'nearest'});break;
      }
      case 'copy':{
        const text=(/^\[/.test(r.label)?r.label+' ':'')+r.raw;
        try{await navigator.clipboard.writeText(text)}
        catch{
          const t=document.createElement('textarea');t.value=text;t.style.position='fixed';document.body.append(t);
          t.select();const ok=document.execCommand('copy');t.remove();
          if(!ok){toast('可选中条目文字，按 Ctrl+C 复制');return}
        }
        b.innerHTML=icon('Check',15)+'已复制';break;
      }
      case 'closeRef':closePopup();break;
    }
  };
}
// Use PDF.js's actual glyph runs to position each clickable region. Runs can
// be split at font, style or colour changes, even in the middle of "[12]".
function rangeBounds(p,hit){
  const base=p.el.getBoundingClientRect();
  let rect;
  for(const s of hit.spans||[]){
    const node=p.spans?.[s.index]?.firstChild;
    if(!node||s.end>node.length||s.start>=s.end)continue;
    const range=new Range();range.setStart(node,s.start);range.setEnd(node,s.end);
    const r=range.getBoundingClientRect();
    if(!r.width||!r.height)continue;
    rect=rect?{left:Math.min(rect.left,r.left),right:Math.max(rect.right,r.right),top:Math.min(rect.top,r.top),bottom:Math.max(rect.bottom,r.bottom)}:r;
  }
  const k=p.el.clientWidth/p.width;
  if(rect&&rect.right-rect.left<=Math.max(30,hit.w*k*2.15)&&Math.abs(rect.top-base.top-hit.y*k)<hit.h*k*1.6)
    return [rect.left-base.left,hit.y*k,rect.right-rect.left,hit.h*k];
  return [hit.x*k,hit.y*k,hit.w*k,hit.h*k];
}
function overlay(p,additional=null){
  if(!p.layer)return;
  if(!additional)p.layer.replaceChildren();
  const items=[];
  for(const h of additional||[...p.hits,...p.links]){
    const [x,y,w,height]=rangeBounds(p,h);
    const b=document.createElement('button');
    b.className='cite';
    b.dataset.ids=h.ids.join(',');
    b.ariaLabel='查看参考文献 '+h.ids.map(id=>active?.refMap.get(id)?.label||id).join(', ');
    b.style.cssText=`left:${x-1.6}px;top:${y-1.5}px;width:${w+3.2}px;height:${height+3}px`;
    b.onclick=e=>{
      if(b.classList.contains('citing'))return closePopup();
      let first=0;
      if(e.detail&&h.ids.length>1&&h.text){
        const a=b.getBoundingClientRect();
        const at=(e.clientX-a.left)/a.width*h.text.length;
        // In a group such as [3, 5, 8] open the number under the pointer.
        for(const m of h.text.matchAll(/\d+/g)){
          if(at>=m.index-.3&&at<=m.index+m[0].length+.3)
            first=Math.max(0,h.ids.indexOf(m[0]));
        }
      }
      showPopup(b,h.ids,first);
    };
    items.push(b);
  }
  p.layer.append(...items);
}
function renderRefs(){
  if(!active)return;
  const query=$('refSearch').value.toLowerCase().trim();
  const refs=active.references.filter(r=>(r.label+' '+r.raw).toLowerCase().includes(query));
  $('refList').innerHTML=refs.map(r=>`<button class="refItem" data-ref="${esc(r.id)}">
    <span>${esc(r.label)}</span><strong>${esc(r.title||r.raw)}</strong>
    ${r.authors?`<small>${esc(r.authors)}</small>`:''}</button>`).join('')||`<div class="empty">${icon('BookOpenText',26)}
    <p>${query?'未找到匹配条目':active.indexing?'正在识别参考文献…':active.noText?'未发现可提取的文字。扫描版 PDF 需要先进行 OCR。':'未能识别参考文献列表。部分排版或扫描件无法自动解析。'}</p></div>`;
}
class Session{
  constructor(doc,first){
    this.doc=doc;this.first=first;this.pages=[];this.destCache=new Map();
    this.references=[];this.refMap=new Map();this.indexing=true;
    this.zoom=doc.zoom||'auto';this.selected=doc.page||1;this.closed=false;
    this.findHits=[];this.findIdx=-1;
    this.near=new Set();this.cache=new Set();
    this.thumbs=new Set();this.thumbCache=new Map();
  }
  async start(){
    const d=this.doc;
    document.body.classList.toggle('darkReader',theme===4);
    $('pages').replaceChildren();$('thumbs').replaceChildren();
    $('refs').hidden=true;$('refSearch').value=$('query').value='';
    $('find').hidden=true;$('results').textContent='';
    $('reader').classList.remove('hideRail');panel('thumbs');
    $('statusText').textContent='正在识别引用…';$('pageCount').textContent='/ '+d.total;
    $('page').value=this.selected;
    const pdf=await loadPDF(await read('files',d.id));
    if(this.closed){pdf.destroy();return}
    this.pdf=pdf;
    const first=(await pdf.getPage(1)).getViewport({scale:1});
    if(this.closed)return;
    for(let n=1;n<=pdf.numPages;n++){
      const el=document.createElement('section');
      el.className='page';el.dataset.page=n;el.ariaLabel='第 '+n+' 页';
      const thumb=document.createElement('button');
      thumb.className='thumb';thumb.dataset.page=n;thumb.ariaLabel='转到第 '+n+' 页';
      thumb.innerHTML=`<span class="mini"></span><span>${n}</span>`;
      thumb.onclick=()=>this.goto(n);
      this.pages.push({el,thumb,n,width:first.width,height:first.height,hits:[],links:[],epoch:0});
      $('pages').append(el);$('thumbs').append(thumb);
    }
    this.layout(false);
    this.goto(this.selected,d.ratio||0);
    this.io=new IntersectionObserver(entries=>{
      if(this.closed)return;
      for(const e of entries){
        const p=this.pages[e.target.dataset.page-1];
        p.visible=e.isIntersecting;
        if(p.visible){
          this.near.add(p);
          if(this.cache.delete(p))this.cache.add(p);
        }else{
          this.near.delete(p);
          if(p.rendering&&!p.rendered)this.clear(p);
        }
      }
      this.trim();
      this.drawNext();
    },{root:$('scroller'),rootMargin:'650px 160px'});
    this.tio=new IntersectionObserver(entries=>{
      if(this.closed)return;
      for(const e of entries){
        const p=this.pages[e.target.dataset.page-1];
        if(e.isIntersecting){
          this.thumbs.add(p);
          const src=this.thumbCache.get(p)||(p.n===1&&d.cover);
          if(src)this.setThumb(p,src);
        }else{
          this.thumbs.delete(p);
          p.thumb.firstChild.style.backgroundImage='';
          p.thumbFailed=false;
        }
      }
      this.scheduleThumb();
    },{root:$('thumbs'),rootMargin:'250px'});
    this.pages.forEach(p=>{this.io.observe(p.el);this.tio.observe(p.thumb)});
    d.opened=Date.now();saveDoc(d);
    this.index();renderRefs();
  }
  setThumb(p,src){
    this.thumbCache.delete(p);this.thumbCache.set(p,src);
    if(this.thumbCache.size>maxCachedThumbs)this.thumbCache.delete(this.thumbCache.keys().next().value);
    if(this.thumbs.has(p))p.thumb.firstChild.style.backgroundImage='url('+src+')';
  }
  scheduleThumb(){
    if(this.closed||this.thumbBusy||this.thumbTimer)return;
    this.thumbTimer=setTimeout(async()=>{
      this.thumbTimer=0;
      if(this.closed)return;
      if(this.drawing||this.scrolling){this.scheduleThumb();return}
      const p=Array.from(this.thumbs).find(p=>!p.thumbFailed&&!p.thumb.firstChild.style.backgroundImage);
      if(!p)return;
      this.thumbBusy=true;
      try{
        const src=await thumbnail(this.pdf,p.n,300,p.canvas);
        if(!this.closed)this.setThumb(p,src);
      }catch{p.thumbFailed=true}
      finally{this.thumbBusy=false;this.scheduleThumb()}
    },45);
  }
  trim(){
    let pixels=0;
    for(const p of this.cache)pixels+=p.pixels;
    for(const p of this.cache){
      if(pixels<=cachePixels&&this.cache.size<=maxCachedPages)break;
      if(this.near.has(p))continue;
      pixels-=p.pixels;this.clear(p);
    }
  }
  async drawNext(){
    if(this.closed||this.drawing)return;
    const p=Array.from(this.near).filter(p=>!p.rendered&&!p.failed)
      .sort((a,b)=>Math.abs(a.n-this.selected)-Math.abs(b.n-this.selected))[0];
    if(!p)return;
    this.drawing=true;
    try{await this.paint(p)}
    finally{
      this.drawing=false;
      if(!this.closed)this.drawNext();
    }
  }
  textFor(p,page){
    // Share concurrent requests from indexing and the visible text layer.
    return p.textRequest??=page.getTextContent().finally(()=>{p.textRequest=null});
  }
  async index(){
    const all=[];
    try{
      let anyText=false;
      for(const p of this.pages){
        if(this.closed)return;
        try{
          const page=await this.pdf.getPage(p.n),vp=page.getViewport({scale:1});
          const data=pageText(await this.textFor(p,page),vp);
          if(this.closed)return;
          if(Math.abs(vp.width-p.width)>.5||Math.abs(vp.height-p.height)>.5){
            const pos=this.position();
            p.width=vp.width;p.height=vp.height;this.sizePage(p);
            if(p.n<=pos.n)this.goto(pos.n,pos.ratio);
          }
          all.push(data);
          if(data.items.some(i=>i.str.trim()))anyText=true;
        }catch(e){all.push({width:p.width,height:p.height,items:[]});console.warn(e)}
        if(p.n%5===0){
          $('statusText').textContent='正在识别引用 '+p.n+' / '+this.pages.length;
          await new Promise(r=>setTimeout(r,0));
        }
      }
      if(this.closed)return;
      this.noText=!anyText;this.text=all;
      const out=await new Promise((resolve,reject)=>{
        this.worker=new Worker(new URL('./analyze.worker.js',import.meta.url),{type:'module'});
        this.worker.onmessage=({data})=>data.error?reject(new Error(data.error)):resolve(data);
        this.worker.onerror=reject;this.worker.postMessage(all);
      });
      if(this.closed)return;
      this.references=out.references;this.refMap=new Map(out.references.map(r=>[r.id,r]));
      for(const hit of out.hits)this.pages[hit.page-1].hits.push(hit);
    }catch(e){console.warn('引用解析失败',e)}
    finally{
      this.worker?.terminate();
      if(!this.closed){
        this.indexing=false;
        $('statusText').textContent=this.references.length?'已识别 '+this.references.length+' 条参考文献':this.noText?'此文档没有文字层':'未识别到参考文献';
        renderRefs();
        for(const p of this.cache)this.annotate(p);
        if($('query').value)this.find();
      }
    }
  }
  annotate(p){
    overlay(p);
    if(this.first&&p.n===1&&p.hits.length){
      this.first=false;
      const anchor=p.layer.querySelector('.cite');
      if(anchor&&anchor.getBoundingClientRect().top>100&&anchor.getBoundingClientRect().bottom<innerHeight-40)
        showPopup(anchor,p.hits[0].ids);
    }
    if(p.linked||this.noText)return;
    p.linked=true;
    this.pdf.getPage(p.n).then(page=>linkHits(this.pdf,page,page.getViewport({scale:1}),this.references,p.hits,this.destCache,this.text,this.refMap)).then(extra=>{
      if(this.closed)return;
      p.links=extra;
      if(extra.length&&p.rendered)overlay(p,extra);
      if(extra.length&&!this.references.length)$('statusText').textContent='可点击文内引用链接';
    }).catch(()=>{});
  }
  clear(p){
    this.cache.delete(p);
    p.epoch++;p.task?.cancel();p.task=null;p.rendered=false;p.rendering=false;p.failed=false;
    if(p.canvas)p.canvas.width=p.canvas.height=0;
    p.canvas=null;p.pixels=0;
    p.el.replaceChildren();p.layer=p.spans=p.marks=null;
  }
  async paint(p){
    if(this.closed||p.rendered||p.rendering)return;
    p.rendering=true;const epoch=++p.epoch;
    let page,canvas;
    try{
      page=await this.pdf.getPage(p.n);
      if(this.closed||p.epoch!==epoch)return;
      const scale=p.el.clientWidth/page.getViewport({scale:1}).width;
      const vp=page.getViewport({scale});
      const factor=Math.min(Math.max(1.5,devicePixelRatio),2,Math.sqrt(maxPagePixels/(vp.width*vp.height)),16000/Math.max(vp.width,vp.height));
      canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.floor(vp.width*factor));canvas.height=Math.max(1,Math.floor(vp.height*factor));
      p.task=page.render({canvas,viewport:vp,transform:[factor,0,0,factor,0,0]});
      await p.task.promise;
      if(this.closed||p.epoch!==epoch)return;
      p.task=null;p.canvas=canvas;p.pixels=canvas.width*canvas.height;p.el.replaceChildren(canvas);
      const container=document.createElement('div');container.className='textLayer';container.lang='en';
      container.style.setProperty('--total-scale-factor',scale*vp.userUnit);
      const marks=document.createElement('div');marks.className='marks';
      const layer=document.createElement('div');layer.className='citeLayer';
      // PDF.js measures text as it appends each span. Build the entire
      // layer off-DOM to avoid a style/layout flush for every table cell.
      try{
        const textContentSource=await this.textFor(p,page);
        if(this.closed||p.epoch!==epoch)return;
        const {items,styles,lang}=textContentSource;
        // Split dense tables into batches, yielding between batches. No
        // live DOM mutations until the last span is ready.
        let cursor=0;
        const source=items.length<=600?textContentSource:new ReadableStream({
          async pull(controller){
            if(cursor)await yieldToUI();
            if(epoch!==p.epoch){controller.close();return}
            const end=Math.min(cursor+400,items.length);
            controller.enqueue({items:items.slice(cursor,end),styles:cursor?{}:styles,lang});
            cursor=end;
            if(cursor===items.length)controller.close();
          }
        });
        const text=new pdfjs.TextLayer({textContentSource:source,container,viewport:vp});
        await text.render();
        if(this.closed||p.epoch!==epoch)return;
        p.spans=text.textDivs;
        p.el.append(container);
        // Browser fallback fonts can differ between canvas and DOM (in
        // particular in a zh-CN window). Calibrate entire runs in one
        // read pass then one write pass, before measuring substrings.
        const corrections=[];
        p.spans.forEach((span,i)=>{
          const item=textContentSource.items[i];
          if(!item||item.str.length<=1||!item.width||span.style.getPropertyValue('--rotate')||vp.rotation)return;
          const actual=span.getBoundingClientRect().width;
          const expected=item.width*scale*vp.userUnit;
          if(actual&&Math.abs(expected-actual)>.35){
            const old=parseFloat(span.style.getPropertyValue('--scale-x'))||1;
            corrections.push([span,old*expected/actual]);
          }
        });
        for(const [span,adjusted] of corrections)span.style.setProperty('--scale-x',adjusted);
      }catch(e){console.warn('跳过文字层',e)}
      if(this.closed||p.epoch!==epoch)return;
      p.el.append(marks,layer);
      p.layer=layer;p.marks=marks;p.rendered=true;
      this.cache.add(p);this.trim();
      if(!this.indexing)this.annotate(p);
      this.mark(p);
    }catch(e){
      if(this.closed||p.epoch!==epoch||e.name==='RenderingCancelledException')return;
      console.warn(e);this.clear(p);p.failed=true;p.el.innerHTML='<p class="empty">此页无法渲染</p>';
    }finally{
      if(canvas&&p.canvas!==canvas)canvas.width=canvas.height=0;
      // PDF.js retains decoded images and drawing operators independently
      // of the HTML canvas. Once painted we only need the pixels.
      if(page&&!page.destroyed)page.cleanup();
      if(p.epoch===epoch){p.task=null;p.rendering=false}
    }
  }
  sizePage(p){
    p.el.style.width=px(Math.round(p.width*this.scale));
    p.el.style.height=px(Math.round(p.height*this.scale));
    p.thumb.firstChild.style.aspectRatio=p.width+'/'+p.height;
  }
  layout(restore=true){
    closeTranslation();
    if(!this.pages.length||this.closed)return;
    const pos=this.position();
    const avail=$('scroller').clientWidth-52,base=this.pages[0].width*(96/72);
    const pct=this.zoom==='auto'?Math.min(100,Math.floor(avail/base*100)):this.zoom==='fit'?Math.floor(avail/base*100):this.zoom;
    const next=clamp(pct,10,400);
    if(restore&&this.pct===next&&this.dpr===devicePixelRatio){closePopup();return}
    this.pct=next;this.scale=this.pct/75;this.dpr=devicePixelRatio;
    $('zoom').textContent=percent(this.pct);
    for(const p of this.pages){
      if(p.failed||p.task||p.rendered||p.rendering)this.clear(p);
      this.sizePage(p);
    }
    if(restore)this.goto(pos.n,pos.ratio);
    this.drawNext();
    closePopup();
  }
  position(){
    const sc=$('scroller'),top=sc.scrollTop;
    let n=clamp(this.selected,1,this.pages.length)||1;
    const threshold=top+Math.min(120,sc.clientHeight*.2);
    while(n>1&&this.pages[n-1]?.el.offsetTop>threshold)n--;
    while(n<this.pages.length&&this.pages[n].el.offsetTop<=threshold)n++;
    const el=this.pages[n-1]?.el;
    return {n,ratio:el?clamp((top-el.offsetTop+22)/Math.max(1,el.offsetHeight),0,1):0};
  }
  trackThumb(){
    const p=this.pages[this.selected-1];if(!p)return;
    const t=p.thumb,sc=$('thumbs');
    if(t.offsetTop<sc.scrollTop)sc.scrollTop=t.offsetTop-14;
    else if(t.offsetTop+t.offsetHeight>sc.scrollTop+sc.clientHeight)sc.scrollTop=t.offsetTop+t.offsetHeight-sc.clientHeight+14;
  }
  select(n){
    this.pages[this.selected-1]?.thumb.classList.remove('selected');this.selected=n;
    this.pages[n-1]?.thumb.classList.add('selected');this.doc.page=n;
    if(document.activeElement!==$('page'))$('page').value=n;
    document.querySelector('[data-act=prev]').disabled=n===1;
    document.querySelector('[data-act=next]').disabled=n===this.pages.length;
    this.trackThumb();
  }
  goto(n,ratio=0){
    if(!this.pages.length)return;
    n=clamp(Math.round(+n)||1,1,this.pages.length);
    const el=this.pages[n-1].el;
    $('scroller').scrollTop=el.offsetTop-22+ratio*el.offsetHeight;
    this.select(n);
  }
  scroll(){
    if(!this.pages.length||this.closed)return;
    closeTranslation();
    closePopup();
    this.scrolling=true;
    clearTimeout(this.settled);
    this.settled=setTimeout(()=>{this.scrolling=false},125);
    const pos=this.position();
    if(this.selected!==pos.n)this.select(pos.n);
    this.doc.ratio=pos.ratio;
    clearTimeout(this.timer);
    this.timer=setTimeout(()=>saveDoc(this.doc),240);
  }
  scaleTo(level){
    this.zoom=this.doc.zoom=level;
    this.layout();saveDoc(this.doc);
  }
  step(dir){
    const list=dir>0?zoomLevels:[...zoomLevels].reverse();
    this.scaleTo(list.find(n=>(n-this.pct)*dir>0)??list.at(-1));
  }
  find(){
    this.findHits=[];this.findIdx=-1;
    const q=$('query').value.trim().toLowerCase().replace(/\s+/g,'');
    if(q&&this.text){
      for(const [i,{items}] of this.text.entries()){
        let str='';const map=[];
        for(const [index,it] of items.entries()){
          const start=str.length;str+=it.str.toLowerCase().replace(/\s+/g,'');
          if(str.length!==start)map.push({start,end:str.length,index});
        }
        let m=-1,cur=0;
        while((m=str.indexOf(q,m+1))>=0&&this.findHits.length<5000){
          while(map[cur].end<=m)cur++;
          const spans=[];
          for(let j=cur;j<map.length&&map[j].start<m+q.length;j++){
            const {index,start,end}=map[j],s=items[index].str;
            const ids=Array.from(s.matchAll(/\S/g),a=>a.index);
            spans.push({index,start:ids[Math.max(0,m-start)]||0,end:(ids[Math.min(end,m+q.length)-start-1]??s.length-1)+1});
          }
          this.findHits.push({i,spans,y:items[spans[0].index].y});
        }
      }
    }
    $('results').textContent=!q?'':!this.text?'正在提取…':this.findHits.length?'':'无结果';
    if(this.findHits.length)this.nextFind(1);
    else this.pages.forEach(p=>this.mark(p));
  }
  mark(p){
    if(!p.marks||!p.spans)return;
    p.marks.replaceChildren();
    const base=p.el.getBoundingClientRect();
    this.findHits.forEach((hit,i)=>{
      if(hit.i!==p.n-1)return;
      for(const s of hit.spans){
        const node=p.spans[s.index]?.firstChild;
        if(!node||s.end>node.length)continue;
        const range=new Range();range.setStart(node,s.start);range.setEnd(node,s.end);
        const r=range.getBoundingClientRect(),m=document.createElement('div');
        m.style.cssText=`left:${r.left-base.left}px;top:${r.top-base.top}px;width:${r.width}px;height:${r.height}px`;
        if(i===this.findIdx)m.className='current';
        p.marks.append(m);
      }
    });
  }
  nextFind(dir){
    const n=this.findHits.length;if(!n)return;
    this.findIdx=(this.findIdx+n+dir)%n;
    $('results').textContent=(this.findIdx+1)+' / '+n;
    const h=this.findHits[this.findIdx],p=this.pages[h.i];
    $('scroller').scrollTop=p.el.offsetTop+this.scale*h.y-$('scroller').clientHeight*.36;
    this.pages.forEach(p=>this.mark(p));
  }
  stop(){
    stopTranslation();
    this.closed=true;clearTimeout(this.timer);clearTimeout(this.settled);clearTimeout(this.thumbTimer);
    this.io?.disconnect();this.tio?.disconnect();this.worker?.terminate();
    if(this.pages.length)saveDoc(this.doc);
    this.pages.forEach(p=>this.clear(p));this.pdf?.destroy().catch(()=>{});
    this.near.clear();this.cache.clear();this.thumbs.clear();this.thumbCache.clear();
    $('pages').replaceChildren();$('thumbs').replaceChildren();
    $('reader').classList.remove('hideRail');document.body.classList.remove('focus','darkReader');
    document.querySelector('[data-act=focus]').innerHTML=icon('Maximize');
    closePopup();
  }
}

export const reader={
  get doc(){return active?.doc},
  init(){
    initTranslation(closePopup);
    colors(theme);
    $('scroller').onscroll=()=>active?.scroll();
    $('refList').onscroll=closePopup;
    // Ordinary wheel events stay on the compositor, even if a PDF is busy.
    const sc=$('scroller');
    const zoomWheel=ev=>{
      if(!ev.ctrlKey){disarm();return}
      if(active&&ev.deltaY){ev.preventDefault();active.step(ev.deltaY<0?1:-1)}
    };
    const disarm=()=>sc.removeEventListener('wheel',zoomWheel);
    window.addEventListener('keydown',ev=>{
      if(ev.key==='Control'&&!ev.repeat)sc.addEventListener('wheel',zoomWheel,{passive:false});
    });
    window.addEventListener('keyup',ev=>{if(!ev.ctrlKey)disarm()});
    window.addEventListener('blur',disarm);
    $('refSearch').oninput=renderRefs;
    $('refList').onclick=ev=>{
      const b=ev.target.closest('[data-ref]');
      if(b)b.classList.contains('citing')?closePopup():showPopup(b,[b.dataset.ref]);
    };
    $('page').onfocus=()=> $('page').select();
    $('page').onkeydown=ev=>{
      if(ev.key==='Enter'){
        const n=+$('page').value;$('page').blur();
        if(Number.isInteger(n)&&n>0)active?.goto(n);
      }
      if(ev.key==='Escape')$('page').blur();
    };
    $('page').onblur=()=>{$('page').value=active?.selected||1};
    let timer,findTimer;
    $('query').oninput=()=>{clearTimeout(findTimer);findTimer=setTimeout(()=>active?.find(),130)};
    $('query').onkeydown=ev=>{
      if(ev.key==='Enter'){
        clearTimeout(findTimer);
        if(active?.findHits.length)active.nextFind(ev.shiftKey?-1:1);else active?.find();
      }
    };
    window.addEventListener('resize',()=>{
      closeTranslation();
      closePopup();clearTimeout(timer);timer=setTimeout(()=>active?.layout(),120);
    });
  },
  open(d,first){this.close();active=new Session(d,first);return active.start()},
  close(){active?.stop();active=null},
  closePopup,
  action(act,b){
    const s=active;if(!s)return;
    switch(act){
      case 'refs':case 'thumbs':panel(act);break;
      case 'rail':$('reader').classList.toggle('hideRail');s.layout();break;
      case 'theme':colors(+b.dataset.index);break;
      case 'focus':{
        const on=document.body.classList.toggle('focus');
        document.querySelector('[data-act=focus]').innerHTML=icon(on?'Minimize':'Maximize');
        s.layout();break;
      }
      case 'prev':s.goto(s.selected-1);break;
      case 'next':s.goto(s.selected+1);break;
      case 'zoomIn':s.step(1);break;
      case 'zoomOut':s.step(-1);break;
      case 'fit':s.scaleTo(s.zoom==='fit'?'auto':'fit');break;
      case 'zoom':menu(b,['auto','fit',50,75,100,125,150,200,300,400].map(z=>[z==='fit'?'MoveHorizontal':'Scan',z==='auto'?'自动缩放':z==='fit'?'适合宽度':percent(z),()=>s.scaleTo(z),'',z===s.zoom]));break;
      case 'find':$('find').hidden=false;$('query').focus();$('query').select();break;
      case 'endFind':$('find').hidden=true;$('query').value='';s.find();$('scroller').focus();break;
      case 'findPrev':s.nextFind(-1);break;
      case 'findNext':s.nextFind(1);break;
    }
  },
  key(e){
    if(e.key==='Escape'){
      if(closeTranslation())return;
      if(!$('popup').hidden)closePopup();
      else if(!$('find').hidden)this.action('endFind');
      else if(document.body.classList.contains('focus'))this.action('focus');
      return;
    }
    const act=e.key==='F11'?'focus':e.ctrlKey?({'f':'find','+':'zoomIn','=':'zoomIn','-':'zoomOut','0':'fit'})[e.key.toLowerCase()]:null;
    if(act){e.preventDefault();this.action(act);return}
    if(e.target.matches('input,textarea,select')||e.ctrlKey||e.altKey||e.shiftKey)return;
    if(e.key==='PageDown'||e.key==='PageUp'||e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();$('scroller').scrollTop+=(e.key.endsWith('Down')?1:-1)*(e.key.startsWith('Page')?$('scroller').clientHeight*.88:48);
    }else if(e.key==='Home')active.goto(1);
    else if(e.key==='End')active.goto(active.pages.length);
  }
};
