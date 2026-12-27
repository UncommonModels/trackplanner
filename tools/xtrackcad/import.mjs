import { writeFileSync, mkdirSync, rmSync, readdirSync } from 'node:fs'; import { parse, convert, wrap } from './parse.mjs'; import { TABLE, GAUGE } from './table.mjs';
// Usage: node tools/xtrackcad/import.mjs <XTrackCAD params folder> <output folder> <planner folder>
const [,,P,OUT,NATIVE]=process.argv; const {expandLibrary,mirrorFit}=await import(NATIVE+'/js/core/parts.js'); const {allLibs}=await import(NATIVE+'/tests/lib/helpers.js'); const nat=new Map(allLibs().map(l=>[l.id,l]));
rmSync(OUT,{recursive:true,force:true});mkdirSync(OUT,{recursive:true});
const r3=v=>+(+v).toFixed(4), L='ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''), norm=s=>s.toUpperCase().replace(/^6-/,'').replace(/[^A-Z0-9]/g,'').replace(/^0+(?=\d)/,'');
// Where a path leads from [f, l, heading]; and the smallest change of its lengths, radii and angles that makes it end exactly at a joint.
const D=Math.PI/180,walk=(s,path)=>{let [x,y,h]=s;for(const [k,u,v] of path){if(k==='line'){x+=u*Math.cos(h*D);y+=u*Math.sin(h*D)}else{const g=v>0?1:-1,cx=x-g*u*Math.sin(h*D),cy=y+g*u*Math.cos(h*D);h+=v;x=cx+g*u*Math.sin(h*D);y=cy-g*u*Math.cos(h*D)}}return[x,y,h]};
function fit(start,path,goal){
  let q=path.map(s=>[...s]);const ref=q.flatMap((s,i)=>s.slice(1).map((_,j)=>[i,j+1]));
  for(let it=0;it<30;it++){const w=walk(start,q),e=[goal[0]-w[0],goal[1]-w[1],wrap(goal[2]-w[2])];if(Math.hypot(...e)<1e-11)break;
    const J=ref.map(([i,j])=>{const d=1e-6,z=q.map(s=>[...s]);z[i][j]+=d;const v=walk(start,z);return[(v[0]-w[0])/d,(v[1]-w[1])/d,(v[2]-w[2])/d]});
    const M=[0,1,2].map(a=>[0,1,2].map(b=>J.reduce((n,c)=>n+c[a]*c[b],0)).concat(e[a]));
    for(let a=0;a<3;a++){let k=a;for(let b=a;b<3;b++)if(Math.abs(M[b][a])>Math.abs(M[k][a]))k=b;[M[a],M[k]]=[M[k],M[a]];if(Math.abs(M[a][a])<1e-12)return null;for(let b=0;b<3;b++)if(b!==a){const f=M[b][a]/M[a][a];for(let c=a;c<4;c++)M[b][c]-=f*M[a][c]}}
    const l=[0,1,2].map(a=>M[a][3]/M[a][a]);ref.forEach(([i,j],n)=>{q[i][j]+=J[n][0]*l[0]+J[n][1]*l[1]+J[n][2]*l[2]})}
  const w=walk(start,q);return Math.hypot(goal[0]-w[0],goal[1]-w[1],wrap(goal[2]-w[2]))<1e-9&&q.every((s,i)=>s[1]>0&&Math.abs(s[1]-path[i][1])<Math.max(3,path[i][1]*0.03))?q:null}
const NAMES={straight:'Straight',buffer:'Buffer stop',curve:'Curve',turnout:'Turnout',wye:'Wye turnout',curvedTurnout:'Curved turnout',threeway:'Three-way turnout',crossing:'Crossing',singleSlip:'Single slip',doubleSlip:'Double slip',singleCrossover:'Single crossover',doubleCrossover:'Double crossover',doubleStraight:'Double straight',doubleCurve:'Double curve',doubleCrossing:'Double-track crossing'};
/** The maker's part number, or nothing when the field holds a description. */
function code(text){
  if(/^(?=.*\d)[\w.\-\/+&]{1,24}$/.test(text))return text;
  const c=text.replace(/\([^)]*\)/g,'').replace(/ (Right|Left)$/,(_,h)=>'/'+h[0]).trim();
  return /^[A-Z0-9][A-Z0-9.\-\/+& m]{0,23}$/.test(c)&&!/^(BUMPER|HXXXX)$/.test(c)?c:'';
}
/** A name made from the shape alone. */
function title(row,c,inches){
  const size=v=>inches?`${+(v/25.4).toFixed(2)} in`:`${+v.toFixed(1)} mm`,deg=v=>`${+Math.abs(v).toFixed(1)}°`,len=p=>p.reduce((n,s)=>n+(s[0]==='line'?s[1]:s[1]*Math.abs(s[2])*Math.PI/180),0),bits=[];
  const paths=row.tracks?row.tracks.map(t=>t.path):[],main=row.length??(paths.length?len(paths[0]):0),k=NAMES[row.kind]+(row.side?` ${row.side}`:'');
  if(row.kind==='curve'){const a=row.tracks?paths[0].filter(s=>s[0]==='arc').map(s=>s[1]):[row.radius];if(a.length)bits.push(`R ${size(Math.max(...a))}`);if(row.angle)bits.push(deg(row.angle))}
  else{const turn=paths.slice(row.kind==='wye'?0:1).map(p=>p.reduce((n,s)=>n+(s[0]==='arc'?s[2]:0),0)).filter(v=>Math.abs(v)>0.05);bits.push(size(main));if(row.angle)bits.push(deg(row.angle));else if(turn.length&&/urnout|wye|threeway/.test(row.kind))bits.push(deg(turn[0]))}
  return `${k} ${bits.join(', ')}`;
}
const left=[],index=[];let total=0;
for(const T of TABLE){
  const src=parse(P+'/'+T.file);
  // Sizes are named in the unit in which most straights are round.
  const L0=src.parts.flatMap(t=>{const c=convert(t);return!c.err&&c.routes.length===1&&c.routes[0].path.length===1&&c.routes[0].path[0][0]==='line'?[c.routes[0].path[0][1]]:[]}),round=(v)=>Math.abs(v-Math.round(v))<0.02,inches=L0.filter(v=>round(v/25.4*8)).length>L0.filter(v=>round(v*2)).length;
  const have=new Set((T.native||[]).flatMap(n=>nat.get(n).parts.flatMap(p=>[p.number,...(p.aliases||[])]).map(norm))),parts=[],used=new Map();
  const skip=(t,why)=>left.push([T.id,code(t.no),why]);
  for(const t of src.parts){
    if(T.native&&t.no.split(/[\/,; ]+/).concat(t.no).some(n=>n&&have.has(norm(n))))continue;
    if(/^\W*$/.test(t.name+t.no))continue;
    // The shared end of a turnout comes first.
    let c=convert(t);
    if(!c.err&&c.routes.length>1){const n={};c.routes.forEach(r=>[r.a,r.b].forEach(i=>n[i]=(n[i]||0)+1));const hub=+Object.entries(n).sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0][0];if(hub>0&&n[hub]===c.routes.length){t.ends=[t.ends[hub],...t.ends.filter((_,i)=>i!==hub)];c=convert(t)}}
    if(c.err){skip(t,c.err.startsWith('gap')?'its path has a gap':c.err==='no ends'?'no track ends':c.err==='easement'?'easement curve':'its path is incomplete');continue}
    const rs=c.routes.filter(r=>r.a>=0&&r.b>=0),table=/turn ?table|drehscheibe|transfer/i.test(t.name);
    if(table||c.ends.length>12){skip(t,'turntable or transfer table');continue}
    let row={};// Only the shape and the maker's part number are taken over; descriptions are not.
    const no=code(t.no),base={number:no,name:''};
    if(c.ends.length===1&&c.routes.length>=1&&c.routes[0].path.every(s=>s[0]==='line')){const len=c.routes[0].path.reduce((n,s)=>n+s[1],0);if(len<1){skip(t,'no length');continue}row={kind:'buffer',length:r3(len)}}
    else{
      if(c.unused.length||c.routes.length!==rs.length||!rs.length){skip(t,'some track ends are not connected');continue}
      const e=Math.max(...rs.map(r=>r.err)),a=Math.max(...rs.map(r=>r.ang));if(e>0.6||a>0.6){skip(t,'its ends and its track do not match');continue}
      const path=p=>p.filter(s=>s[0]!=='line'||s[1]>0.001).map(s=>s[0]==='arc'?['arc',r3(s[1]),r3(s[2])]:['line',r3(s[1])]).reduce((o,s)=>{const q=o.at(-1);if(q&&q[0]===s[0]&&(s[0]==='line'||(Math.abs(q[1]-s[1])<0.01&&q[2]*s[2]>0))){q[q.length-1]=r3(q.at(-1)+s.at(-1))}else o.push([...s]);return o},[]);
      const ps=rs.map(r=>path(r.path)),E=c.ends,n=E.length,flat=p=>p.every(s=>s[0]==='line'),turn=p=>p.reduce((x,s)=>x+(s[0]==='arc'?s[2]:0),0);
      if(ps.some(p=>!p.length)){skip(t,'no length');continue}
      if(rs.length===1&&n===2){
        if(flat(ps[0]))row={kind:'straight',length:ps[0][0][1]};
        else if(ps[0].length===1)row={kind:'curve',radius:ps[0][0][1],angle:r3(Math.abs(ps[0][0][2]))};
        else row={kind:'curve',angle:r3(Math.abs(turn(ps[0])))||undefined,tracks:true};
      }else{
        const hub=rs.every(r=>r.a===0),disjoint=n===2*rs.length,ends0=rs.map(r=>r.b);
        if(hub&&n===3){const i=ps.findIndex(flat),y=j=>E[j][1];
          if(i>=0){const o=rs[1-i];row={kind:'turnout',side:y(o.b)>y(rs[i].b)?'left':'right'}}
          else{const k=ps.map(turn);row={kind:k[0]*k[1]<0||Math.min(...k.map(Math.abs))<0.01?'wye':'curvedTurnout'};if(row.kind==='curvedTurnout')row.side=k[0]>0?'left':'right'}}
        else if(hub&&n===4)row={kind:'threeway'};
        else if(disjoint&&rs.length===2){const d=Math.abs(wrap(E[rs[0].a][2]-E[rs[1].a][2])),par=d<1||d>179;row=par?{kind:ps.every(flat)?'doubleStraight':'doubleCurve',separate:true}:{kind:'crossing',crossings:[[0,1]]};if(!par)row.angle=r3(Math.min(d,180-d))}
        else if(n===4&&(rs.length===3||rs.length===4)){const m=rs.filter((_,i)=>flat(ps[i])),d=m.length===2?Math.abs(wrap(E[m[0].a][2]-E[m[1].a][2])):90,par=d<1||d>179;row={kind:par?(rs.length===3?'singleCrossover':'doubleCrossover'):(rs.length===3?'singleSlip':'doubleSlip')};const ix=rs.map((r,i)=>i);if(!par&&m.length===2)row.crossings=[ix.filter(i=>flat(ps[i]))];if(par&&rs.length===4)row.crossings=[ix.filter(i=>!flat(ps[i]))]}
        else if(disjoint)row={kind:'doubleCrossing'};
        else row={kind:'turnout',side:/right|\brh?\b/i.test(t.name)?'right':'left'};
        if(row.crossings?.[0].length!==2)delete row.crossings; row.tracks=true;
      }
      if(row.tracks){ // spell the tracks out
        const order=rs.map((_,i)=>i).sort((i,j)=>(rs[i].a-rs[j].a)*(row.kind==='turnout'||row.kind==='threeway'?1:0)||(flat(ps[j])-flat(ps[i]))||i-j);
        let misfit=false;const at={};const ids=order.map((_,k)=>k?`t${k+1}`:'main'),started=new Set();
        const main0=rs[order[0]];
        row.tracks=order.map((i,k)=>{const r=rs[i],o={id:ids[k],from:L[r.a],to:L[r.b]};
          if(!started.has(r.a)){o.start=[r3(E[r.a][0]),r3(E[r.a][1]),r3(wrap(E[r.a][2]+180))];}
          started.add(r.a);started.add(r.b);const tn=turn(ps[i]),dy=ps[i].some(s=>s[0]==='arc')?(ps[i].find(s=>s[0]==='arc')[2]):0;
          if(k&&rs.length>1&&['turnout','wye','threeway','curvedTurnout','singleSlip','doubleSlip','singleCrossover','doubleCrossover'].includes(row.kind)&&dy)o.leg=dy>0?'left':'right';o.path=ps[i];
          if(o.start)at[o.from]=[o.start[0],o.start[1],o.start[2]+180];const from=[at[o.from][0],at[o.from][1],at[o.from][2]+180];
          if(at[o.to]){const w=walk(from,o.path),g=at[o.to];if(Math.hypot(w[0]-g[0],w[1]-g[1],wrap(w[2]-g[2]))>1e-10){const q=fit(from,o.path,g);if(q)o.path=q;else misfit=true}}else at[o.to]=walk(from,o.path);return o});
        if(misfit){skip(t,'its ends and its track do not match');continue}
        if(row.kind==='wye'){row.tracks[0].leg=turn(row.tracks[0].path)>=0?'left':'right';row.tracks[1].leg=row.tracks[0].leg==='left'?'right':'left'}
        if(row.crossings)row.crossings=row.crossings.map(p=>p.map(i=>ids[order.indexOf(i)]));
      }
    }
    if(T.native&&T.native.some(n=>nat.get(n).parts.some(p=>p.kind===row.kind&&!row.tracks&&(row.kind==='curve'?Math.abs(p.radius-row.radius)<1&&Math.abs(p.angle-row.angle)<0.1:Math.abs(p.length-row.length)<1))))continue;
    row={...base,...row};row.name=title(row,c,inches);if(!no)row.number=row.name;let key=row.number;const geo=JSON.stringify({...row,number:0,name:0});
    if(used.has(key)){if(used.get(key).some(g=>g===geo))continue;used.get(key).push(geo);let k=2;while(used.has(`${key}/${k}`))k++;row.number=`${key}/${k}`;used.set(row.number,[geo])}else used.set(key,[geo]);
    parts.push(row);
  }
  if(!parts.length){left.push([T.id,'*','nothing usable']);continue}
  const fam=T.native?nat.get(T.native[0]).parts[0]:null;
  const nm=T.scale==='00'?'OO':T.scale.replace(/^H0/,'HO').replace('G2','G');
  const name=`${T.maker} ${T.line}`+(new RegExp(`(^|\\W)${nm.replace(/[^\w ]/g,'.')}($|\\W)`).test(T.line)||T.line.includes(nm)&&nm.length>1?'':` ${nm}`);
  const lib={id:`x-${T.id}`,name,manufacturer:T.maker,scale:T.scale,gauge:GAUGE[T.scale],...(T.rails||fam?.rails===3?{rails:3}:{}),...(fam?{family:fam.family}:{}),status:'derived',sure:'Size from XTrackCAD',source:'XTrackCAD 5.3.1',license:'GPL-2.0-or-later',parts};
  const X=expandLibrary(lib).parts;X.forEach((p,i)=>{if(Object.keys(p.ends).length<3||mirrorFit(p,p))return;const q=X.find(q=>q!==p&&q.kind===p.kind&&mirrorFit(p,q));if(q)parts[i].mirror=q.number});
  const {parts:_,...head}=lib;writeFileSync(`${OUT}/${lib.id}.json`,JSON.stringify(head,null,2).replace(/\n}$/,',\n  "parts": [\n')+parts.map(p=>'    '+JSON.stringify(p)).join(',\n')+'\n  ]\n}\n');
  // The picker already says the scale.
  const line=/^(Super O|Pro Z|LEGO compatible)$/.test(T.line)?T.line:T.line.replace(new RegExp(`(^| )(${nm.replace(/[^\w ]/g,'.')}|TT:120|OO-9)(?=$|,| )`),'').replace(/^[, ]+/,'').trim(),shown=!line||/^\(/.test(line)?`Track ${line}`.trim():line[0].toUpperCase()===line[0]||/^fi/.test(line)?line:line[0].toUpperCase()+line.slice(1);
  index.push({id:lib.id,file:`xtrackcad/${lib.id}.json`,name,line:shown,manufacturer:T.maker,scale:T.scale,parts:parts.length,look:T.rails?'three':'plain'});total+=parts.length;
}
writeFileSync(`${OUT}/index.json`,'[\n'+index.map(i=>'  '+JSON.stringify(i)).join(',\n')+'\n]\n');writeFileSync(`${OUT}/left-out.json`,JSON.stringify(left));
const w={};left.forEach(l=>w[l[2]]=(w[l[2]]||0)+1);console.log(index.length,'libraries',total,'pieces; left out',left.length,w);
const seen=new Set(TABLE.map(t=>t.file));console.log('FILES NOT USED:',readdirSync(P).filter(f=>f.endsWith('.xtp')&&!seen.has(f)&&parse(P+'/'+f).parts.length).join(' | '));
console.log('unusable:',left.filter(l=>l[1]==='*').map(l=>l[0]).join(' '));
