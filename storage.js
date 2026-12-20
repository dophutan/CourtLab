'use strict';
const CourtStorage=(()=>{
 const QA=typeof location!=='undefined'&&new URLSearchParams(location.search).get('qa')==='1',DRAFT=QA?'courtlab-qa-draft':'courtlab-v3-draft', LIBRARY=QA?'courtlab-qa-library':'courtlab-v3-library';
 const key=()=>typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
 function read(k){const raw=localStorage.getItem(k);return raw?JSON.parse(raw):null;}
 function list(){const raw=read(LIBRARY);if(raw===null)return [];if(!Array.isArray(raw))throw Error('Thư viện không hợp lệ');return raw.map(e=>{if(!e||typeof e.id!=='string'||!e.doc)throw Error('Chiến thuật lưu không hợp lệ');return {...e,doc:CourtModel.normalize(e.doc)};});}
 function saveDraft(doc){localStorage.setItem(DRAFT,JSON.stringify(doc));}
 function loadDraft(){const raw=read(DRAFT);return raw?CourtModel.normalize(raw):null;}
 function save(doc,id=null){const items=list(),projectId=id||key(),data=CourtModel.normalize({...doc,projectId}),entry={id:projectId,updatedAt:new Date().toISOString(),doc:data};const i=items.findIndex(x=>x.id===projectId);if(i<0)items.push(entry);else items[i]=entry;localStorage.setItem(LIBRARY,JSON.stringify(items));return entry;}
 function remove(id){localStorage.setItem(LIBRARY,JSON.stringify(list().filter(x=>x.id!==id)));}
 function migrate(){
   if(QA)return false;
   if(list().some(e=>e.id==='legacy-v2'))return false;
   const raw=read('courtlab-v2')||read('courtlab-v1');if(!raw)return false;
   save(CourtModel.normalize(raw),'legacy-v2');return true;
 }
 return {list,saveDraft,loadDraft,save,remove,migrate};
})();
