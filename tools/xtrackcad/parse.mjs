import { readFileSync } from 'node:fs';
export const IN=25.4, D=Math.PI/180;
const num=s=>/^-?[\d.]+(e-?\d+)?$/i.test(s);
export const wrap=a=>{a=((a%360)+540)%360-180;return a===-180?180:a};
export function parse(file){
  let buf=readFileSync(file),txt;try{txt=new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch{txt=new TextDecoder('windows-1252').decode(buf)}
  txt=txt.replace(/^\uFEFF/,'');
  const out=[];let c=null,group='',contents='';
  for(const raw of txt.split(/\r?\n/)){const l=raw.replace(/#(?!\d).*$/,m=>raw.includes('"')&&raw.indexOf('"')<raw.indexOf('#')?m:'').trimEnd();let m;
    if(m=l.match(/^CONTENTS\s+(.*)/)){contents=m[1].trim();continue} if(m=l.match(/^SUBCONTENTS\s+(.*)/)){group=m[1].trim();c=null;continue}
    if(m=l.match(/^TURNOUT\s+(\S+)\s+"((?:[^"]|"")*)"/)){const t=m[2].replace(/""/g,'"').split('\t').map(s=>s.trim());c={scale:m[1],maker:t[0]||'',name:t[1]||'',no:t.slice(2).join(' ').trim(),group,ends:[],paths:[],segs:[]};out.push(c);continue}
    if(/^\S/.test(l)&&!/^\s*$/.test(l)){ if(!/^END/.test(l))c=null; continue}
    if(!c)continue; const w=l.trim().split(/\s+/);
    if(w[0]==='E'){const v=w.slice(1).filter(num).map(Number);c.ends.push(v.slice(0,3))}
    else if(w[0]==='P'){const q=l.match(/P\s+"([^"]*)"\s*(.*)/);if(q)c.paths.push([q[1],q[2].split(/\s+/).filter(num).map(Number)])}
    else if(w[0]==='S'){const v=w.slice(1).filter(num).map(Number).slice(-4);c.segs.push({t:'S',a:[v[0],v[1]],b:[v[2],v[3]]})}
    else if(w[0]==='C'){let v=w.slice(1).filter(num).map(Number);v=v.slice(-5);const [R,x,y,a0,a1]=v,r=Math.abs(R),pt=a=>[x+r*Math.sin(a*D),y+r*Math.cos(a*D)];c.segs.push({t:'C',r,x,y,a0,a1,a:pt(a0),b:pt(a0+a1)})}
    else if(w[0]==='J'){c.segs.push({t:'J'})}
  }
  return {contents,parts:out};
}
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
// Turn one definition into ends and routes; ends are [f,l,heading ccw] seen from the first end, in mm.
export function convert(t){
  const E=t.ends; if(!E.length)return{err:'no ends'}; if(t.segs.some(s=>s.t==='J'))return{err:'easement'};
  const list=[];
  for(const [name,p] of t.paths){let cur=[];for(const i of [...p,0]){if(i===0){if(cur.length)list.push([name,cur]);cur=[]}else cur.push(Math.abs(i))}}
  const routes=[],seen=new Set();let gap=0;
  for(const [name,ix] of list){
    const sg=ix.map(i=>t.segs[i-1]);if(sg.some(s=>!s))return{err:'bad path index'};
    const o=[];// orientation
    if(sg.length===1)o.push([sg[0],false]);else{
      const [p,q]=sg,d=[[dist(p.b,q.a),0],[dist(p.b,q.b),0],[dist(p.a,q.a),1],[dist(p.a,q.b),1]].sort((a,b)=>a[0]-b[0])[0];o.push([p,!!d[1]]);
      for(let i=1;i<sg.length;i++){const last=o[i-1][1]?o[i-1][0].a:o[i-1][0].b,rev=dist(last,sg[i].b)<dist(last,sg[i].a);gap=Math.max(gap,Math.min(dist(last,sg[i].b),dist(last,sg[i].a)));o.push([sg[i],rev])}}
    const A=o[0][1]?o[0][0].b:o[0][0].a,B=o.at(-1)[1]?o.at(-1)[0].a:o.at(-1)[0].b;
    const near=q=>{let b=[1e9,-1];E.forEach((e,i)=>{const d=dist(e,q);if(d<b[0])b=[d,i]});return b[0]<0.05?b[1]:-1};
    let a=near(A),b=near(B),path=o.map(([s,rev])=>s.t==='S'?['line',dist(s.a,s.b)*IN]:['arc',s.r*IN,(rev?1:-1)*s.a1]);
    if(a<0&&b<0){routes.push({a,b,path,name,loose:true});continue}
    if(a<0||(b>=0&&b<a)){[a,b]=[b,a];path=path.reverse().map(s=>s[0]==='arc'?['arc',s[1],-s[2]]:s)}
    const k=a+'>'+b;if(b>=0&&seen.has(k))continue;seen.add(k);routes.push({a,b,path,name});
  }
  if(gap>0.06)return{err:'gap in path '+gap.toFixed(2)};
  const e0=E[0],t0=(90-(e0[2]+180))*D;
  const loc=e=>{const dx=e[0]-e0[0],dy=e[1]-e0[1];return[(dx*Math.cos(t0)+dy*Math.sin(t0))*IN,(-dx*Math.sin(t0)+dy*Math.cos(t0))*IN,wrap(-(e[2]-(e0[2]+180)))]};
  const ends=E.map(loc);
  // error of each route against the stated end
  const walk=(s,path)=>{let [x,y,h]=[s[0],s[1],s[2]+180];for(const [k,u,v] of path){if(k==='line'){x+=u*Math.cos(h*D);y+=u*Math.sin(h*D)}else{const g=v>0?1:-1;const cx=x-g*u*Math.sin(h*D),cy=y+g*u*Math.cos(h*D);h+=v;x=cx+g*u*Math.sin(h*D);y=cy-g*u*Math.cos(h*D)}}return[x,y,wrap(h)]};
  for(const r of routes)if(r.a>=0&&r.b>=0){const w=walk(ends[r.a],r.path),q=ends[r.b];r.end=w;r.err=Math.hypot(w[0]-q[0],w[1]-q[1]);r.ang=Math.abs(wrap(w[2]-q[2]))}
  const used=new Set(routes.flatMap(r=>[r.a,r.b]));
  return{ends,routes,unused:ends.map((_,i)=>i).filter(i=>!used.has(i))};
}
