(()=>{
 const one=s=>document.querySelector(s),frame=one('#scroller');
 const before=frame.scrollTop;
 const cite=one('.cite[data-ids="1,3"]');
 if(!cite)return {error:'Demo not loaded'};
 cite.click();
 const title1=one('.popContent h3')?.textContent;
 one('[data-act=nextRef]').click();
 const title3=one('.popContent h3')?.textContent;
 one('[data-index="2"]').click();
 one('.cite[data-ids="2"]').click();
 const title2=one('.popContent h3')?.textContent;
 const hits=document.querySelectorAll('.cite').length;
 return {before,after:frame.scrollTop,title1,title2,title3,hits,theme:one('#pages').style.getPropertyValue('--paper'),status:one('#statusText').textContent};
})()
