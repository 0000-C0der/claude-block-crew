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
    if(n==='tts'){Object.defineProperty(w,'soundButton',{value:undefined});Object.defineProperty(w,'onSound',{value:undefined});return w;} // the shell shows the one sound button
    return w;}))};
})();
