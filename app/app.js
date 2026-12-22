import {initDB,update,saveDoc,read,setPref,hash} from './storage.js';
import {$,$$,esc,icon,clamp,fmtSize,ib,starBtn,setupIcons,toast,menu,hideMenu,modal} from './ui.js';
import {metadata} from './pdf.js';
import {reader} from './reader.js';

let docs=[],groups=[],filter='all',sort='created',preferredSort='created',view='list',importing=false,started=false;
const filters=[['all','LibraryBig','全部文献'],['star','Star','星标文献'],['recent','History','最近阅读']];
const sorts={created:'导入时间',opened:'阅读时间',title:'文献标题'};
const ungrouped={id:'',name:'未分组'};
const groupName=id=>groups.find(g=>g.id===id)?.name||ungrouped.name;
const getDoc=id=>docs.find(d=>d.id===id);
const currentDoc=()=>reader.doc;
const count=id=>docs.filter(d=>matches(d,id)).length;
function matches(d,id){
  if(id==='all')return true;
  if(id==='star')return d.star;
  if(id==='recent')return d.opened>0;
  return d.group===id;
}
function showLib(reset=false){
  reader.close();
  hideMenu();
  $('library').hidden=false;
  $('reader').hidden=$('breadcrumb').hidden=$('docActions').hidden=true;
  if(reset){filter='all';$('libSearch').value=''}
  renderLibrary();
}
function renderLibrary(){
  if($('library').hidden)return;
  const nav=(id,i,name,custom=false)=>`<div class="navItem row ${filter===id?'on':''}" data-group="${id}">
    <button data-act="filter" title="${esc(name)}">${icon(i)}<span class="truncate">${esc(name)}</span><span class="number">${count(id)}</span></button>
    ${custom?ib('groupMenu','Ellipsis','分组操作'):''}</div>`;
  $('filters').innerHTML=filters.map(f=>nav(...f)).join('');
  $('groups').innerHTML=[ungrouped,...groups].map(g=>nav(g.id,g.id?'Folder':'Inbox',g.name,!!g.id)).join('');
  $('filterName').textContent=filters.find(f=>f[0]===filter)?.[2]||groupName(filter);
  $('storage').textContent='本机存储 · '+fmtSize(docs.reduce((s,d)=>s+d.size,0));
  $('sortName').textContent=sorts[sort];
  $$('.views button').forEach(b=>b.classList.toggle('on',b.dataset.act===view));
  const query=$('libSearch').value.trim().toLowerCase();
  const rows=docs.filter(d=>matches(d,filter)&&(!query||[d.title,d.author,d.filename].join(' ').toLowerCase().includes(query)));
  rows.sort((a,b)=>sort==='title'?a.title.localeCompare(b.title,'zh-CN'):b[sort]-a[sort]||b.created-a.created);
  $('count').textContent=rows.length+' 篇';
  $('papers').className=view;
  if(!rows.length){
    $('papers').innerHTML=`<div class="empty">${icon(query?'FileSearch':'BookOpen',40)}<h3>${query?'没有找到匹配的文献':filter==='star'?'暂无星标文献':filter==='recent'?'还没有阅读记录':'这里还没有文献'}</h3><p>${query?'换个关键词试试':filter==='star'?'点击文献旁的星号，即可在这里查看。':filter==='recent'?'打开一篇论文后，可以在这里继续阅读。':'将 PDF 拖到这里，或点击右上角的「导入 PDF」。'}</p></div>`;
    return;
  }
  const head=view==='list'?`<div class="tablehead"><span>文献标题</span><span>分组</span><span>${sort==='opened'?'上次阅读':'导入日期'}</span><span></span></div>`:'';
  $('papers').innerHTML=head+rows.map(d=>{
    const date=sort==='opened'?d.opened:d.created;
    const sub=[d.author||d.filename,d.total+' 页',fmtSize(d.size)];
    return `<article class="paper" data-id="${d.id}" tabindex="0" aria-label="打开 ${esc(d.title)}">
      <div class="identity"><div class="cover">${d.cover?`<img alt="" src="${d.cover}">`:icon('FileText',30)}</div>
       <div class="desc"><h3 title="${esc(d.title)}">${esc(d.title)}</h3>
       <div class="meta row"><span class="truncate">${esc(sub[0])}</span><span>${sub[1]}</span><span>${sub[2]}</span></div>
       <div class="last">${d.opened?'上次读到第 '+d.page+' 页':'尚未阅读'}</div></div>
      </div>
      <div class="groupCell"><span class="tag truncate">${esc(groupName(d.group))}</span></div>
      <time>${date?new Date(date).toLocaleDateString('sv-SE'):'—'}</time>
      <div class="row paperActions">${ib('star','Star',d.star?'取消星标':'添加星标',d.star?'starred':'')}${ib('menu','Ellipsis','文献操作')}</div></article>`;
  }).join('');
}
async function openDoc(d,first=false){
  hideMenu();
  $('library').hidden=true;
  $('reader').hidden=$('breadcrumb').hidden=$('docActions').hidden=false;
  $('docTitle').title=$('docTitle').textContent=d.title;
  starBtn($('docStar'),d.star);
  try{await reader.open(d,first)}
  catch(e){
    if(reader.doc!==d)return;
    console.error(e);showLib();toast('无法打开此 PDF，请检查文件是否损坏。');
  }
}
async function toggleStar(d){
  d.star=!d.star;
  await saveDoc(d);
  if(d===currentDoc())starBtn($('docStar'),d.star);
  renderLibrary();
}
async function editGroup(g){
  const name=await modal({title:g?'重命名分组':'新建分组',value:g?.name||'',submit:g?'保存':'创建',
    validate:t=>t.length>40?'分组名称最多 40 个字符':[ungrouped,...groups].some(x=>x.id!==g?.id&&x.name.toLowerCase()===t.toLowerCase())?'已存在同名分组':''});
  if(!name)return;
  const obj={id:g?.id||crypto.randomUUID(),name,created:g?.created||Date.now()};
  await update(['folders',obj.id,obj]);
  if(g)Object.assign(g,obj);else{groups.push(obj);filter=obj.id;$('libSearch').value=''}
  renderLibrary();
}
async function deleteGroup(g){
  if(!await modal({title:'删除分组',body:`删除「${g.name}」后，其中的 ${count(g.id)} 篇文献将移至「未分组」，所有 PDF 都会保留。`,danger:true,submit:'删除分组'}))return;
  const affected=docs.filter(d=>d.group===g.id);
  await update(['folders',g.id],...affected.map(d=>['docs',d.id,{...d,group:''}]));
  affected.forEach(d=>d.group='');groups=groups.filter(x=>x!==g);
  if(filter===g.id)filter='all';renderLibrary();
}
async function rename(d){
  const name=await modal({title:'重命名文献',value:d.title,submit:'保存'});
  if(!name)return;
  d.title=name;await saveDoc(d);
  if(currentDoc()===d)$('docTitle').title=$('docTitle').textContent=name;
  renderLibrary();
}
async function move(d){
  const choice=groups.length?await modal({title:'移动到分组',body:d.title,options:[ungrouped,...groups,{id:'new',name:'＋ 新建分组…'}],selected:d.group,submit:'移动'}):'new';
  let id=choice;
  if(choice==='new'){
    const before=groups.length;
    await editGroup();
    if(groups.length===before)return;
    id=groups.at(-1).id;
  }
  if(id===null)return;
  d.group=id;await saveDoc(d);renderLibrary();toast('已移至「'+groupName(id)+'」');
}
async function remove(d){
  if(!await modal({title:'删除文献',body:`确定从文献库删除「${d.title}」及其阅读记录吗？电脑上的原始 PDF 将保留。`,danger:true,submit:'删除'}))return;
  if(currentDoc()===d)showLib();
  await update(['docs',d.id],['files',d.id]);
  docs=docs.filter(x=>x!==d);showLib();toast('已从文献库删除');
}
async function exportPdf(d){
  const blob=await read('files',d.id);
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);
  a.download=d.filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function docMenu(b,d){
  menu(b,[['Pencil','重命名',()=>rename(d)],['FolderInput','移动到分组',()=>move(d)],
    ['Download','导出原始 PDF',()=>exportPdf(d)],null,['Trash2','删除文献',()=>remove(d),'danger']]);
}
async function importFiles(files){
  if(importing||!started||!files.length)return;
  const list=files.filter(f=>/\.pdf$/i.test(f.name)||f.type==='application/pdf');
  if(!list.length){toast('请选择 PDF 文件');return}
  importing=true;
  const group=!$('library').hidden&&groups.some(g=>g.id===filter)?filter:'';
  const added=[],dup=[],failed=[];
  try{
    for(const file of list){
      toast('正在导入 '+(added.length+dup.length+failed.length+1)+' / '+list.length+'　'+file.name,0);
      try{
        const id=await hash(file);
        if(getDoc(id)){dup.push(getDoc(id));continue}
        const d=await metadata(file,id);
        d.group=groups.some(g=>g.id===group)?group:'';
        await update(['files',id,file],['docs',id,d]);
        docs.push(d);added.push(d);
      }catch(e){
        console.warn(e);failed.push(file.name+'（'+(e.name==='PasswordException'?'暂不支持加密 PDF':e.name==='QuotaExceededError'?'本机空间不足':'无法读取或保存')+'）');
      }
    }
    if(added.length){
      if(!group)filter='all';
      $('libSearch').value='';
    }
    if(list.length===1&&!failed.length)await openDoc(added[0]||dup[0]);
    else if(added.length)showLib();
    const msg=[added.length?'已导入 '+added.length+' 篇文献':'',dup.length?(list.length===1?'文献已存在，已打开原有副本':'跳过 '+dup.length+' 篇重复文献'):'',failed.length?'导入失败　'+failed.slice(0,3).join('、'):''].filter(Boolean);
    toast(msg.join(' · '),failed.length?6500:2400);
  }finally{importing=false}
}
async function start(){
  setupIcons();reader.init();
  await initDB();
  if(!await read('prefs','initialized')){
    const blob=await (await fetch('./demo.pdf')).blob();
    const file=new File([blob],'从注意力机制到 Transformer.pdf',{type:'application/pdf'});
    const id=await hash(file);const d=await metadata(file,id);
    d.demo=true;d.title='从注意力机制到 Transformer';d.author='示例文献';
    await update(['files',id,file],['docs',id,d],['prefs','initialized',true],['prefs','demo',id]);
  }
  docs=await read('docs');groups=(await read('folders')).sort((a,b)=>a.created-b.created);
  preferredSort=sort=await read('prefs','sort')||sort;view=await read('prefs','view')||view;
  started=true;
  const demo=getDoc(await read('prefs','demo'));
  if(demo&&!demo.opened&&docs.length===1)await openDoc(demo,true);
  else showLib();
  navigator.storage?.persist?.().catch(()=>{});
}
$('files').onchange=ev=>{const f=Array.from(ev.target.files);ev.target.value='';importFiles(f)};
$('libSearch').oninput=renderLibrary;
document.addEventListener('click',async ev=>{
  if(!started)return;
  const b=ev.target.closest('[data-act]');
  const row=ev.target.closest('[data-id]'),d=row?getDoc(row.dataset.id):currentDoc();
  const gid=b?.closest('[data-group]')?.dataset.group;
  const act=b?.dataset.act;
  if(!b&&row)return openDoc(d);
  switch(act){
    case 'library':if(currentDoc())showLib();else showLib(true);break;
    case 'import':$('files').click();break;
    case 'filter':filter=gid;$('libSearch').value='';sort=filter==='recent'?'opened':preferredSort;renderLibrary();break;
    case 'newGroup':await editGroup();break;
    case 'groupMenu':{
      const g=groups.find(g=>g.id===gid);
      menu(b,[['Pencil','重命名分组',()=>editGroup(g)],['Trash2','删除分组',()=>deleteGroup(g),'danger']]);break;
    }
    case 'sort':menu(b,Object.entries(sorts).map(([id,name])=>['ArrowUpDown',name,()=>{preferredSort=sort=id;renderLibrary();setPref('sort',id)},'',id===sort]));break;
    case 'grid':case 'list':view=act;renderLibrary();setPref('view',view);break;
    case 'star':if(d)await toggleStar(d);break;
    case 'menu':if(d)docMenu(b,d);break;
    default:if(act&&currentDoc())reader.action(act,b);
  }
});
document.addEventListener('contextmenu',ev=>{
  const row=ev.target.closest('.paper'),g=ev.target.closest('[data-group]')?.querySelector('.ib');
  if(row||g){ev.preventDefault();if(row)docMenu(row.querySelector('[data-act=menu]'),getDoc(row.dataset.id));else g.click()}
});
document.addEventListener('pointerdown',e=>{
  if(!e.target.closest('#menu'))hideMenu();
  if(!e.target.closest('#popup,.cite,.refItem'))reader.closePopup();
});
window.addEventListener('resize',hideMenu);
document.addEventListener('scroll',e=>{
  if(!e.target.closest?.('#menu'))hideMenu();
},true);
document.addEventListener('keydown',ev=>{
  if(!started||$('dialog').open)return;
  if(ev.key==='Escape'&&!$('menu').hidden){hideMenu();return}
  if(ev.ctrlKey&&ev.key.toLowerCase()==='o'){ev.preventDefault();$('files').click();return}
  if(currentDoc())reader.key(ev);
  else if(ev.ctrlKey&&ev.key.toLowerCase()==='f'){ev.preventDefault();$('libSearch').focus()}
  else if(ev.key==='Enter'&&ev.target.matches('.paper'))ev.target.click();
});
document.addEventListener('dragover',ev=>{
  ev.preventDefault();if(!$('dialog').open&&ev.dataTransfer.types.includes('Files'))$('drop').hidden=false;
});
document.addEventListener('dragleave',ev=>{if(!ev.relatedTarget)$('drop').hidden=true});
document.addEventListener('drop',ev=>{
  ev.preventDefault();$('drop').hidden=true;
  if(!$('dialog').open)importFiles(Array.from(ev.dataTransfer.files));
});
window.addEventListener('unhandledrejection',ev=>{
  console.error(ev.reason);toast('操作未完成，请检查可用存储空间或重新打开文献。',5000);
});
start().catch(e=>{console.error(e);toast('无法初始化本地文献库。请检查磁盘空间后重新启动。',0)});
