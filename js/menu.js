document.addEventListener('click',e=>{
  const b=e.target.closest('[data-financial-module],[data-view]'); if(!b) return;
  window.__jt=b.dataset.jt||'';
  const m=b.dataset.financialModule; if(!m) return;
  if(m==='soon') document.getElementById('soonTitle').textContent=b.textContent;
  const view=document.getElementById(m), s=b.dataset.sub||'';
  if(view) view.dataset.sub=s;
  setTimeout(()=>{
    document.querySelectorAll('#financialAffairsSubnav button').forEach(x=>x.classList.toggle('active',x===b));
    const t=document.querySelector('#inventory #mType'); if(t&&(s==='in'||s==='out')) t.value=s;
  });
},true);
