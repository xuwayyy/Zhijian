// 小型元数据与 PDF 分开存储，显示文献库时不用把整本 PDF 读入内存。
let db;
const request = r => new Promise((resolve,reject)=>{
  r.onsuccess=()=>resolve(r.result); r.onerror=()=>reject(r.error);
});
export async function initDB(){
  const open=indexedDB.open('zhijian-library',1);
  open.onupgradeneeded=()=>['docs','files','folders','prefs'].forEach(k=>open.result.createObjectStore(k));
  db=await request(open);
  db.onversionchange=()=>db.close();
}
export function read(table,key){
  const store=db.transaction(table).objectStore(table);
  return request(key===undefined ? store.getAll() : store.get(key));
}
// 一个动作涉及多张表时，确保文件和索引同时保存或同时回滚。
export function update(...ops){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction([...new Set(ops.map(o=>o[0]))],'readwrite');
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error || new Error('保存未完成'));
    for(const [table,key,val] of ops){
      const s=tx.objectStore(table);
      if(val===undefined)s.delete(key); else s.put(val,key);
    }
  });
}
export const saveDoc=d=>update(['docs',d.id,d]);
export const setPref=(k,v)=>update(['prefs',k,v]);
export async function hash(file){
  const bytes=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
