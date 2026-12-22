// Offline bibliographic index. Input and output coordinates are PDF.js scale-1
// viewport units. Text and position maps stay together throughout extraction.
const clean = s => s.normalize('NFKC').replace(/[\u00ad\u200b-\u200f\ufeff]/g,'')
  .replace(/[‐‑‒–—−﹣]/g,'-').replace(/[【〔]/g,'[').replace(/[】〕]/g,']').replace(/\s/g,' ');
const tidy = s => s.replace(/\s+/g,' ').replace(/(\p{Script=Han}) +(?=\p{Script=Han})/gu,'$1')
  .replace(/ +([.,:;，。])/g,'$1').replace(/([(【\[]) +/g,'$1').trim();
const median = a => a.length ? a.sort((u,v)=>u-v)[a.length >> 1] : 10;
const yearRE = /(?<![\d-])\b(?:18|19|20)\d\d[a-z]?\b(?!\.\d|-\d)/i;
const heading = /^(?:\d+\.?|[IVX]+\.)?(?:references(?:andnotes)?|bibliography|literaturecited|workscited|referencescited|参考文献(?:references)?|参考资料|參考文獻|引用文献|文献目录):?$/i;
const endHeading = /^(?:[A-Z0-9]+\.?\s+)?(?:appendix\b|appendices\b|supplementary\s+material\b|acknowledg[e]?ments?\b|author biographies|附录|致谢|作者简介|补充材料|利益冲突|收稿日期|编辑:)/i;
const numbers = /\[\s*(\d{1,4}(?:\s*[,、;~-]\s*\d{1,4}){0,40})\s*\]/g;
const starts = /^(?:\[\s*(\d{1,4})\s*\]|\(\s*(\d{1,4})\s*\)|(\d{1,4})[.、](?!\d)|(\d{1,3})\s+(?=[A-Z\p{Script=Han}]))\s*/u;
const keyStart = /^\[\s*([A-Za-z][A-Za-z&.+-]{0,16}\d{2,4}[a-z]?)\s*\]\s*/;
const hasHan = s => /\p{Script=Han}/u.test(s);
function start(text) {
  const m = text.match(starts);
  if (!m) return null;
  const n = Number(m[1]||m[2]||m[3]||m[4]);
  if (!n || n > 5000 || (m[3] && n>=1800 && n<=2099)) return null;
  return {n, style: m[1]?'square':m[2]?'round':m[3]?'dot':'plain', len:m[0].length};
}

// PDF.js often gives entire runs (e.g. "as presented in [8].") as one item.
// Estimate advances inside those runs only. Separate link runs stay exact.
function advance(c) {
  if (/[iljt!|.,;:'\s\[\]()]/.test(c)) return .28;
  if (/[fr-]/.test(c)) return .34;
  if (/[mMW@%]/.test(c)) return .84;
  if (/[A-Z]/.test(c)) return .65;
  return c.charCodeAt(0)>0x2fff ? 1 : .49;
}
function makeLine(items, page, col) {
  let text='', last=null, runs=[];
  for (const i of items) {
    if (last && i.str===last.str && Math.abs(i.x-last.x)<.8) continue;
    if (last && i.x - last.x - last.w > .13*i.h && !/\s$/.test(text) && !/^\s/.test(i.str)) text+=' ';
    runs.push({i, from:text.length, to:text.length+i.str.length});
    text+=i.str;
    last=i;
  }
  const x=items[0].x;
  return {text, s:text.trim(), runs, x, y:median(items.map(i=>i.y)), page, col,
    h:median(items.map(i=>i.h)), right:last.x+last.w};
}
function getRows({width,height,items}, page) {
  const sorted = items.map((i,index)=>({...i,index,original:i.str,str:clean(i.str||'')}))
    .filter(i=>i.str.trim() && i.w>0 && i.h>0).sort((a,b)=>a.y-b.y);
  const rows=[];
  for (const i of sorted) {
    let r = rows.at(-1);
    if (!r || i.y-r.y>Math.max(1,.24*Math.max(i.h,r.h))) {
      r={y:i.y,h:i.h,items:[]};
      rows.push(r);
    }
    r.items.push(i);
  }
  rows.forEach(r=>r.items.sort((a,b)=>a.x-b.x));
  // Look for a consistent gutter between columns. Narrow, centered paragraphs
  // should not be split just because they have large inter-word spaces.
  let split=0, score=2;
  for (let f=0;f<=10;f++) {
    const pivot=width*(.45+.01*f);
    let left=0,right=0,bridge=0;
    for (const r of rows) {
      const a=r.items[0].x, b=r.items.at(-1).x+r.items.at(-1).w;
      if (b-a<width*.09) continue;
      if (b<=pivot) left++;
      else if (a>=pivot) right++;
      else if (r.items.some((i,j)=>j && i.x>=pivot && r.items[j-1].x+r.items[j-1].w<=pivot &&
        i.x-r.items[j-1].x-r.items[j-1].w>r.h*1.04)) {left++;right++;}
      else bridge++;
    }
    const quality=Math.min(left,right) - bridge*.85 - Math.abs(f-5)*.25;
    if (quality>score) { score=quality; split=pivot; }
  }
  const columns=[[],[]];
  for (const r of rows) {
    const a=r.items;
    const j=split ? a.findIndex(i=>i.x>=split) : -1;
    if (j>0 && a[j].x-a[j-1].x-a[j-1].w>r.h*.78) {
      columns[0].push(makeLine(a.slice(0,j),page,0));
      columns[1].push(makeLine(a.slice(j),page,1));
    } else {
      const c=j===0?1:0;
      columns[c].push(makeLine(a,page,c));
    }
  }
  return columns.flat().filter(l=>l.s && !(height && (l.y<.09*height || l.y>.91*height)
    && /^(?:-?\s*\d{1,5}\s*-?|page \d+(?: of \d+)?)$/i.test(l.s)));
}
function join(rows) {
  let raw='';
  for (const r of rows) {
    if (!r) continue;
    if (/[a-z]-$/i.test(raw) && /^[a-z]/.test(r) &&
        !/^(?:based|level|supervised|specific|wise|to-|centric|scale|dimensional)\b/.test(r)) raw=raw.slice(0,-1);
    else if (!/[-/]$/.test(raw)) raw+=' ';
    raw+=r;
  }
  return tidy(raw);
}

const trimField = s => tidy(s).replace(/^[\s.,:;，。]+|[\s.,，。;]+$/g,'');
const journal = /^(?:in\b|proc\.|proceedings\b|journal\b|arxiv\b|advances in\b|transactions\b|vol\.|https?:|doi:|pp\.|pages?\s+\d)/i;
function titleSource(rest) {
  rest=trimField(rest);
  const mark=rest.search(/\[(?:J|M|C|D|N|R|S|P|EB|DB|A)(?:\/[A-Z]+)?\]/i);
  if (mark!==-1) return [trimField(rest.slice(0,mark)),trimField(rest.slice(mark).replace(/^\[[^\]]+\](?:\s*\/\/)?/,''))];
  let sep=rest.search(/[。]|\.(?=\s+\S)|[?!](?=\s+[^a-z\s])/);
  if (sep<0) sep=rest.search(/,\s+(?:in\b|pp\.|vol\.|proc\.|arxiv\b|(?:19|20)\d\d$)/i);
  if (sep<0) return [rest,''];
  return [trimField(rest.slice(0,sep+(/[?!]/.test(rest[sep])?1:0))),trimField(rest.slice(sep+1))];
}
function metadata(raw) {
  const yr=raw.match(yearRE);
  const year=yr?.[0] || '';
  let authors='',title='',source='';
  // IEEE and similar citation styles place the article title in quotes.
  const quoted=raw.match(/[“"「《]([^”"」》]{3,300})[”"」》]/);
  if (quoted && quoted.index>1 && !/[.!?]\s+\w+\s+\w+/.test(raw.slice(0,quoted.index).replace(/\b[A-Z]\./g,''))) {
    authors=trimField(raw.slice(0,quoted.index));
    title=trimField(quoted[1]);
    source=trimField(raw.slice(quoted.index+quoted[0].length));
  } else {
    let sep=-1;
    for (const m of raw.matchAll(/[.。](?=\s*[\p{L}\p{N}“"(])/gu)) {
      const p=m.index;
      if (p<2) continue;
      // Vancouver and some APA variants end their author list with an
      // initial. Distinguish 'Smith J. Title' from 'J. Smith. Title'.
      const suffixInitial=/^\p{Lu}[\p{L}'’-]+,?\s+\p{Lu}(?:$|[.,\p{Lu}])/u.test(raw.slice(0,p))
        && /(?:^|[\s.])\p{Lu}$/u.test(raw.slice(0,p)) && !/^\s*(?:et al\b|and\b|\p{Lu}\.)/u.test(raw.slice(p+1))
        && !/^\p{Lu}[\p{L}'’-]+ \p{Lu}\.\s+\p{Lu}[\p{L}'’-]+(?:,|\.\s+(?:19|20)\d\d| and\b)/u.test(raw);
      if (!suffixInitial && /(?:^|[\s,.-])(?:\p{Lu}|Dr|Prof|Jr|Sr|St|van|Ph|Th|Ch|Mc|MSc)$/u.test(raw.slice(0,p))) continue;
      if (/\d$/.test(raw.slice(0,p)) && /^\d/.test(raw.slice(p+1))) continue;
      sep=p;
      break;
    }
    // APA/ACL: Smith, J. (2021). Title. Venue.  Also handle 'Name. 2021.'
    const early=yr && /^(?:\s*\))?[\s.:,]+/.test(raw.slice(yr.index+year.length)) &&
      (sep<0 || sep>=yr.index-4 || raw.slice(0,yr.index).trim().endsWith('('));
    if (early) {
      authors=trimField(raw.slice(0,yr.index).replace(/\(\s*$/,''));
      [title,source]=titleSource(raw.slice(yr.index+year.length).replace(/^\s*\)/,''));
    } else if (sep>0) {
      authors=trimField(raw.slice(0,sep));
      [title,source]=titleSource(raw.slice(sep+1));
    } else if (hasHan(raw) && /[。．]/.test(raw)) {
      const p=raw.search(/[。．]/);
      authors=trimField(raw.slice(0,p));
      [title,source]=titleSource(raw.slice(p+1));
    }
  }
  if (authors.length>800 || title.length<2 || journal.test(title) && !source) {
    title=''; authors=''; source='';
  }
  if (authors && /\b(?:[A-Z]|et al|[A-Z]\.[A-Z])$/.test(authors) && !/^[A-Z ]+$/.test(authors)) authors+='.';
  return {year,authors,title,source};
}
function firstAuthor(authors) {
  const a=authors.split(/,|;|，|、|\s+(?:and\b|&|et al\b)|等/)[0].trim();
  if (hasHan(a)) return a.replace(/等.*$/,'');
  const names=a.replace(/(?:\s+[A-Z]\.)+$/,'').match(/[\p{L}\p{M}'’-]+/gu);
  return names?.at(-1) || '';
}

function bibliography(lines) {
  const headers=lines.flatMap((l,i)=>heading.test(l.s.replace(/\s+/g,''))?[i]:[]);
  let head=headers.at(-1)??-1;
  // A running header on later pages sometimes repeats the title.
  if (headers.length>1) {
    head=headers.find(h=>lines.slice(h+1,h+7).some(l=>start(l.s)?.n===1 || yearRE.test(l.s))) ?? head;
  }
  let end=lines.length;
  const markers=[],keyed=[],seenKeys=new Set();
  for (let i=head+1;i<lines.length;i++) {
    const l=lines[i];
    if (head>=0 && i>head+1 && endHeading.test(l.s)) {end=i;break;}
    const mark=start(l.s);
    if (mark) markers.push({...mark,i});
    const key=l.s.match(keyStart);
    if (head>=0 && key && !seenKeys.has(key[1])) {
      keyed.push({i,len:key[0].length,n:key[1]});
      seenKeys.add(key[1]);
    }
  }
  // A missing heading is accepted when at least two consecutive numbers
  // introduce substantial entries. Prefer the longest sequential list.
  let best=keyed.length && keyed[0].i-head<5?keyed:null;
  for (let k=0;k<markers.length;k++) {
    const m=markers[k];
    if (m.n>1 && !(head>=0 && k===0 && m.i-head<4)) continue;
    const list=[m];
    for (let j=k+1;j<markers.length;j++) {
      const n=markers[j], last=list.at(-1);
      if (n.i-last.i>60) break;
      if (n.n>last.n+10) continue;
      if (n.style===m.style && n.n>last.n && (n.n===last.n+1 || list.length>2 ||
          (head>=0 && ['square','round'].includes(m.style)))) list.push(n);
    }
    if (head<0 && (list.length<2 || m.i<lines.length*.15 || m.style==='plain')) continue;
    if (head>=0 && (m.i-head>10 || (m.style==='plain' && list.length===1 && m.i-head>1))) continue;
    const sample=lines.slice(m.i,Math.min((list[2]?.i ?? list.at(-1).i+4),end)).map(l=>l.s).join(' ');
    if (head<0 && (!yearRE.test(sample) || sample.length<45)) continue;
    if (!best || list.length>best.length) best=list;
  }
  if (head<0 && !best) return {refs:[],head:lines.length,end};
  if (head<0) {
    head=best[0].i;
    const e=lines.findIndex((l,i)=>i>head && endHeading.test(l.s));
    if (e>=0) end=e;
  }
  const refs=[];
  function add(i,stop,len,n) {
    const line=lines[i];
    const rows=[line.s.slice(len)];
    for (let j=i+1;j<stop && j<i+40;j++) {
      const l=lines[j];
      if (headers.includes(j)) continue;
      if (l.page===lines[j-1].page && l.col===lines[j-1].col &&
          l.y-lines[j-1].y>4*l.h && rows.join('').length>15) break;
      rows.push(l.s);
    }
    const raw=join(rows);
    if (raw.length<4) return;
    const fields=metadata(raw);
    const surname=firstAuthor(fields.authors);
    const id=n?String(n):'a'+(refs.length+1);
    const label=n?'['+n+']':(surname && fields.year?surname+', '+fields.year:'文献 '+(refs.length+1));
    refs.push({id,label,raw,...fields,page:line.page,x:line.x,y:line.y-line.h*.85});
  }
  if (best) {
    best=best.filter(m=>m.i<end);
    const last=best.at(-1);
    if (!last) return {refs,head,end};
    // Appendices can start on a fresh page without an explicit heading.
    for(let i=last.i+1;i<end;i++) {
      const a=lines[i-1], b=lines[i];
      if (a.page!==b.page && /[.。]$/.test(a.s) &&
          yearRE.test(join(lines.slice(last.i,i).map(l=>l.s)))) {end=i; break;}
    }
    best.forEach((m,k)=>add(m.i,best[k+1]?.i??end,m.len,m.n));
  } else {
    // Author-year bibliographies normally use hanging indents. Work back
    // from each year when the list of authors wraps over multiple lines.
    const candidates=[];
    const earlyYear = /(?:^|[.(。]\s*)(?:18|19|20)\d\d[a-z]?\)?[.:。](?:\s|$|[\u4e00-\u9fff])/;
    const authorDate=lines.slice(head+1,end).filter(l=>earlyYear.test(l.s)).length>=2;
    for (let i=head+1;i<end;i++) {
      const l=lines[i], m=l.s.match(yearRE);
      if (!m || /^(?:doi|https?:|arxiv|isbn|vol\.)/i.test(l.s)) continue;
      if (authorDate && (!earlyYear.test(l.s) || (m.index===0 && l.s===m[0]+'.' && lines[i-1]?.s.endsWith('-')))) continue;
      if (m.index>0 && /(?:\d[-,:]|\d\s*\(|\b(?:pp|pages)\.?\s*)$/i.test(l.s.slice(0,m.index))) continue;
      let k=i;
      while (k>head+1 && k>i-12) {
        const a=lines[k-1], b=lines[k];
        if (yearRE.test(a.s) || headers.includes(k-1) || a.page!==b.page || a.col!==b.col || b.y-a.y>2*a.h) break;
        if (b.x-a.x>l.h*.32) {k--;break;}
        if (b.x<a.x-l.h*.32 || (/[.。]$/.test(a.s) && !/^[\d(]/.test(b.s))) break;
        k--;
      }
      if (!candidates.length) k=head+1;
      if (k>(candidates.at(-1)??head)) candidates.push(k);
    }
    candidates.forEach((i,k)=>add(i,candidates[k+1]??end,0,null));
  }
  return {refs,head,end};
}

function originalOffset(i,n) {
  if (n===0 || i.str===i.original) return n;
  if (n===i.str.length) return i.original.length;
  let offset=0;
  for (const c of i.original) {
    offset+=c.length;
    n-=clean(c).length;
    if (n<=0) break;
  }
  return offset;
}
function box(l,a,b,ids) {
  const spans=[];
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  while (a<b && /\s/.test(l.text[a])) a++;
  while (b>a && /\s/.test(l.text[b-1])) b--;
  if (b<=a || !ids.length) return;
  for (const {i,from,to} of l.runs) {
    if (to<=a || from>=b) continue;
    const k=Math.max(a-from,0), j=Math.min(b,to)-from;
    spans.push({index:i.index,start:originalOffset(i,k),end:originalOffset(i,j)});
    let x=i.x, r=i.x+i.w;
    if (k>0 || j<to-from) {
      let full=0,before=0,inside=0;
      for (let n=0;n<to-from;n++) {
        const w=advance(i.str[n]);
        full+=w;
        if (n<k) before+=w;
        else if (n<j) inside+=w;
      }
      x+=i.w*before/full;
      r=x+i.w*inside/full;
    }
    left=Math.min(left,x); right=Math.max(right,r);
    top=Math.min(top,i.y-i.h*.86); bottom=Math.max(bottom,i.y+i.h*.19);
  }
  if (!spans.length || right<=left) return;
  return {page:l.page,x:left,y:top,w:right-left,h:bottom-top,ids,text:l.text.slice(a,b),spans};
}
function parseNums(s,valid) {
  const ids=new Set();
  for (const part of s.split(/[,;、]/)) {
    const [a,b=a]=part.split(/[-~]/).map(Number);
    if (!a || b<a || b-a>200) continue;
    for (let j=a;j<=b;j++) if (valid.has(String(j))) ids.add(String(j));
  }
  return [...ids];
}
const fold=s=>s.normalize('NFD').replace(/[\p{M}\s.'’-]/gu,'').toLowerCase();
function bodyHits(lines,refs) {
  const hits=[],possible=[],superNums=[];
  const valid=new Set(refs.map(r=>r.id));
  const years=new Map();
  for (const r of refs) {
    const name=firstAuthor(r.authors);
    if (!name || !r.year) continue;
    if (!years.has(r.year)) years.set(r.year,[]);
    years.get(r.year).push({name,id:r.id,search:fold(name)});
  }
  const numbered=refs.some(r=>/^\d/.test(r.id));
  const keyed=refs.some(r=>/^\[[A-Za-z]/.test(r.label));
  for (let k=0;k<lines.length;k++) {
    const l=lines[k],next=lines[k+1];
    const text=l.text;
    const joined=text+' '+(next?.text.slice(0,150)||'');
    const add=(a,b,ids,list=hits)=>{
      if (a>=text.length || !ids.length) return;
      const one=box(l,a,Math.min(b,text.length),ids);
      if (one) list.push(one);
      if (b>text.length+1 && next) {
        const two=box(next,0,b-text.length-1,ids);
        if (two) list.push(two);
      }
    };
    if (keyed) {
      for (const m of joined.matchAll(/\[([A-Za-z][A-Za-z0-9&.+,;\s-]{1,130})\]/g)) {
        const keys=m[1].split(/[,;\s]+/).filter(k=>valid.has(k));
        if (keys.length) add(m.index,m.index+m[0].length,keys);
      }
    }
    if (numbered) {
      for (const m of joined.matchAll(numbers)) add(m.index,m.index+m[0].length,parseNums(m[1],valid));
      for (const m of text.matchAll(/\(\s*(\d{1,3}(?:\s*[,、;~-]\s*\d{1,3}){0,25})\s*\)/g)) {
        if (/(?:fig(?:ure)?|eq(?:uation)?|tab(?:le)?|sec(?:tion)?|式|图|表)\.?\s*$/i.test(text.slice(0,m.index))) continue;
        if (m.index===0 && m[0]===l.s) continue;
        add(m.index,m.index+m[0].length,parseNums(m[1],valid),possible);
      }
      // Superscript numbers often arrive as a separate row a few points
      // above the baseline. Require a preceding word to avoid page numbers.
      for (const run of l.runs) {
        const i=run.i;
        if (!/^\s*\d{1,3}(?:\s*[,;-]\s*\d{1,3})*\s*$/.test(i.str)) continue;
        const prev=[l,next,lines[k+2]].find(row=>row?.page===l.page && row.runs.some(({i:p})=>
          i.h<=p.h*.89 && p.y-i.y>p.h*.12 && p.y-i.y<p.h*.68 &&
          Math.abs(i.x-p.x-p.w)<p.h*.45 && /[\p{L}。.,)]\s*$/u.test(p.str)));
        if (prev) add(run.from,run.to,parseNums(i.str,valid),superNums);
      }
    }
    if (!years.size) continue;
    for (const m of joined.matchAll(/(?:18|19|20)\d\d[a-z]?\b/g)) {
      const group=years.get(m[0]);
      if (!group) continue;
      const prefix=joined.slice(Math.max(0,m.index-90),m.index);
      // Match a first author, optional coauthor, and a year. Do not turn an
      // isolated year into a link when several works share that year.
      const tail=prefix.match(/(?:\s+(?:et\s+al\.?|(?:and|&)\s+(?:(?:de|van|von)\s+)?[\p{L}\p{M}'’-]+)|等(?:人)?)?\s*[,([]?\s*$/iu)[0];
      const names=prefix.slice(0,prefix.length-tail.length);
      const last=names.match(/(?:[\p{L}\p{M}'’-]+)$/u)?.[0];
      if (!last) continue;
      const search=fold(last);
      const found=group.filter(r=>r.search && (r.search===search || (hasHan(r.name) && search.endsWith(r.search))));
      if (!found.length) continue;
      const len=hasHan(last)?found[0].name.length:last.length;
      let a=m.index-tail.length-len, b=m.index+m[0].length;
      if (joined[a-1]==='(' || joined[a-1]==='[') a--;
      if (joined[b]===')' || joined[b]===']') b++;
      add(a,b,found.map(r=>r.id));
    }
  }
  if (!hits.length) hits.push(...possible);
  hits.push(...superNums);
  return hits;
}

/**
 * pages: [{width,height,items:[{str,x,y,w,h}]}], y is the baseline.
 * Returned page numbers start at 1. Spans are zero-based UTF-16 offsets
 * into the original input items, for optional DOM Range refinement.
 */
export function analyze(pages) {
  const lines=pages.flatMap((p,i)=>getRows(p,i+1));
  const {refs,head,end}=bibliography(lines);
  const hits=refs.length?bodyHits(lines.slice(0,head).concat(lines.slice(end)),refs):[];
  return {references:refs,hits};
}

// Named PDF "cite." links can survive unconventional numbering or a
// localized heading. Use only text at the link destination in this case.
export function linkedExcerpt(page,number,x,y) {
  if(!page)return '';
  const rows=getRows(page,number);
  const starts=rows.map((r,i)=>({i,dx:Math.abs(r.x-x),dy:r.y-y}))
    .filter(t=>t.dx<65&&t.dy>=-3&&t.dy<29)
    .sort((a,b)=>(Math.abs(a.dy-9)+a.dx*.2)-(Math.abs(b.dy-9)+b.dx*.2));
  if(!starts.length)return '';
  const i=starts[0].i;
  const lines=[rows[i].s];
  for(let j=i+1;j<rows.length&&j<i+7;j++){
    const r=rows[j],prior=rows[j-1];
    if(r.col!==rows[i].col||r.y-prior.y>r.h*1.85||start(r.s)||keyStart.test(r.s))break;
    if(r.x<=rows[i].x+2&&/[.。]$/.test(prior.s)&&yearRE.test(lines.join(' ')))break;
    lines.push(r.s);
  }
  return join(lines);
}
