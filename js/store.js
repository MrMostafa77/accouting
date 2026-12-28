// تقسيم التخزين: accountingData/main للبيانات العامة، ومستند لكل شهر قيود accountingData/journal_YYYY-MM
window.createStore=function(FB){
  const main=FB.doc(FB.firestore,'accountingData','main');
  const part=m=>FB.doc(FB.firestore,'accountingData','journal_'+m);
  const cache={}, own=new Set();
  const size=o=>new TextEncoder().encode(JSON.stringify(o)).length;
  const hash=s=>{let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return s.length+'-'+h.toString(36);};
  function split(journal){
    const by={};
    (journal||[]).forEach(r=>{const m=/^\d{4}-\d{2}/.test(r.date)?String(r.date).slice(0,7):'nodate';(by[m]=by[m]||[]).push(r);});
    return Object.keys(by).sort().map(m=>{const json=JSON.stringify(by[m]);return {m,rev:hash(json),rows:JSON.parse(json)};});
  }
  // يرجّع القيود كاملة، أو null لو البيانات اتغيرت أثناء القراءة
  async function read(data){
    if(Array.isArray(data.journal)) return data.journal.map(x=>({...x}));
    const index=data.journalParts||{}, months=Object.keys(index).sort();
    const list=await Promise.all(months.map(async m=>{
      if(cache[m]?.rev===index[m]) return cache[m].rows;
      const s=await FB.getDoc(part(m));
      if(!s.exists()||s.data().rev!==index[m]) return null;
      cache[m]=s.data(); return cache[m].rows;
    }));
    return list.includes(null)?null:list.flat().map(x=>({...x}));
  }
  // حفظ ذرّي: إما كل الأجزاء تتحفظ أو لا شيء
  async function write(build){
    let written, result;
    await FB.runTransaction(FB.firestore,async tx=>{
      const snap=await tx.get(main), old=snap.exists()?snap.data():null;
      const next=build(old); result=null; written=[]; if(!next) return;
      const legacy=old&&Array.isArray(old.journal);
      const bk=FB.doc(FB.firestore,'accountingData','backup_before_split');
      const needBackup=legacy&&!(await tx.get(bk)).exists();
      const {journal,...rest}=next, index={}, before=(old&&old.journalParts)||{};
      split(journal).forEach(p=>{
        index[p.m]=p.rev;
        if(before[p.m]!==p.rev){ const d={rev:p.rev,rows:p.rows}; if(size(d)>1000000) throw new Error('month-too-big'); tx.set(part(p.m),d); written.push([p.m,d]); }
      });
      Object.keys(before).forEach(m=>{ if(!index[m]) tx.delete(part(m)); });
      result={...rest,journalParts:index};
      if(size(result)>1000000) throw new Error('main-too-big');
      if(needBackup) tx.set(bk,old);
      own.add(result.updatedAt); tx.set(main,result);
    });
    written.forEach(([m,d])=>cache[m]=d);
    return result;
  }
  return {main,read,write,own,size};
};
