import * as pdfjs from './vendor/pdf.js';
import {linkedExcerpt} from './citations.js';
export {pdfjs};
pdfjs.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.js',import.meta.url).href;
const base=new URL('./vendor/',import.meta.url).href;
export async function loadPDF(blob){
  const loading=pdfjs.getDocument({
    data:new Uint8Array(await blob.arrayBuffer()),cMapPacked:true,
    cMapUrl:base+'cmaps/',standardFontDataUrl:base+'standard_fonts/',
    wasmUrl:base+'wasm/',iccUrl:base+'iccs/',isEvalSupported:false,enableXfa:false,
    canvasMaxAreaInBytes:32*1024*1024,useSystemFonts:true,stopAtErrors:false
  });
  try{return await loading.promise}catch(e){await loading.destroy();throw e}
}
export async function thumbnail(pdf,n,w=324,source=null){
  const canvas=document.createElement('canvas');
  let page;
  try{
    canvas.width=w;
    if(source?.width&&source.height){
      canvas.height=Math.min(2500,Math.ceil(w*source.height/source.width));
      canvas.getContext('2d',{alpha:false}).drawImage(source,0,0,w,canvas.height);
    }else{
      page=await pdf.getPage(n);
      const viewport=page.getViewport({scale:w/page.getViewport({scale:1}).width});
      canvas.height=Math.min(2500,Math.ceil(viewport.height));
      await page.render({canvas,viewport}).promise;
    }
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.88));
    if(!blob)throw new Error('缩略图编码失败');
    return await new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }finally{
    canvas.width=canvas.height=0;
    if(page&&!page.destroyed)page.cleanup();
  }
}
// Many preprints have no embedded Title or Author fields. Accept a
// prominent first-page heading only when it is larger than the body.
async function firstHeading(pdf){
  const p=await pdf.getPage(1),vp=p.getViewport({scale:1});
  const items=(await p.getTextContent()).items.filter(t=>t.str.trim()&&Math.abs(t.transform[1])<.1&&t.height>0)
    .map(t=>({text:t.str.trim(),x:t.transform[4],y:vp.convertToViewportPoint(t.transform[4],t.transform[5])[1],h:t.height}))
    .sort((a,b)=>a.y-b.y||a.x-b.x);
  if(!items.length)return {};
  const sizes=items.map(t=>t.h).sort((a,b)=>a-b),base=sizes[sizes.length>>1];
  const top=items.filter(t=>t.y<vp.height*.4&&t.y>vp.height*.04&&t.h>=base*1.14&&t.h>=12&&/\p{L}/u.test(t.text));
  const max=top.reduce((m,t)=>Math.max(m,t.h),0);
  const first=top.find(t=>t.h>max*.94);
  if(!first)return {};
  const lines=top.filter(t=>t.h>=max*.88&&t.y>=first.y-2&&t.y<=first.y+max*4.3);
  const title=lines.map(t=>t.text).join(' ').replace(/(\p{Script=Han}) +(?=\p{Script=Han})/gu,'$1').replace(/\s+/g,' ').trim();
  if(title.length<5||title.length>280||/^(abstract|摘要|contents|arxiv|www\.|introduction|目录|https?:)/i.test(title))return {};
  const end=lines.at(-1).y;
  const people=items.filter(t=>t.y>end+5&&t.y<end+100&&t.h>base*.87&&t.h<max&&/\p{L}/u.test(t.text));
  const row=people.filter(t=>Math.abs(t.y-people[0].y)<3);
  const authors=row.flatMap(t=>t.text.split(/[,，、]/)).map(a=>a.trim()).filter(Boolean);
  const names=authors.every(a=>/^(\p{Lu}[\p{L}.'-]*\s+){1,4}\p{Lu}[\p{L}.'-]+$|^\p{Script=Han}{2,4}$/u.test(a));
  const author=names&&authors.length>=2?authors.slice(0,3).join(', ')+(authors.length>3?' 等':''):'';
  return {title,author};
}
export async function metadata(file,id){
  const pdf=await loadPDF(file);
  try{
    const info=(await pdf.getMetadata().catch(()=>null))?.info||{};
    const title=String(info.Title||'').replace(/\s+/g,' ').trim();
    const valid=title && title.length<300 && !/^(?:untitled|Microsoft Word|[.\s]*$|[^\s]+\.pdf$)/i.test(title);
    const guess=valid&&info.Author?{}:await firstHeading(pdf).catch(()=>({}));
    const name=file.name.replace(/\.pdf$/i,'');
    return {
      id,filename:file.name,size:file.size,created:Date.now(),author:(info.Author||'').trim()||guess.author||'',
      title:valid?title:guess.title||name||'未命名文献',
      cover:await thumbnail(pdf,1).catch(()=>''),total:pdf.numPages,group:'',page:1,ratio:0,opened:0,star:false
    };
  }finally{await pdf.destroy()}
}
export function pageText(content,vp){
  return {width:vp.width,height:vp.height,items:content.items.map(it=>{
    const m=pdfjs.Util.transform(vp.transform,it.transform);
    return {str:it.str,x:m[4],y:m[5],w:it.width*vp.userUnit,h:Math.hypot(m[2],m[3])};
  })};
}
// Internal PDF GoTo actions can be more precise than text in a scanned or
// unusually typeset bibliography. Never navigate the browser to an action.
export async function linkHits(pdf,page,vp,refs,parsed,destCache,text,refMap){
  const links=(await page.getAnnotations()).filter(a=>a.dest && a.rect);
  const hits=[];
  for(const a of links){
    const [ax,ay,bx,by]=vp.convertToViewportRectangle(a.rect);
    const x=Math.min(ax,bx),y=Math.min(ay,by),w=Math.abs(bx-ax),h=Math.abs(by-ay);
    if(!w||!h||h>65||w>vp.width*.9)continue;
    if(parsed.some(t=>t.y<y+h&&t.y+t.h>y&&t.x<x+w&&t.x+t.w>x))continue;
    try{
      const key=JSON.stringify(a.dest);
      if(!destCache.has(key)){
        const d=typeof a.dest==='string'?await pdf.getDestination(a.dest):a.dest;
        if(!d)continue;
        const num=typeof d[0]==='number'?d[0]+1:await pdf.getPageIndex(d[0])+1;
        const v=(await pdf.getPage(num)).getViewport({scale:1});
        const [dx,dy]=v.convertToViewportPoint(d[2]??0,d[3]??0);
        const cite=typeof a.dest==='string'&&/(cite|bib|ref[.:_-])/i.test(a.dest);
        let best=null,score=Infinity;
        for(const ref of refs){
          if(ref.page!==num)continue;
          const delta=ref.y-dy;
          const cost=Math.abs(delta-8)+Math.abs(dx-ref.x)*.22;
          if(cost<score&&Math.abs(dx-ref.x)<(cite?150:55)&&delta>=-7&&delta<(cite?40:23)){
            score=cost;best=ref.id;
          }
        }
        if(!best&&cite&&d[1]?.name==='XYZ'&&Number.isFinite(d[3])){
          const raw=linkedExcerpt(text?.[num-1],num,dx,dy);
          if(raw.length>9){
            best='link'+destCache.size;
            refMap.set(best,{id:best,page:num,label:'第 '+num+' 页 · 原文片段',raw});
          }
        }
        destCache.set(key,best);
      }
      const id=destCache.get(key);
      if(id)hits.push({page:page.pageNumber,x,y,w,h,ids:[id]});
    }catch{/* PDF 中无效的内部目标不能影响其他条目。 */}
  }
  return hits;
}
