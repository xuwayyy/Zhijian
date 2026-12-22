import icons from './vendor/icons.js';
export const $=id=>document.getElementById(id);
export const $$=(q,root=document)=>Array.from(root.querySelectorAll(q));
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const icon=(name,size=18)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
export const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
export const fmtSize=b=>b>1048576?(b/1048576).toFixed(1)+' MB':Math.ceil(b/1024)+' KB';
export const ib=(act,name,title,cls='')=>`<button class="ib ${cls}" data-act="${act}" title="${esc(title)}" aria-label="${esc(title)}">${icon(name)}</button>`;
export function starBtn(b,state){
  b.classList.toggle('starred',!!state);
  b.title=b.ariaLabel=state?'取消星标':'添加星标';
}
export function setupIcons(){
  $$('[data-i]').forEach(i=>{i.outerHTML=icon(i.dataset.i)});
  $$('button[title]').forEach(b=>b.ariaLabel=b.title);
}
let toastTimer;
export function toast(msg,delay=2600){
  clearTimeout(toastTimer);
  $('toast').textContent=msg;$('toast').hidden=false;
  if(delay)toastTimer=setTimeout(()=>$('toast').hidden=true,delay);
}
export function hideMenu(){
  const el=$('menu');
  if(el.hidden)return;
  el.hidden=true;el.onclick=null;
}
export function menu(b,entries){
  const el=$('menu');
  el.innerHTML=entries.map((e,i)=>!e?'<hr>':`<button class="${e[3]||''}" data-n="${i}">${icon(e[0],16)}<span class="truncate">${esc(e[1])}</span>${e[4]?icon('Check',16):''}</button>`).join('');
  el.hidden=false;
  const r=b.getBoundingClientRect(),w=el.offsetWidth,h=el.offsetHeight;
  el.style.left=clamp(r.right-w,10,innerWidth-w-10)+'px';
  el.style.top=clamp(r.bottom+h+6>innerHeight?r.top-h-5:r.bottom+5,8,innerHeight-h-8)+'px';
  el.onclick=async ev=>{
    const n=ev.target.closest('button')?.dataset.n;
    if(n===undefined)return;
    hideMenu();await entries[n][2]();
  };
}
export function modal({title,body='',value,submit='确定',danger=false,validate,options,selected}){
  const dlg=$('dialog');
  dlg.innerHTML=`<form><div class="row"><h2>${esc(title)}</h2><div class="flex"></div><button type="button" id="cancelX" class="ib" title="关闭">${icon('X')}</button></div>
    ${body?`<p>${esc(body)}</p>`:''}
    ${value!==undefined?`<input id="entry" aria-label="${esc(title)}" autocomplete="off" maxlength="360" value="${esc(value)}">`:''}
    ${options?`<select id="entry" aria-label="选择分组">${options.map(g=>`<option value="${esc(g.id)}" ${g.id===selected?'selected':''}>${esc(g.name)}</option>`).join('')}</select>`:''}
    <div id="warning"></div>
    <div class="actions row"><button id="cancel" class="outline" type="button">取消</button><button class="primary ${danger?'delete':''}" type="submit">${esc(submit)}</button></div></form>`;
  return new Promise(resolve=>{
    dlg.oncancel=()=>resolve(null);
    const done=v=>{dlg.close();resolve(v)};
    $('cancelX').onclick=$('cancel').onclick=()=>done(null);
    dlg.querySelector('form').onsubmit=ev=>{
      ev.preventDefault();
      const v=$('entry')?$('entry').value.trim():true;
      const warning=value!==undefined&&!v?'名称不能为空':validate?.(v);
      if(warning){$('warning').textContent=warning;return}
      done(v);
    };
    dlg.showModal();$('entry')?.focus();$('entry')?.select?.();
  });
}
