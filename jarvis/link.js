/* Lets crew.html and home.html run inside the Jarvis shell (index.html): both use the shell's one connection to Claude.
   Values are rebuilt in the shell's own window first, because the platform refuses objects that come from another window. */
window.IN=(()=>{try{return parent!==self&&!!parent.JARVIS;}catch(_){return false;}})();
if(IN)document.documentElement.classList.add('in');
window.JC=(()=>{
  const own=window.claude;if(!IN)return own;
  const P=parent;if(!P.claude)return undefined;
  const lift=v=>{
    if(v===null||typeof v!=='object')return v;
    if(Array.isArray(v)){const a=new P.Array();for(const x of v)a.push(lift(x));return a;}
    if(v instanceof Blob)return new P.Blob([v],{type:v.type});
    if(v instanceof AbortSignal){const c=new P.AbortController();if(v.aborted)c.abort();else v.addEventListener('abort',()=>c.abort());return c.signal;}
    const p=Object.getPrototypeOf(v);
    if(p===Object.prototype||p===P.Object.prototype||p===null){const o=new P.Object();for(const k of Object.keys(v))o[k]=lift(v[k]);return o;}
    return v;};
  const REF=new Set(['doc','collection','where','orderBy','limit']);
  const wrap=o=>{
    if(!o||(typeof o!=='object'&&typeof o!=='function'))return o;
    const w=typeof o==='function'?(...a)=>o(...a.map(lift)):{},seen=new Set(['constructor','prototype','length','name','arguments','caller']);
    for(let q=o;q&&q!==P.Object.prototype&&q!==P.Function.prototype&&q!==Object.prototype&&q!==Function.prototype;q=Object.getPrototypeOf(q))
      for(const k of Object.getOwnPropertyNames(q)){if(seen.has(k))continue;seen.add(k);
        const f=(()=>{try{return o[k];}catch(_){}})();
        Object.defineProperty(w,k,typeof f==='function'?{value:(...a)=>{const r=o[k](...a.map(lift));return REF.has(k)?wrap(r):r;}}:{get:()=>o[k]});}
    return w;};
  const got={};
  return {use:n=>got[n]||(got[n]=P.claude.use(n).then(x=>{
    if(!x)return x;const w=wrap(x);
    if(n==='tts'){Object.defineProperty(w,'soundButton',{value:undefined});return w;} // the shell shows the one sound button
    return w;}))};
})();

/* inside Jarvis the buttons carry drawn line icons in place of emoji */
if(window.IN)(()=>{
  const P={'✨':'<path d="M12 3l2 6.5L20.5 12 14 14.500 12 21l-2-6.500L3.500 12 10 9.500z"/>','🚀':'<path d="M12 2.500c3.500 2.500 5 6 5 9.500l-1.500 4h-7L7 12c0-3.500 1.500-7 5-9.500zM7 12l-3 4 4.500 0M17 12l3 4-4.500 0M10 19l2 3 2-3"/><circle cx="12" cy="9.500" r="1.700"/>',
  '🔊':'<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.200 4.200 0 010 6M18 6.500a8 8 0 010 11"/>','✅':'<path d="M4 4h16v16H4zM8 12l3 3 5.500-6"/>','📅':'<path d="M4 6h16v14H4zM4 10.500h16M8 3.500V8M16 3.500V8"/>','🏡':'<path d="M3.500 11.500L12 4l8.500 7.500M6 10v10h12V10M10 20v-5.500h4V20"/>',
  '🎙':'<path d="M9 6a3 3 0 016 0v6a3 3 0 01-6 0zM5.500 11.500a6.500 6.500 0 0013 0M12 18v3.500M9 21.500h6"/>','📷':'<path d="M3.500 8H8l1.500-2.500h5L16 8h4.500v11.500h-17z"/><circle cx="12" cy="13.300" r="3.400"/>','💶':'<circle cx="12" cy="12" r="8.500"/><path d="M15.500 8.500a4.300 4.300 0 100 7M7.500 11h5.500M7.500 13.300h5"/>',
  '📦':'<path d="M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9"/>','🛒':'<path d="M3 4.500h2.800L8 15h9.500l2.500-7.500H6.500"/><circle cx="9.500" cy="19" r="1.500"/><circle cx="16" cy="19" r="1.500"/>','🌿':'<path d="M5 20C5 10 10 4.500 20 4c0 9-5 14-12 13M5 20c1.500-5 4.500-8 9-10"/>','⏹':'<path d="M6.500 6.500h11v11h-11z"/>','⟳':'<path d="M19.500 12a7.500 7.500 0 11-2.300-5.400M19.500 3.500v4.500H15"/>'};
  P['🎤']=P['🎙'];const R=new RegExp('^\\s*('+Object.keys(P).join('|')+')\\ufe0f?\\s*','u');
  const one=t=>{const m=R.exec(t.nodeValue);if(!m)return;const e=t.parentElement;if(!e||!e.closest('button,.btn,span[aria-hidden]'))return;
    const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('class','ic');s.setAttribute('aria-hidden','true');s.innerHTML=P[m[1]];
    const rest=t.nodeValue.slice(m[0].length);if(!rest&&t.parentNode.childNodes.length===1)s.classList.add('solo');t.nodeValue=rest;e.insertBefore(s,t);};
  const all=n=>{if(n.nodeType===3)return one(n);if(n.nodeType!==1||/^(SCRIPT|STYLE)$/.test(n.nodeName))return;const w=document.createTreeWalker(n,NodeFilter.SHOW_TEXT),l=[];while(w.nextNode())l.push(w.currentNode);l.forEach(one);};
  addEventListener('DOMContentLoaded',()=>{all(document.body);new MutationObserver(ms=>{for(const m of ms)m.type==='characterData'?one(m.target):m.addedNodes.forEach(all);}).observe(document.body,{childList:true,subtree:true,characterData:true});});
})();
