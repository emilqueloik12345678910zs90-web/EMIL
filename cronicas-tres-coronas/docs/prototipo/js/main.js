import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import * as D from './data.js';
const $=id=>document.getElementById(id),R=n=>1+Math.floor(Math.random()*n),pick=a=>a[Math.floor(Math.random()*a.length)],cl=(v,a,b)=>Math.max(a,Math.min(b,v)),rnd=(a,b)=>a+Math.random()*(b-a),sm=t=>t*t*(3-2*t),dist=(a,b,c,d)=>Math.hypot(a-c,b-d);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function mul(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const rng=mul(20261205),sr=(a,b)=>a+rng()*(b-a),spick=a=>a[Math.floor(rng()*a.length)];
const {ST,SN}=D,SETS=D.SETTLEMENTS,SBY=Object.fromEntries(SETS.map(s=>[s.id,s]));
/* ================= ESTADO ================= */
let G=null;const V={log:[],sel:{r:'humano',c:'guerrero',o:'soldado',name:''},panel:null,conf:0,zone:'',dlg:null};const KEY='cronicas-tres-coronas-v1';
try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s&&s.G&&s.G.v===1)G=s.G}catch(e){}
function save(){if(!G)return;if(!inDg){G.x=P.x;G.z=P.z}try{localStorage.setItem(KEY,JSON.stringify({G}))}catch(e){}}
const CL=()=>D.CLASSES[G.c],main=()=>G.s[CL().m],mem=f=>!!G.mem[f];
const mxHp=()=>20+G.s.vit*5+G.lv*7,mxMp=()=>6+G.s.int*2+G.lv*2+(mem('colegio')?8:0),mxSt=()=>60+G.s.vit*4+G.lv*2,defP=()=>10+Math.floor(G.s.agi/2)+G.a.v;
const hour=()=>G?Math.floor(G.time/60)%24:8,clock=()=>`${String(hour()).padStart(2,'0')}:${String(Math.floor(G.time%60)).padStart(2,'0')}`;
function L(t,c=''){V.log.unshift({t,c});V.log.length=Math.min(V.log.length,50);const p=document.createElement('p');p.className=c;p.textContent=t;const tb=$('toasts');tb.prepend(p);while(tb.children.length>4)tb.lastChild.remove();setTimeout(()=>p.style.opacity=0,5500);setTimeout(()=>p.remove(),6600)}
function chk(s,dc){const r=R(20),t=r+G.s[s];L(`Tirada de ${SN[s]}: d20 ${r} + ${G.s[s]} = ${t} contra CD ${dc}`,'roll');return t>=dc}
const hasItem=id=>G.inv.some(i=>i.id===id),takeItem=id=>{const i=G.inv.findIndex(x=>x.id===id);if(i>=0)G.inv.splice(i,1)};
function giveItem(id,n){if(hasItem(id))return;G.inv.push({id,n:n||D.ITEMN[id]||id,k:'quest'});L('Obtienes: '+(n||D.ITEMN[id]),'gold');qItemCheck()}
function heal(n){const h=Math.round(Math.min(n,mxHp()-G.hp));G.hp+=h;if(h>0)floatT('+'+h,P.x,P.y+2.4,P.z,'#7fd09c')}
function gainXp(n){G.xp+=n;while(G.xp>=G.lv*30){G.xp-=G.lv*30;G.lv++;G.pts++;G.hp=mxHp();G.mp=mxMp();L(`¡Subes a nivel ${G.lv}!`,'gold');ring(P.x,P.z,0xffd56a,4)}}
function fx(e){if(!e)return'';const o=[],sg=n=>(n>0?'+':'')+n;
 if(e.oro){const g=e.oro>0&&mem('sombra')?Math.round(e.oro*1.2):e.oro;G.oro=Math.max(0,G.oro+g);o.push(sg(g)+' oro')}
 if(e.pot){G.pot+=e.pot;o.push('+'+e.pot+' poción')}
 if(e.rep)for(const k in e.rep){G.rep[k]=cl((G.rep[k]||0)+e.rep[k],-100,100);o.push(D.FACTIONS[k].n+' '+sg(e.rep[k]))}
 if(e.al){G.al+=e.al;o.push(e.al>0?'tu honor crece':'tu honor se mancha')}
 if(e.flag)G.f[e.flag]=1;if(e.flag2)G.f[e.flag2]=1;
 if(e.del)takeItem(e.del);if(e.give)giveItem(e.give);
 if(e.join){G.mem[e.join]=1;o.push('te unes a '+D.FACTIONS[e.join].n)}
 if(e.gear){const it=mkGear(e.gear,'arma',1);G.inv.push(it);o.push(it.n)}
 if(e.xp){gainXp(e.xp);o.push('+'+e.xp+' XP')}
 return o.join(' · ')}
/* ================= EQUIPO ================= */
function mkGear(tier,k,rar=0){tier=cl(tier,0,5);if(k==='arma'){const v=D.WV[tier]+rar;return{id:'g'+Math.random().toString(36).slice(2,8),k,tier,v,n:D.WEAP[CL().wp][tier]+(rar?' +'+rar:''),val:(tier+1)**2*14+rar*25,rar}}
 const a=D.ARM[tier],v=a[1]+rar;return{id:'g'+Math.random().toString(36).slice(2,8),k:'armadura',tier,v,col:a[2],n:a[0]+(rar?' +'+rar:''),val:(tier+1)**2*15+rar*25,rar}}
function lootGear(t){const r=Math.random();return mkGear(Math.floor(t*.8+rnd(-.5,1)),Math.random()<.5?'arma':'armadura',r<.12?2:r<.35?1:0)}
/* ================= TERRENO ================= */
const SIZE=800,SEG=200,S1=SEG+1,CELL=SIZE/SEG,WL=-1.5,DGX=2000;
const LAKES=[[-165,128,52],[-320,-140,44],[70,-130,28]];
function raw(x,z){let h=3.4+5*Math.sin(x*.017)*Math.cos(z*.015)+3*Math.sin(x*.041+z*.029)+1.8*Math.sin(z*.08+1)*Math.cos(x*.066)+.9*Math.sin(x*.17)*Math.sin(z*.15);
 const n=Math.max(0,-z-150);h+=n*n*.0024*(.8+.2*Math.sin(x*.03));const e=Math.max(0,x-305);h+=e*e*.012;const v=Math.max(0,85-Math.hypot(x-345,z+250));h+=v*v*.008;
 const d=Math.max(Math.abs(x),Math.abs(z));if(d>360)h+=(d-360)**2*.05;for(const[lx,lz,lr]of LAKES){const q=Math.hypot(x-lx,z-lz);if(q<lr)h-=(lr-q)*.26}return h}
const FL=[...SETS.map(s=>({x:s.x,z:s.z,r:s.r+8,h:Math.max(raw(s.x,s.z),.8)})),...D.DUNGEONS.map(d=>({x:d.x,z:d.z,r:14,h:Math.max(raw(d.x,d.z),.6)})),...D.CAMPS.map(c=>({x:c.x,z:c.z,r:18,h:Math.max(raw(c.x,c.z),.6)}))];
function Hf(x,z){let h=raw(x,z);for(const f of FL){const d=Math.hypot(x-f.x,z-f.z);if(d<f.r){const k=sm(cl((f.r-d)/(f.r*.4),0,1));h+=(f.h-h)*k}}return h}
const hg=new Float32Array(S1*S1);for(let iz=0;iz<S1;iz++)for(let ix=0;ix<S1;ix++)hg[ix+S1*iz]=Hf(ix*CELL-SIZE/2,iz*CELL-SIZE/2);
function gH(x,z){if(x>1500)return 0;const fx=(x+SIZE/2)/CELL,fz=(z+SIZE/2)/CELL,ix=cl(Math.floor(fx),0,SEG-1),iz=cl(Math.floor(fz),0,SEG-1),u=cl(fx-ix,0,1),v=cl(fz-iz,0,1);
 const a=hg[ix+S1*iz],b=hg[ix+S1*(iz+1)],c=hg[ix+1+S1*(iz+1)],d=hg[ix+1+S1*iz];return u+v<=1?a+(d-a)*u+(b-a)*v:c+(b-c)*(1-u)+(d-c)*(1-v)}
const biome=(x,z)=>z<-150+15*Math.sin(x*.02)?'nieve':x<-170+15*Math.sin(z*.03)?'bosque':x>195+15*Math.sin(z*.025)?'ceniza':'pradera';
const BT={pradera:1,bosque:2,nieve:3,ceniza:4};const tierAt=(x,z)=>BT[biome(x,z)]+(Math.hypot(x,z+20)>260?1:0);
const RSEG=D.ROADS.map(([a,b])=>[SBY[a],SBY[b]]);
function roadD(x,z){let m=1e9;for(const[a,b]of RSEG){const dx=b.x-a.x,dz=b.z-a.z,t=cl(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1);m=Math.min(m,Math.hypot(x-a.x-dx*t,z-a.z-dz*t))}return m}
const setAt=(x,z,pad=0)=>SETS.find(s=>Math.hypot(x-s.x,z-s.z)<s.r+pad);
function gcol(x,z,h,jit=1){const c=new THREE.Color(),b=biome(x,z),s=setAt(x,z),j=(Math.sin(x*.7)*Math.cos(z*.9)*.03+(jit?rnd(-.025,.025):0));
 if(h<WL+.7)c.setHex(b==='nieve'?0xbfc8d0:0xcdb98a);else if(s&&Math.hypot(x-s.x,z-s.z)<12)c.setHex(0x8e8894);else if(s)c.setHex(s.st==='nor'?0xc9ccd2:s.st==='orc'?0x5a4436:0x8f7a55);
 else if(roadD(x,z)<3.2)c.setHex(b==='nieve'?0xa89a88:0x9a8360);else if(h>48)c.setHex(0xeef1f5);else if(h>30)c.setHex(0x7a7068);
 else c.setHex({pradera:0x5c8f3e,bosque:0x3a6e34,nieve:0xdfe6ee,ceniza:0x4a3a34}[b]);c.offsetHSL(0,0,j);return c}
/* ================= RENDER ================= */
const cv=$('c'),ren=new THREE.WebGLRenderer({canvas:cv,antialias:true});ren.setPixelRatio(Math.min(devicePixelRatio,1.6));ren.shadowMap.enabled=true;ren.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(60,1,.1,800);scene.fog=new THREE.Fog(0x8ec5ff,80,330);
const hemi=new THREE.HemisphereLight(0xcfe0ff,0x4a3a2a,1.2);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff1d6,2.3);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-45,right:45,top:45,bottom:-45,near:1,far:260});sun.shadow.bias=-.0008;scene.add(sun,sun.target);
const torch=new THREE.PointLight(0xffa64a,0,26,1.2);scene.add(torch);
const MC={};const M=(c,o={})=>{const k=c+JSON.stringify(o);return MC[k]||(MC[k]=new THREE.MeshStandardMaterial({color:c,roughness:.85,flatShading:true,...o}))};
const EM=c=>M(c,{emissive:c,emissiveIntensity:1.2});
const WIN=new THREE.MeshStandardMaterial({color:0x2a2018,emissive:0xffb35c,emissiveIntensity:.1,flatShading:true}),LAMP=new THREE.MeshStandardMaterial({color:0x5a4a2a,emissive:0xffb35c,emissiveIntensity:.3});
{const g=new THREE.PlaneGeometry(SIZE,SIZE,SEG,SEG);g.rotateX(-Math.PI/2);const p=g.attributes.position,col=[];
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),h=Hf(x,z);p.setY(i,h);const c=gcol(x,z,h);col.push(c.r,c.g,c.b)}
 g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();const t=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,flatShading:true}));t.receiveShadow=true;scene.add(t);
 const w=new THREE.Mesh(new THREE.PlaneGeometry(SIZE,SIZE),new THREE.MeshStandardMaterial({color:0x2f6fa8,transparent:true,opacity:.8,roughness:.2,metalness:.1}));w.rotation.x=-Math.PI/2;w.position.y=WL;scene.add(w)}
/* colisiones en rejilla */
const CG=new Map(),CGS=20,ck=(x,z)=>Math.floor(x/CGS)+','+Math.floor(z/CGS);
function addCol(x,z,r){const c={x,z,r};for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const k=ck(x+i*r,z+j*r);if(!CG.has(k))CG.set(k,new Set());CG.get(k).add(c)}}
let BOX=[];// cajas de mazmorra
function collide(x,z,r){const s=CG.get(ck(x,z));if(s)for(const c of s){const dx=x-c.x,dz=z-c.z,d=Math.hypot(dx,dz),m=c.r+r;if(d<m&&d>0){x=c.x+dx/d*m;z=c.z+dz/d*m}}
 for(const b of BOX){const nx=cl(x,b[0],b[1]),nz=cl(z,b[2],b[3]),dx=x-nx,dz=z-nz,d=Math.hypot(dx,dz);if(d<r){if(d>0){x=nx+dx/d*r;z=nz+dz/d*r}else{const o=[x-b[0],b[1]-x,z-b[2],b[3]-z],m=Math.min(...o);if(m===o[0])x=b[0]-r;else if(m===o[1])x=b[1]+r;else if(m===o[2])z=b[2]-r;else z=b[3]+r}}}return[x,z]}
const box=(w,h,d,m,x,y,z,p)=>{const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);b.position.set(x,y,z);b.castShadow=true;b.receiveShadow=true;p.add(b);return b};
function label(t,x,y,z,col='#ffe9c4',sc=9){const c=document.createElement('canvas');c.width=512;c.height=112;const g=c.getContext('2d');g.font='800 48px Cinzel, Georgia, serif';g.textAlign='center';g.textBaseline='middle';g.lineWidth=10;g.strokeStyle='rgba(12,6,20,.85)';g.strokeText(t,256,58);g.fillStyle=col;g.fillText(t,256,58);
 const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tx,depthWrite:false}));s.scale.set(sc,sc*.22,1);s.position.set(x,y,z);scene.add(s);return s}
/* ================= ASENTAMIENTOS ================= */
const STY={val:{w:0xe8dcc4,r:[0xa0392b,0x3b5b8a,0x8a4a2a],t:0x4a3020},nor:{w:0x5a4030,r:[0xdfe6ee,0x6e7a85],t:0x2a1a10},elf:{w:0xd8d4c8,r:[0x2f8a7a,0x3a6a9a],t:0xa0a8a0},orc:{w:0x8a6a4a,r:[0x6a4a2a,0x7a5a3a],t:0x3a2a1a}};
const BSZ={palacio:[17,9],templo:[11,7],colegio:[12,8],taberna:[11,6],cuartel:[12,6],herreria:[9,5],tienda:[8,5],gremio:[11,6],salon:[10,6],molino:[8,6],casa:[7,4.5]};
const BLD=[],INT=[],SPIN=[];
function building(s,kind,lab,x,z){const st=STY[s.st],[w,h]=BSZ[kind]||BSZ.casa,y=gH(x,z),rot=Math.atan2(s.x-x,s.z-z),g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=rot;scene.add(g);
 const roofC=kind==='casa'?st.r[(rng()*st.r.length)|0]:st.r[0];
 if(s.st==='orc'&&kind!=='palacio'){const t=new THREE.Mesh(new THREE.ConeGeometry(w*.62,h*1.5,8),M(st.w));t.position.y=h*.75;t.castShadow=true;g.add(t);box(1.2,1.8,.1,M(0x2a1a10),0,.9,w*.42,g)}
 else{box(w,h,w,M(st.w),0,h/2,0,g);if(s.st==='val'){[-1,1].forEach(i=>{box(.3,h,.3,M(st.t),i*w/2,h/2,w/2+.05,g);box(.3,h,.3,M(st.t),i*w/2,h/2,-w/2-.05,g)});box(w,.3,.1,M(st.t),0,h*.55,w/2+.06,g)}
  const steep=s.st==='nor'?1.1:.75,r=new THREE.Mesh(new THREE.ConeGeometry(w*.78,h*steep+1,4),M(roofC));r.position.y=h+(h*steep+1)/2;r.rotation.y=Math.PI/4;r.castShadow=true;g.add(r);
  box(1.4,2.3,.12,M(0x3a2516),0,1.15,w/2+.06,g);for(const sx of[-1,1])box(.9,.9,.1,WIN,sx*w*.28,h*.62,w/2+.06,g);for(const sx of[-1,1])box(.1,.9,.9,WIN,sx*(w/2+.06),h*.62,0,g)}
 if(kind==='palacio'){for(const[a,b]of[[-1,-1],[1,-1],[-1,1],[1,1]]){const t=new THREE.Mesh(new THREE.CylinderGeometry(1.8,2,h+6,8),M(st.w));t.position.set(a*w/2,(h+6)/2,b*w/2);t.castShadow=true;g.add(t);const c=new THREE.Mesh(new THREE.ConeGeometry(2.3,4,8),M(roofC));c.position.set(a*w/2,h+8,b*w/2);g.add(c)}box(1,3,.1,M(s.st==='nor'?0x3a5a8a:0xc04a2a),2.2,h*.6,w/2+.08,g);box(1,3,.1,M(s.st==='nor'?0x3a5a8a:0xc04a2a),-2.2,h*.6,w/2+.08,g)}
 if(kind==='templo'){const t=new THREE.Mesh(new THREE.CylinderGeometry(1.4,1.6,h+8,6),M(st.w));t.position.set(0,(h+8)/2,-w/2+1.5);g.add(t);box(1,1,1,EM(0xffd56a),0,h+8.6,-w/2+1.5,g)}
 if(kind==='colegio'){const t=new THREE.Mesh(new THREE.CylinderGeometry(2.4,2.8,h+14,8),M(st.w));t.position.set(w/2-1,(h+14)/2,-w/2+1);t.castShadow=true;g.add(t);const o=new THREE.Mesh(new THREE.IcosahedronGeometry(1.2),EM(0x8c9cff));o.position.set(w/2-1,h+16,-w/2+1);g.add(o);SPIN.push(o)}
 if(kind==='herreria'){box(1.4,.9,.7,M(0x333038),2.6,.45,w/2+2.2,g);box(1.6,.5,1.6,EM(0xff5a1a),-2.6,.25,w/2+2.2,g);box(1,h+3,1,M(0x5a5a5a),-w/2+1,(h+3)/2,-w/2+1,g)}
 if(kind==='molino'){const bl=new THREE.Group();bl.position.set(0,h+1,w/2+.6);g.add(bl);for(let i=0;i<4;i++){const b=box(.5,7,.1,M(0xe8dcc4),0,3.5,0,new THREE.Group());const a=new THREE.Group();a.rotation.z=i*Math.PI/2;a.add(b);bl.add(a)}SPIN.push(bl)}
 if(kind==='cuartel')box(1,3.4,.1,M(0xc04a2a),0,h*.65,w/2+.08,g);
 if(kind==='gremio'){box(1.6,1.2,.2,M(0xd8dee6),0,h+.4,w/2+.1,g)}
 const fx=Math.sin(rot),fz=Math.cos(rot),dd=s.st==='orc'&&kind!=='palacio'?w*.42+1.2:w/2+1.3;
 const B={uid:s.id+'_'+kind+(kind==='casa'?BLD.filter(b=>b.s===s.id&&b.kind==='casa').length:''),kind,label:lab,s:s.id,x,z,door:[x+fx*dd,z+fz*dd],out:[x+fx*(dd+3),z+fz*(dd+3)],owners:[]};
 BLD.push(B);addCol(x,z,s.st==='orc'&&kind!=='palacio'?w*.55:w*.6);if(lab)label(lab,x,y+h*2+2.5,z);return B}
const SP={};// puntos por asentamiento
for(const s of SETS){const gates=D.ROADS.filter(r=>r.includes(s.id)).map(r=>{const o=SBY[r[0]===s.id?r[1]:r[0]];return Math.atan2(o.x-s.x,o.z-s.z)});
 const nearGate=a=>gates.some(g=>Math.abs(((a-g+Math.PI*3)%(Math.PI*2))-Math.PI)<.32);const slot=(r,n,off)=>{const out=[];let a=off;for(let i=0;i<n;i++){let t=0;while(nearGate(a)&&t<8){a+=.18;t++}out.push([s.x+Math.sin(a)*r,s.z+Math.cos(a)*r]);a+=Math.PI*2/n}return out};
 s.B={};const ks=slot(s.r*.43,s.b.length,.3);s.b.forEach(([k,l],i)=>{s.B[k]=building(s,k,l,...ks[i])});
 s.casas=slot(s.r*.76,s.casas,.9).map(p=>building(s,'casa',null,...p));
 const y=gH(s.x,s.z),g=new THREE.Group();g.position.set(s.x,y,s.z);scene.add(g);
 if(s.ty==='ciudad'){const f=new THREE.Mesh(new THREE.CylinderGeometry(3.2,3.5,.9,10),M(0x8e8894));f.position.y=.45;f.receiveShadow=true;g.add(f);box(.6,2.4,.6,M(0x8e8894),0,1.6,0,g);const wa=new THREE.Mesh(new THREE.CylinderGeometry(2.8,2.8,.1,10),M(0x4aa3e0,{emissive:0x1f5f9a,emissiveIntensity:.5}));wa.position.y=.85;g.add(wa);addCol(s.x,s.z,3.6)}
 else if(s.ty==='aldea'){const w=new THREE.Mesh(new THREE.CylinderGeometry(1.2,1.3,1,8),M(0x77737f));w.position.y=.5;g.add(w);box(.2,2.4,.2,M(0x5a3a22),-1,1.2,0,g);box(.2,2.4,.2,M(0x5a3a22),1,1.2,0,g);box(2.4,.2,.2,M(0x5a3a22),0,2.4,0,g);addCol(s.x,s.z,1.6)}
 else{box(2.4,.6,2.4,EM(0xff7a2a),0,.3,0,g);addCol(s.x,s.z,1.8)}
 SP[s.id]={plaza:[s.x,s.z],puesto:[],campo:[],patrol:[],board:[s.x+6,s.z+5]};
 if(s.ty==='ciudad')for(let i=0;i<3;i++){const a=i*2.1+1,px=s.x+Math.sin(a)*10,pz=s.z+Math.cos(a)*10,st=new THREE.Group();st.position.set(px,gH(px,pz),pz);st.rotation.y=a;scene.add(st);box(2.4,1,1.2,M(0x6b4423),0,.5,0,st);box(2.8,.1,1.8,M(spick([0xc04a2a,0x3a6a9a,0xd9a520])),0,2.2,0,st);box(.12,2.2,.12,M(0x5a3a22),-1.3,1.1,.8,st);box(.12,2.2,.12,M(0x5a3a22),1.3,1.1,.8,st);addCol(px,pz,1.3);SP[s.id].puesto.push([px+Math.sin(a)*1.6,pz+Math.cos(a)*1.6])}
 for(let i=0;i<6;i++){const a=i*Math.PI/3+.5;SP[s.id].patrol.push([s.x+Math.sin(a)*s.r*.62,s.z+Math.cos(a)*s.r*.62])}
 for(let i=0;i<4;i++){const a=i*Math.PI/2+.8+sr(-.2,.2),r=s.r+14,px=s.x+Math.sin(a)*r,pz=s.z+Math.cos(a)*r;if(gH(px,pz)<WL+.5)continue;SP[s.id].campo.push([px,pz]);
  if(s.campo||s.ty==='aldea'){const f=new THREE.Mesh(new THREE.BoxGeometry(14,.15,10),M(spick([0x8a7a2a,0x6a8a3a,0x9a8a3a])));f.position.set(px,gH(px,pz)+.1,pz);f.rotation.y=a;f.receiveShadow=true;scene.add(f)}}
 if(s.id==='vadoclaro')SP[s.id].muelle=[s.x-40,s.z-12];if(s.id==='escarcha')SP[s.id].mina=[s.x-28,s.z-30];
 for(let i=0;i<6;i++){const a=i*Math.PI/3,px=s.x+Math.sin(a)*15,pz=s.z+Math.cos(a)*15,l=new THREE.Group();l.position.set(px,gH(px,pz),pz);box(.2,3,.2,M(0x333038),0,1.5,0,l);box(.45,.45,.45,LAMP,0,3.1,0,l);scene.add(l)}
 {const bd=new THREE.Group(),[bx,bz]=SP[s.id].board;bd.position.set(bx,gH(bx,bz),bz);bd.rotation.y=Math.atan2(s.x-bx,s.z-bz)+Math.PI;scene.add(bd);box(2.6,1.7,.15,M(0x7a5233),0,1.9,0,bd);box(.15,2.8,.15,M(0x5a3a22),-1.1,1.4,-.1,bd);box(.15,2.8,.15,M(0x5a3a22),1.1,1.4,-.1,bd);for(let i=0;i<4;i++)box(.5,.6,.02,M(0xefe2c4),-.75+i*.5,1.9+(i%2)*.2,.09,bd);
  INT.push({x:bx,z:bz,r:3,lab:'Tablón de recompensas',fn:()=>openP('tablon',s.id)})}
 if(s.wall){const segs=[],n=Math.round(s.r*2*Math.PI/5);for(let i=0;i<n;i++){const a=i/n*Math.PI*2;if(nearGate(a))continue;segs.push(a)}
  const im=new THREE.InstancedMesh(new THREE.BoxGeometry(5.3,s.st==='elf'?5:4.2,1.2),M(s.st==='nor'?0x6e665e:s.st==='elf'?0xcfcbc0:0xd8ccb4),segs.length),o=new THREE.Object3D();
  segs.forEach((a,i)=>{const px=s.x+Math.sin(a)*(s.r+4),pz=s.z+Math.cos(a)*(s.r+4);o.position.set(px,gH(px,pz)+1.6,pz);o.rotation.y=a;o.updateMatrix();im.setMatrixAt(i,o.matrix);addCol(px,pz,2.4)});im.castShadow=im.receiveShadow=true;scene.add(im);
  gates.forEach(g=>{for(const sd of[-.11,.11]){const px=s.x+Math.sin(g+sd)*(s.r+4),pz=s.z+Math.cos(g+sd)*(s.r+4),t=new THREE.Mesh(new THREE.CylinderGeometry(2,2.2,9,8),M(0x8e8894));t.position.set(px,gH(px,pz)+4.5,pz);t.castShadow=true;scene.add(t);addCol(px,pz,2.2)}})}
 if(s.ty==='campamento'){const im=new THREE.InstancedMesh(new THREE.ConeGeometry(.35,3,5),M(0x5a3a22),60),o=new THREE.Object3D();let k=0;for(let i=0;i<70&&k<60;i++){const a=i/70*Math.PI*2;if(nearGate(a))continue;const px=s.x+Math.sin(a)*(s.r+3),pz=s.z+Math.cos(a)*(s.r+3);o.position.set(px,gH(px,pz)+1.2,pz);o.updateMatrix();im.setMatrixAt(k++,o.matrix);addCol(px,pz,.6)}im.count=k;scene.add(im)}
 label(s.n,s.x,y+26,s.z,'#ffe2a8',16)}
for(const b of BLD)if(b.kind!=='casa')INT.push({x:b.door[0],z:b.door[1],r:3.2,lab:'Entrar: '+b.label,fn:()=>openP('edif',b.uid),b});
const BBY=Object.fromEntries(BLD.map(b=>[b.uid,b]));
/* ================= MAZMORRAS (entradas) Y CAMPAMENTOS ================= */
const THC={cueva:[0x4a3e34,0x3a3028,0xffa64a],cripta:[0x5a5862,0x3e3c44,0x9fd0ff],mina:[0x4e4036,0x3a3028,0xffa64a],hielo:[0x9fb6c8,0x6a7a8a,0x7ad0ff],culto:[0x3a2222,0x2a1a1a,0xff3a2a]};
for(const d of D.DUNGEONS){const g=new THREE.Group(),y=gH(d.x,d.z);g.position.set(d.x,y,d.z);scene.add(g);const c=THC[d.th];
 if(d.th==='cueva'||d.th==='mina'){for(let i=0;i<7;i++){const r=new THREE.Mesh(new THREE.DodecahedronGeometry(sr(2,3.5)),M(0x6e665e));r.position.set(Math.sin(i*.5-1.5)*5,i===3?5:sr(1,3),-3+Math.cos(i*.5-1.5)*2);r.castShadow=true;g.add(r)}box(4,4.6,.5,M(0x08060a),0,2.3,-2,g);if(d.th==='mina'){box(.5,5,.5,M(0x5a3a22),-2.3,2.5,-1.6,g);box(.5,5,.5,M(0x5a3a22),2.3,2.5,-1.6,g);box(5.2,.5,.6,M(0x5a3a22),0,5,-1.6,g)}}
 else{box(9,5,7,M(c[0]),0,2.5,-4,g);box(3.4,3.6,.2,M(0x08060a),0,1.8,-.45,g);const r=new THREE.Mesh(new THREE.ConeGeometry(6.6,3,4),M(c[1]));r.rotation.y=Math.PI/4;r.position.set(0,6.5,-4);g.add(r);box(.5,.5,.5,EM(c[2]),-2.2,3.2,-.3,g);box(.5,.5,.5,EM(c[2]),2.2,3.2,-.3,g)}
 addCol(d.x,d.z-4,4);label(d.n,d.x,y+10,d.z,'#ffc9a0',10);INT.push({x:d.x,z:d.z+1.5,r:3.5,lab:'Entrar: '+d.n,fn:()=>enterDg(d)})}
for(const c of D.CAMPS){const y=gH(c.x,c.z);if(c.tents)for(let i=0;i<3;i++){const a=i*2.1,t=new THREE.Mesh(new THREE.ConeGeometry(2.2,3,6),M(c.id==='torre'?0x6a1a1a:0x6a5a3a));t.position.set(c.x+Math.sin(a)*7,y+1.5,c.z+Math.cos(a)*7);t.castShadow=true;scene.add(t);addCol(t.position.x,t.position.z,2)}
 if(c.id==='torre'){const t=new THREE.Mesh(new THREE.CylinderGeometry(3,3.6,16,8),M(0x3a2a2a));t.position.set(c.x,y+8,c.z-10);t.castShadow=true;scene.add(t);addCol(c.x,c.z-10,3.8)}
 if(c.id==='guarida'){for(let i=0;i<9;i++){const r=new THREE.Mesh(new THREE.DodecahedronGeometry(sr(2,4)),M(0x3a2a24));const a=i/9*6.28;r.position.set(c.x+Math.sin(a)*16,y+1,c.z+Math.cos(a)*16);scene.add(r);addCol(r.position.x,r.position.z,2.5)}for(let i=0;i<8;i++)box(.8,.2,.8,EM(0xff4a1a),c.x+sr(-10,10),y+.1,c.z+sr(-10,10),scene)}
 else box(1.6,.5,1.6,EM(0xff7a2a),c.x,y+.25,c.z,scene)}
/* árboles y rocas */
{const T=[],B2=[];for(let i=0;i<5200&&T.length+B2.length<2600;i++){const x=sr(-370,370),z=sr(-370,370),h=gH(x,z),b=biome(x,z);if(h<WL+.6||h>44||setAt(x,z,10)||roadD(x,z)<5||D.DUNGEONS.some(d=>dist(x,z,d.x,d.z)<16)||D.CAMPS.some(c=>dist(x,z,c.x,c.z)<20))continue;
  if(b==='pradera'&&rng()<.55)continue;if(b==='ceniza'&&rng()<.7)continue;const s=sr(.8,1.6);(b==='nieve'||(b==='bosque'&&rng()<.4)?T:B2).push([x,h,z,s,b])}
 const o=new THREE.Object3D(),mk=(arr,geo,yo,colf)=>{const tk=new THREE.InstancedMesh(new THREE.CylinderGeometry(.18,.3,2,5),M(0x5a3a22),arr.length),cr=new THREE.InstancedMesh(geo,new THREE.MeshStandardMaterial({roughness:.9,flatShading:true}),arr.length);
  arr.forEach(([x,h,z,s,b],i)=>{o.position.set(x,h+s,z);o.scale.setScalar(s);o.rotation.set(0,sr(0,6),0);o.updateMatrix();tk.setMatrixAt(i,o.matrix);o.position.y=h+s*yo;o.updateMatrix();cr.setMatrixAt(i,o.matrix);cr.setColorAt(i,new THREE.Color(colf(b)).offsetHSL(sr(-.02,.02),0,sr(-.06,.06)));addCol(x,z,.4*s)});tk.castShadow=cr.castShadow=true;scene.add(tk,cr)};
 mk(T,new THREE.ConeGeometry(1.5,3.8,6),3.4,b=>b==='nieve'?0x2c4a3a:0x2f5e33);mk(B2,new THREE.IcosahedronGeometry(1.8,0),3.2,b=>b==='ceniza'?0x3a3230:b==='bosque'?0x3f7a3a:0x4f8a3a);
 const rk=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1),M(0x77706a),260);for(let i=0;i<260;i++){const x=sr(-360,360),z=sr(-360,360);o.scale.set(sr(.6,2.2),sr(.4,1.3),sr(.6,2.2));if(setAt(x,z,10)||roadD(x,z)<4)o.scale.setScalar(0);o.position.set(x,gH(x,z),z);o.rotation.set(sr(0,3),sr(0,3),0);o.updateMatrix();rk.setMatrixAt(i,o.matrix);if(o.scale.x>0)addCol(x,z,o.scale.x*.8)}rk.castShadow=true;scene.add(rk)}
/* partículas de clima */
const PN=700,pg=new THREE.BufferGeometry(),pp=new Float32Array(PN*3);for(let i=0;i<PN;i++){pp[i*3]=rnd(-40,40);pp[i*3+1]=rnd(0,30);pp[i*3+2]=rnd(-40,40)}pg.setAttribute('position',new THREE.BufferAttribute(pp,3));
const pmat=new THREE.PointsMaterial({color:0xffffff,size:.18,transparent:true,opacity:.85,depthWrite:false}),parts=new THREE.Points(pg,pmat);parts.frustumCulled=false;scene.add(parts);
/* ================= MODELOS ================= */
function weapon(k,arm,armL){const w=new THREE.Group();w.position.y=-.82;arm.add(w);const steel=M(0xd0d4dc,{metalness:.6,roughness:.35});
 if(k==='sword'){box(.08,.12,1.2,steel,0,0,.6,w);box(.4,.08,.1,M(0x8a6a2a),0,0,.05,w)}if(k==='spear'){box(.06,.06,2.4,M(0x5a3a22),0,0,.5,w);box(.1,.1,.35,steel,0,0,1.8,w)}
 if(k==='dagger'){box(.07,.1,.55,steel,0,0,.3,w);if(armL){const w2=new THREE.Group();w2.position.y=-.82;armL.add(w2);box(.07,.1,.55,steel,0,0,.3,w2)}}
 if(k==='mace'||k==='axe'){box(.08,.08,.8,M(0x5a3a22),0,0,.35,w);const h=k==='axe'?box(.08,.45,.35,steel,0,.1,.75,w):new THREE.Mesh(new THREE.DodecahedronGeometry(.2),steel);h.position.z=.78;w.add(h)}
 if(k==='staff'){box(.07,2,.07,M(0x5a3a22),0,.3,.1,w);const o=new THREE.Mesh(new THREE.IcosahedronGeometry(.17),EM(0x7aa8ff));o.position.set(0,1.35,.1);w.add(o)}
 if(k==='bow'&&armL){const b=new THREE.Mesh(new THREE.TorusGeometry(.6,.04,4,12,Math.PI),M(0x6b4423));b.position.set(0,-.82,.15);b.rotation.set(0,Math.PI/2,Math.PI/2);armL.add(b)}return w}
function makeHum(mb,ms,s=1,feat,wp,eye=M(0x111111),hair,tab){const g=new THREE.Group(),p={};const piv=(x,y)=>{const q=new THREE.Group();q.position.set(x,y,0);g.add(q);return q};
 p.legL=piv(-.17,.9);p.legR=piv(.17,.9);box(.25,.9,.27,mb,0,-.45,0,p.legL);box(.25,.9,.27,mb,0,-.45,0,p.legR);
 box(.68,.82,.4,mb,0,1.31,0,g);box(.72,.12,.44,M(0x3a2516),0,.95,0,g);if(tab)box(.42,.7,.05,M(tab),0,1.28,.22,g);box(.44,.46,.44,ms,0,1.96,0,g);
 box(.08,.08,.03,eye,-.1,2,.22,g);box(.08,.08,.03,eye,.1,2,.22,g);if(hair!=null){box(.48,.14,.48,M(hair),0,2.23,-.01,g);box(.48,.32,.1,M(hair),0,2.02,-.23,g)}
 p.armL=piv(-.46,1.66);p.armR=piv(.46,1.66);box(.2,.72,.22,mb,0,-.36,0,p.armL);box(.2,.72,.22,mb,0,-.36,0,p.armR);box(.18,.16,.2,ms,0,-.78,0,p.armL);box(.18,.16,.2,ms,0,-.78,0,p.armR);
 if(feat==='elf'){box(.06,.24,.14,ms,-.25,2.05,-.02,g).rotation.z=.5;box(.06,.24,.14,ms,.25,2.05,-.02,g).rotation.z=-.5}
 if(feat==='beard')box(.4,.34,.14,M(hair??0x8a5a32),0,1.75,.2,g);if(feat==='tusk'){box(.06,.12,.06,M(0xf0ead8),-.1,1.82,.23,g);box(.06,.12,.06,M(0xf0ead8),.1,1.82,.23,g)}
 if(feat==='snout'){box(.28,.18,.24,ms,0,1.9,.3,g);box(.08,.3,.08,M(0xe8dcc0),-.14,2.3,-.08,g).rotation.x=-.5;box(.08,.3,.08,M(0xe8dcc0),.14,2.3,-.08,g).rotation.x=-.5}
 if(wp==='staff'||wp==='robe')box(.74,.7,.46,mb,0,.62,0,g);if(wp&&wp!=='robe')weapon(wp,p.armR,p.armL);g.scale.setScalar(s);g.traverse(o=>{if(o.isMesh)o.castShadow=true});g.userData=p;return g}
function makeBeast(m,eye){const g=new THREE.Group(),p={legs:[]};box(.7,.55,1.3,m,0,.75,0,g);box(.45,.42,.5,m,0,.95,.85,g);box(.08,.08,.03,eye,-.12,1.02,1.11,g);box(.08,.08,.03,eye,.12,1.02,1.11,g);box(.1,.2,.1,m,-.15,1.24,.75,g);box(.1,.2,.1,m,.15,1.24,.75,g);box(.08,.08,.7,m,0,.85,-.95,g).rotation.x=.4;
 [[-.25,.45],[.25,.45],[-.25,-.45],[.25,-.45]].forEach(([x,z])=>{const q=new THREE.Group();q.position.set(x,.55,z);g.add(q);box(.16,.55,.16,m,0,-.27,0,q);p.legs.push(q)});g.userData=p;return g}
function makeSpider(m,eye){const g=new THREE.Group(),p={legs:[]};const b=new THREE.Mesh(new THREE.SphereGeometry(.55,7,5),m);b.scale.set(1,.65,1.25);b.position.set(0,.7,-.3);b.castShadow=true;g.add(b);box(.5,.4,.5,m,0,.65,.45,g);box(.07,.07,.03,eye,-.1,.75,.71,g);box(.07,.07,.03,eye,.1,.75,.71,g);
 for(let i=0;i<4;i++)for(const sd of[-1,1]){const q=new THREE.Group();q.position.set(sd*.3,.7,-.25+i*.22);q.rotation.z=sd;q.rotation.y=sd*(i-1.5)*.3;g.add(q);box(.06,1,.06,m,0,-.5,0,q);p.legs.push(q)}g.userData=p;return g}
function makeDragon(m,eye){const g=new THREE.Group(),p={legs:[],wings:[]};box(1.4,1.1,2.8,m,0,1.9,0,g);box(.6,.6,1.3,m,0,2.6,1.6,g).rotation.x=-.6;box(.8,.6,1.1,m,0,3.1,2.4,g);box(.7,.2,.8,m,0,2.75,2.5,g);box(.1,.1,.03,eye,-.25,3.2,2.96,g);box(.1,.1,.03,eye,.25,3.2,2.96,g);
 box(.12,.5,.12,M(0xe8dcc0),-.25,3.55,2.1,g).rotation.x=-.6;box(.12,.5,.12,M(0xe8dcc0),.25,3.55,2.1,g).rotation.x=-.6;box(.5,.4,2.6,m,0,1.7,-2.5,g).rotation.x=.15;
 for(const sd of[-1,1]){const q=new THREE.Group();q.position.set(sd*.7,2.4,.2);g.add(q);box(3.2,.08,1.9,m,sd*1.6,0,0,q);p.wings.push(q)}
 [[-.55,1],[.55,1],[-.55,-.9],[.55,-.9]].forEach(([x,z])=>{const q=new THREE.Group();q.position.set(x,1.4,z);g.add(q);box(.35,1.4,.35,m,0,-.7,0,q);p.legs.push(q)});g.userData=p;return g}
function anim(o,walk,atk){const p=o.userData,s=Math.sin(walk)*.7;if(p.legL){p.legL.rotation.x=s;p.legR.rotation.x=-s;p.armL.rotation.x=-s*.7;p.armR.rotation.x=atk>0?-1.6*Math.sin(cl(atk/.3,0,1)*Math.PI):s*.7}if(p.legs)p.legs.forEach((l,i)=>l.rotation.x=(i%2?s:-s)*.8);if(p.wings)p.wings.forEach((w,i)=>w.rotation.z=(i?-1:1)*Math.sin(performance.now()/260)*.45)}
const flyer=makeDragon(M(0x6a2a2a),EM(0xff3a2a));flyer.scale.setScalar(1.6);scene.add(flyer);
/* ================= JUGADOR ================= */
const P={x:0,z:0,y:2,vy:0,yaw:0,face:Math.PI,mesh:null,mat:null,walk:0,atk:0,cd:0,scd:0,dead:false,calm:9,ground:true,inv:0,roll:0,rdx:0,rdz:0};
function buildPlayer(){if(P.mesh)scene.remove(P.mesh);const r=D.RACES[G.r],c=CL();P.mat=new THREE.MeshStandardMaterial({color:G.a.col||0x6a5a4a,roughness:.8,flatShading:true});P.mesh=makeHum(P.mat,M(r.skin),r.sc,r.f,c.wp,undefined,r.f==='tusk'?0x1a1a1a:0x4a2a1a);scene.add(P.mesh)}
/* ================= NPC ================= */
const NPC=[];
function npcHome(s){const cs=s.casas;return cs[(rng()*cs.length)|0]}
function mkNPC(d){const s=SBY[d.s],r=D.RACES[d.r]||D.RACES.humano;const hairC=d.r==='orco'?0x1a1a1a:spick([0x2a1a10,0x6a4a2a,0xb08a4a,0x1a1a1a,0x8a3a1a,0xd8d0c0]);
 const role=d.role,wp=role==='guardia'?(s.st==='nor'?'axe':'spear'):role==='mago'?'staff':role==='herrero'?'mace':role==='guerrero'?'axe':role==='cazador'?'bow':(role==='sacerdote'||role==='noble')?'robe':null;
 const tab=role==='guardia'?{valdoria:0xa02a2a,norhelm:0x2a4a8a,sylvaren:0x2a7a5a,grakhar:0x5a3a1a}[s.k]:null;
 const mesh=makeHum(M(d.col||0x6a5a4a),M(r.skin),r.sc*(d.r==='enano'?1:1),r.f,wp,undefined,hairC,tab);scene.add(mesh);
 const home=d.home?s.B[d.home]:npcHome(s);if(home&&!home.owners.includes(d.n))home.owners.push(d.n);
 const n={d,id:d.id,s,mesh,home,x:s.x+rnd(-5,5),z:s.z+rnd(-5,5),tx:0,tz:0,place:null,inside:null,walk:0,idle:0,wt:0,bark:0,ri:0,face:0,speak:0};NPC.push(n);return n}
D.NPCS.forEach(mkNPC);
const RLIST={ciudad:['guardia','guardia','guardia','mercader','mercader','aldeano','aldeano','aldeano','aldeano','herrero'],aldea:['granjero','granjero','guardia','aldeano','aldeano'],campamento:['guerrero','guerrero','guerrero','cazador','cazador','guerrero']};
for(const s of SETS){const roles=RLIST[s.ty].slice(0,s.ty==='ciudad'?10:s.ty==='aldea'?5:6);if(s.id==='vadoclaro')roles[0]=roles[1]='pescador';if(s.id==='escarcha')roles[0]=roles[1]='minero';if(s.st==='elf')roles.forEach((r,i)=>{if(r==='granjero')roles[i]='cazador'});
 roles.forEach((role,i)=>{const race=s.st==='elf'?'elfo':s.st==='orc'?'orco':s.st==='nor'?(rng()<.25?'enano':'humano'):(rng()<.1?'mediano':rng()<.08?'enano':'humano');
  const n=spick(D.NAMES[race]),col={guardia:0x8a8f99,mercader:spick([0x6a3a6a,0x3a6a8a,0x8a6a3a]),aldeano:spick([0x6a5a4a,0x5a6a4a,0x7a4a3a,0x4a4a6a]),granjero:spick([0x8a7a4a,0x6a5a3a]),pescador:0x3a5a7a,minero:0x5a4a3a,herrero:0x4a3a2a,guerrero:0x5a3a22,cazador:0x3f6b3a}[role];
  mkNPC({id:s.id+'_g'+i,n,r:race,role,s:s.id,col,night:role==='guardia'&&i===2,gen:1,work:role==='mercader'?'puesto':role==='herrero'?'forja':role==='granjero'||role==='cazador'?'campo':role==='pescador'?'muelle':role==='minero'?'mina':'plaza'})})}
const NBY=Object.fromEntries(NPC.map(n=>[n.id,n]));
function sched(n,h){const d=n.d;if(d.sched){let p=d.sched[0][1];for(const[t,pl]of d.sched)if(h>=t)p=pl;return p}
 const r=d.role,in_=(a,b)=>a<b?h>=a&&h<b:h>=a||h<b;
 if(r==='noble'||r==='tabernero'||r==='sacerdote')return d.work;if(r==='mago')return in_(12,14)?'plaza':d.work;
 if(r==='guardia')return d.night?(in_(20,8)?'patrulla':'home'):(in_(6,21)?'patrulla':'home');
 if(r==='viajero')return'ruta';const w=d.work;
 if(r==='mercader')return in_(7,19)?w:in_(19,22)?'taberna':'home';if(r==='herrero')return in_(7,19)?'forja':in_(19,22)?'taberna':'home';
 if(r==='granjero'||r==='cazador')return in_(5,17)?(w==='molino'?'campo':w):in_(17,21)?'taberna':'home';if(r==='pescador')return in_(5,15)?'muelle':in_(15,19)?'plaza':in_(19,21)?'taberna':'home';
 if(r==='minero')return in_(6,17)?'mina':in_(17,22)?'taberna':'home';if(r==='guerrero')return in_(6,21)?(d.work==='gremio'?(in_(7,19)?'gremio':'taberna'):'plaza'):'home';
 if(r==='bardo'||r==='ladron'||r==='alcalde')return in_(9,19)?'plaza':in_(19,23)?'taberna':'home';return in_(7,12)||in_(14,19)?'plaza':in_(12,14)||in_(19,23)?'taberna':'home'}
function placeTarget(n,pl){const s=n.s,sp=SP[s.id];if(pl==='home'&&n.home)return{b:n.home};const bk=s.B[pl];if(bk)return{b:bk};
 if(pl==='taberna')return s.B.taberna?{b:s.B.taberna}:{p:sp.plaza,w:1};if(pl==='forja'){const h=s.B.herreria;return h?{p:[h.out[0]+rnd(-1,1),h.out[1]+rnd(-1,1)],work:1}:{p:sp.plaza,w:1}}
 if(pl==='puesto')return{p:sp.puesto[n.ri%Math.max(1,sp.puesto.length)]||sp.plaza,stand:1};if(pl==='campo')return{p:sp.campo[n.ri%Math.max(1,sp.campo.length)]||sp.plaza,work:1,w:6};
 if(pl==='muelle'||pl==='mina')return{p:sp[pl]||sp.plaza,work:1,w:4};if(pl==='patrulla')return{p:sp.patrol[n.ri%6],patrol:1};if(pl==='molino')return{b:s.B.molino};return{p:sp.plaza,w:9}}
NPC.forEach((n,i)=>n.ri=i);
function goInside(n,b){n.inside=b.uid;n.x=b.door[0];n.z=b.door[1];n.mesh.visible=false}
function npcUpdate(n,dt,h,near){const d=n.d;
 if(d.route){updTraveler(n,dt);return}
 const pl=sched(n,h);if(pl!==n.place){n.place=pl;n.tg=placeTarget(n,pl);n.arr=0;if(n.inside&&!n.tg.b){const b=BBY[n.inside];n.inside=null;n.x=b.door[0];n.z=b.door[1]}
  if(n.tg.p){n.tx=n.tg.p[0]+(n.tg.w?rnd(-n.tg.w,n.tg.w):0);n.tz=n.tg.p[1]+(n.tg.w?rnd(-n.tg.w,n.tg.w):0)}else if(n.tg.b&&n.inside!==n.tg.b.uid){n.inside=null;n.tx=n.tg.b.door[0];n.tz=n.tg.b.door[1]}}
 if(n.inside){n.mesh.visible=false;return}
 if(!near){if(n.tg.b)goInside(n,n.tg.b);else{n.x=n.tx;n.z=n.tz}n.mesh.visible=false;return}
 n.mesh.visible=true;const talking=V.panel&&V.panel.n==='dlg'&&V.dlg&&V.dlg.n===n;const dx=n.tx-n.x,dz=n.tz-n.z,dd=Math.hypot(dx,dz);
 if(!talking&&dd>.6){const sp=(n.tg.patrol?2:1.7)*dt;let nx=n.x+dx/dd*sp,nz=n.z+dz/dd*sp;[nx,nz]=collide(nx,nz,.35);if(Math.hypot(nx-n.x,nz-n.z)<sp*.2){n.stuck=(n.stuck||0)+dt;if(n.stuck>2){nx=n.x+dz/dd*sp*3;nz=n.z-dx/dd*sp*3;n.stuck=0}}n.x=nx;n.z=nz;n.walk+=dt*7;n.face=Math.atan2(dx,dz)}
 else{n.walk*=.8;if(n.tg.b&&!talking){goInside(n,n.tg.b);return}n.wt-=dt;if(n.wt<=0){n.wt=rnd(5,12);if(n.tg.patrol){n.ri=(n.ri+1)%6;const p=SP[n.s.id].patrol[n.ri%6];n.tx=p[0];n.tz=p[1]}else if(n.tg.w){n.tx=n.tg.p[0]+rnd(-n.tg.w,n.tg.w);n.tz=n.tg.p[1]+rnd(-n.tg.w,n.tg.w)}}}
 const pd=dist(P.x,P.z,n.x,n.z);if(pd<4&&!P.dead&&(talking||dd<.6))n.face=Math.atan2(P.x-n.x,P.z-n.z);
 n.mesh.position.set(n.x,gH(n.x,n.z),n.z);n.mesh.rotation.y=n.face;const work=n.tg.work&&dd<.6;anim(n.mesh,n.walk,work?(performance.now()/1000%1.1)*.3:0);
 n.bark-=dt;if(pd<5&&n.bark<=0&&!V.panel&&G){n.bark=70;say(n,barkLine(n))}}
function updTraveler(n,dt){const r=n.d.route;if(n.leg==null){n.leg=0;const s=SBY[r[0]];n.x=s.x+6;n.z=s.z+6;n.pause=0}const near=dist(P.x,P.z,n.x,n.z)<130;
 if(n.pause>0){n.pause-=dt;if(n.pause>0){if(near){n.mesh.visible=true;n.mesh.position.set(n.x,gH(n.x,n.z),n.z);anim(n.mesh,0,0)}else n.mesh.visible=false;return}n.leg=(n.leg+1)%(r.length-1)}
 const a=SBY[r[n.leg]],b=SBY[r[n.leg+1]];const dx=b.x+6-n.x,dz=b.z+6-n.z,dd=Math.hypot(dx,dz);const talking=V.panel&&V.dlg&&V.dlg.n===n;
 if(!talking){if(dd<1){n.pause=60}else{const sp=2.6*dt;n.x+=dx/dd*sp;n.z+=dz/dd*sp;n.walk+=dt*7;n.face=Math.atan2(dx,dz)}}
 n.place='ruta';n.cur=dd<40?b.id:null;if(near){n.mesh.visible=true;n.mesh.position.set(n.x,gH(n.x,n.z),n.z);n.mesh.rotation.y=n.face;anim(n.mesh,n.walk,0)}else n.mesh.visible=false}
function say(n,t){if(!t)return;floatT(t,n.x,gH(n.x,n.z)+(n.d.r==='mediano'?1.9:2.7),n.z,'#fff3dc',1)}
function barkLine(n){const r=n.d.role,k=n.s.k,h=hour();if(G.r==='orco'&&k!=='grakhar'&&Math.random()<.4)return pick(['Un orco… vigílalo.','Mantén las manos donde pueda verlas, orco.']);
 if(r==='guardia'){if(G.f.garra&&Math.random()<.5)return'Tú acabaste con Garra. Los caminos están más seguros.';if(mem('lobo')&&k==='norhelm')return'¡Un Lobo! Bienvenido, hermano.';if(h>=22||h<5)return'Es tarde. No andes solo por ahí.';return pick(D.GEN.guardia)}
 if(G.lv>=6&&Math.random()<.3)return'Se habla de ti en todas las tabernas.';if(k==='grakhar'&&G.rep.grakhar>=30)return'¡Hermano de sangre!';return Math.random()<.5?pick(D.GEN[r]||D.GEN.aldeano):null}
let chatT=8;function chatter(dt){chatT-=dt;if(chatT>0)return;chatT=rnd(9,16);const c=NPC.filter(n=>!n.inside&&n.mesh.visible&&dist(n.x,n.z,P.x,P.z)<26&&!n.d.route);
 for(const a of c)for(const b of c)if(a!==b&&dist(a.x,a.z,b.x,b.z)<6){const ln=pick(D.CHAT);a.face=Math.atan2(b.x-a.x,b.z-a.z);b.face=Math.atan2(a.x-b.x,a.z-b.z);say(a,ln[0]);setTimeout(()=>say(b,ln[1]),2200);return}}
/* ================= ENEMIGOS ================= */
const EN=[],GRP=[];
function stats(name,t){const[k,c,s,m,a,dd,tag,o={}]=D.ENT[name];return{k,c,s,m,tag,o,hp:Math.round((12+t*14)*m*(o.boss?1.4:1)),atk:2+t*2+a+(o.boss?2:0),dmg:3+t*2+dd+(o.boss?2:0),xp:Math.round(7*t*m*(o.boss?1.5:1)),oro:Math.round((3+t*4)*m)}}
function spawnE(name,t,x,z,extra={}){const S=stats(name,t),mat=new THREE.MeshStandardMaterial({color:S.c,roughness:.8,flatShading:true}),eye=EM(S.o.passive?0x111111:0xff3a2a);
 const g=S.k==='beast'?makeBeast(mat,eye):S.k==='spider'?makeSpider(mat,eye):S.k==='dragon'?makeDragon(mat,eye):makeHum(mat,mat,1,null,S.o.rng?(name.includes('Cult')||name.includes('Sacerdote')?'staff':'bow'):S.o.boss||Math.random()<.6?(S.tag==='troll'||S.tag==='orco'?'axe':'sword'):null,eye);
 g.scale.setScalar(S.s);g.traverse(o=>{if(o.isMesh)o.castShadow=true});scene.add(g);const e={name,...S,g,mat,t,x,z,hx:x,hz:z,mx:S.hp,cd:1,wind:0,wt:0,tx:x,tz:z,walk:0,ag:0,flash:0,dead:false,fall:0,boss:!!S.o.boss,...extra};EN.push(e);return e}
function removeE(e){scene.remove(e.g);const i=EN.indexOf(e);if(i>=0)EN.splice(i,1)}
const WILD={pradera:[['Lobo','Lobo','Lobo'],['Bandido','Bandido','Bandido arquero'],['Ciervo','Ciervo'],['Ciervo']],bosque:[['Araña gigante','Araña gigante'],['Lobo','Lobo'],['Oso'],['Ciervo','Ciervo']],nieve:[['Lobo de escarcha','Lobo de escarcha'],['Troll de escarcha'],['Aparecido','Esqueleto'],['Ciervo']],ceniza:[['Orco renegado','Orco renegado'],['Cultista','Cultista'],['Wyvern']]};
for(let i=0;i<400&&GRP.length<64;i++){const x=sr(-350,350),z=sr(-350,350);if(gH(x,z)<WL+.5||gH(x,z)>40||SETS.some(s=>dist(x,z,s.x,s.z)<s.r+45)||GRP.some(g=>dist(x,z,g.x,g.z)<38)||D.DUNGEONS.some(d=>dist(x,z,d.x,d.z)<25))continue;const b=biome(x,z);GRP.push({id:'w'+GRP.length,x,z,t:tierAt(x,z),types:spick(WILD[b]),mem:[],dead:-1e9})}
D.CAMPS.forEach(c=>GRP.push({id:c.id,x:c.x,z:c.z,t:c.t,types:c.en,leader:c.leader,mem:[],dead:-1e9,camp:1}));
function spawnGroup(g){g.mem=g.types.map((n,i)=>spawnE(n,g.t,g.x+rnd(-6,6),g.z+rnd(-6,6),{grp:g}));if(g.leader)g.mem.push(spawnE(g.leader,g.t,g.x,g.z+2,{grp:g}))}
function groupsUpdate(){for(const g of GRP){const d=dist(P.x,P.z,g.x,g.z),alive=g.mem.filter(e=>!e.dead);
 if(!g.mem.length){if(d<150&&G.time-g.dead>1440)spawnGroup(g)}else if(!alive.length&&g.mem.every(e=>e.fall>=1)){g.mem.forEach(removeE);g.mem=[];g.dead=G.time}else if(d>230&&alive.length===g.mem.length){g.mem.forEach(removeE);g.mem=[];g.dead=-1e9}}}
/* ================= EFECTOS ================= */
const FX=[],PJ=[];
function ring(x,z,c,r){const m=new THREE.Mesh(new THREE.RingGeometry(.6,1,24),new THREE.MeshBasicMaterial({color:c,transparent:true,side:THREE.DoubleSide,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(x,gH(x,z)+.15,z);scene.add(m);FX.push({m,t:0,r})}
function floatT(t,x,y,z,col,big){const el=document.createElement('span');el.textContent=t;el.style.color=col;if(big)el.className='sp';$('fl').append(el);FX.push({el,p:new THREE.Vector3(x,y,z),t:0,dur:big?3.2:1,vy:big?.15:1.3})}
const PGEO={bolt:new THREE.IcosahedronGeometry(.25),fire:new THREE.IcosahedronGeometry(.5),arrow:new THREE.BoxGeometry(.06,.06,.8),efire:new THREE.IcosahedronGeometry(.4)};
function shoot(kind,from,tg,dmg,crit,splash=0,own='p'){const m=new THREE.Mesh(PGEO[kind],kind==='arrow'?M(0xe8dcc0):EM(kind==='fire'||kind==='efire'?0xff7a2a:0x7aa8ff));const o=new THREE.Vector3(from.x,from.y,from.z);m.position.copy(o);
 const d=tg?new THREE.Vector3(tg.x,tg.y,tg.z).sub(o).normalize():new THREE.Vector3(Math.sin(P.face),0,Math.cos(P.face));m.lookAt(o.clone().add(d));scene.add(m);PJ.push({m,d,dmg,crit,splash,life:1.8,tg:own==='p'?tg&&tg.e:null,own,sp:own==='p'?(splash?22:30):16})}
/* ================= COMBATE ================= */
const pDmg=(mul=1)=>{let d=G.w.v+main()+R(6)+(mem('lobo')?2:0);const crit=Math.random()<(mem('sombra')?.15:.06);if(crit)d*=2;return[Math.round(d*mul),crit]};
function near(r){let b=null,bd=r;for(const e of EN){if(e.dead)continue;const d=dist(e.x,e.z,P.x,P.z)-e.s*.5;if(d<bd){bd=d;b=e}}return b}
const ePos=e=>({x:e.x,y:gH(e.x,e.z)+e.s*(e.k==='dragon'?2:1),z:e.z,e});
function hurtE(e,d,crit){if(e.dead)return;e.hp-=d;e.flash=.15;e.ag=1;if(e.o.passive)e.flee=4;V.tg=e;floatT((crit?'¡':'')+d+(crit?'!':''),e.x,gH(e.x,e.z)+2.2*e.s,e.z,crit?'#ffd56a':'#fff');P.calm=0;if(e.hp<=0)kill(e)}
function kill(e){e.dead=true;L(`Derrotas a ${e.name}.`,'gold');L('Botín: '+fx({xp:e.xp,oro:e.oro+R(4)}),'gold');
 if(!e.o.passive&&Math.random()<(e.boss?1:.12)){const it=lootGear(e.t+(e.boss?1:0));G.inv.push(it);L('Encuentras: '+it.n,'good')}if(Math.random()<.14){G.pot++;L('Encuentras una poción.','good')}
 qKill(e);if(e.dgBoss)dgBossDown(e);save()}
function faceTo(e){if(e)P.face=Math.atan2(e.x-P.x,e.z-P.z)}
function attack(){if(!G||P.dead||P.cd>0||V.panel||P.roll>0)return;const c=CL();P.cd=c.rng?.62:.48;P.atk=.3;
 if(c.rng){const t=near(26);faceTo(t);const[d,cr]=pDmg(c.m==='int'?.95:1);shoot(G.c==='mago'?'bolt':'arrow',{x:P.x,y:P.y+1.5,z:P.z},t&&ePos(t),d,cr);return}
 const t=near(4.5);faceTo(t);for(const e of EN){if(e.dead)continue;const dx=e.x-P.x,dz=e.z-P.z,d=Math.hypot(dx,dz)-e.s*.6;if(d<2.4&&(d<.8||(dx*Math.sin(P.face)+dz*Math.cos(P.face))/Math.hypot(dx,dz)>.3)){const[dm,cr]=pDmg();hurtE(e,dm,cr)}}}
function skill(){if(!G||P.dead||P.scd>0||V.panel)return;const c=CL();if(G.mp<c.cost){if(G.potm>0){G.potm--;G.mp=Math.min(mxMp(),G.mp+20);L('Bebes una poción de maná.','good')}else return L('No tienes maná suficiente.','bad')}G.mp-=c.cost;P.scd=1.2;P.atk=.4;
 if(G.c==='guerrero'){ring(P.x,P.z,0xffd0a0,4);for(const e of EN)if(!e.dead&&dist(e.x,e.z,P.x,P.z)<4+e.s*.5){const[d,cr]=pDmg(1.6);hurtE(e,d,cr)}}
 if(G.c==='mago'){const t=near(28);faceTo(t);shoot('fire',{x:P.x,y:P.y+1.5,z:P.z},t&&ePos(t),G.s.int*2+R(8)+G.lv*2,false,3.5)}
 if(G.c==='picaro'){const t=near(9);if(t){const a=Math.atan2(P.x-t.x,P.z-t.z);[P.x,P.z]=collide(t.x+Math.sin(a)*1.3*t.s,t.z+Math.cos(a)*1.3*t.s,.5);faceTo(t);const[d,cr]=pDmg(2.2);hurtE(t,d,cr);ring(P.x,P.z,0xb46cff,2)}else{G.mp+=c.cost;P.scd=0;L('No hay enemigo cerca.')}}
 if(G.c==='clerigo'){heal(8+G.s.int*2+G.lv*2);ring(P.x,P.z,0x7fd09c,3)}
 if(G.c==='explorador'){const ts=EN.filter(e=>!e.dead&&dist(e.x,e.z,P.x,P.z)<24).sort((a,b)=>dist(a.x,a.z,P.x,P.z)-dist(b.x,b.z,P.x,P.z)).slice(0,3);faceTo(ts[0]);ts.forEach(t=>{const[d,cr]=pDmg(.9);shoot('arrow',{x:P.x,y:P.y+1.5,z:P.z},ePos(t),d,cr)});if(!ts.length){const[d,cr]=pDmg(.9);shoot('arrow',{x:P.x,y:P.y+1.5,z:P.z},null,d,cr)}}}
function potion(){if(!G||P.dead)return;if(!G.pot)return L('No te quedan pociones.','bad');if(G.hp>=mxHp())return;G.pot--;heal((20+G.lv*4)*(mem('alba')?1.4:1))}
function roll(){if(!G||P.dead||P.roll>0||V.panel)return;if(G.sta<25)return L('Estás agotado.','bad');G.sta-=25;P.roll=.42;P.inv=.4;const a=(joy.x||joy.y||kmove())?moveDir():P.face;P.rdx=Math.sin(a);P.rdz=Math.cos(a);P.face=a}
function jump(){if(P.ground&&!P.dead&&!V.panel){P.vy=7.5;P.ground=false}}
function hitP(e,dmg){if(P.inv>0){floatT('esquivas',P.x,P.y+2.3,P.z,'#b7a9c9');return}const r=R(20);if(r===1||(r<20&&r+e.atk<defP())){floatT('bloqueas',P.x,P.y+2.3,P.z,'#b7a9c9');return}
 let d=dmg??(R(e.dmg)+e.t);if(r===20)d*=2;G.hp-=d;P.calm=0;floatT('-'+d,P.x,P.y+2.3,P.z,'#ff6a74');shake=.25;if(G.hp<=0)die()}
function die(){P.dead=true;G.hp=0;L('Caes en combate…','bad');openP('muerte')}
let shake=0;
/* ================= MISIONES ================= */
const Q=id=>D.QUESTS[id]||G.rad[id];
const stg=id=>{const s=G.qs[id];return s&&!s.done?Q(id).st[s.s]:null};
const active=()=>Object.keys(G.qs).filter(id=>!G.qs[id].done&&Q(id));
function startQ(id){if(G.qs[id])return;G.qs[id]={s:0,p:0};L('Nueva misión: '+Q(id).n,'gold');G.track=id;enterStage(id)}
function enterStage(id,load){const st=stg(id);if(!st)return;if(st.spawn)spawnQ(id,st);if(!load)L('Objetivo: '+st.o,'gold');if(st.t==='item'&&hasItem(st.item))advance(id)}
function spawnQ(id,st){EN.filter(e=>e.qid===id).forEach(removeE);const t=st.t2||tierAt(st.x,st.z);for(let i=0;i<st.spawn.n;i++)spawnE(st.spawn.name,t,st.x+rnd(-7,7),st.z+rnd(-7,7),{qid:id,hx:st.x,hz:st.z});if(st.spawn.leader)spawnE(st.spawn.leader,t,st.x,st.z,{qid:id,hx:st.x,hz:st.z})}
function advance(id,to){const s=G.qs[id];s.p=0;s.s=to??s.s+1;if(s.s>=Q(id).st.length)return complete(id);enterStage(id)}
function complete(id){const q=Q(id),s=G.qs[id];s.done=1;L('Misión completada: '+q.n,'gold');const r=q.rw||{};L(fx({...r,gear:r.gear?r.gear:0}),'gold');
 if(q.end){V.story={t:q.n,b:q.end};openP('historia')}if(G.track===id)G.track=active()[0]||null;if(q.k==='rad'){delete G.rad[id];delete G.qs[id]}}
function qKill(e){for(const id of active()){const st=stg(id);if(!st)continue;
 if(st.t==='kill'&&(st.name?e.name===st.name:e.tag===st.tag)&&(st.x==null||dist(e.x,e.z,st.x,st.z)<st.r+25)){const s=G.qs[id];s.p++;if(s.p<st.n)L(`${Q(id).n}: ${s.p}/${st.n}`);else{if(st.fx)fx(st.fx);advance(id)}}}}
function qItemCheck(){for(const id of active()){const st=stg(id);if(st&&st.t==='item'&&hasItem(st.item)){if(st.fx)fx(st.fx);advance(id)}}}
function qGoto(){for(const id of active()){const st=stg(id);if(st&&st.t==='goto'&&dist(P.x,P.z,st.x,st.z)<st.r)advance(id)}}
function qTarget(id){const st=stg(id);if(!st)return null;if(st.npc){const n=NBY[st.npc];return n?[n.x,n.z]:null}if(st.dg){const d=D.DUNGEONS.find(x=>x.id===st.dg);return[d.x,d.z]}if(st.x!=null)return[st.x,st.z];return null}
function reqOk(q){if(!q.req)return true;if(q.req.q&&!(G.qs[q.req.q]&&G.qs[q.req.q].done))return false;return true}
/* radiantes */
const DIRS=['norte','noreste','este','sureste','sur','suroeste','oeste','noroeste'];const dirW=(dx,dz)=>DIRS[Math.round(((Math.atan2(dx,-dz)/(Math.PI*2))*8+8))%8];
function genRad(sid){const s=SBY[sid],ty=pick(['hunt','hunt','bounty','clear','deliver']),id='rad'+Math.random().toString(36).slice(2,8),lvT=cl(Math.ceil(G.lv/2),1,6);let q=null;
 if(ty==='hunt'||ty==='bounty'){let x,z,t=0;do{const a=rnd(0,6.28),r=rnd(70,140);x=s.x+Math.sin(a)*r;z=s.z+Math.cos(a)*r;t++}while((gH(x,z)<WL+.5||gH(x,z)>36||Math.abs(x)>340||Math.abs(z)>340||SETS.some(o=>dist(x,z,o.x,o.z)<o.r+20))&&t<40);
  const b=biome(x,z),tr=tierAt(x,z),dw=dirW(x-s.x,z-s.z);
  if(ty==='hunt'){const nm={pradera:'Lobo',bosque:pick(['Araña gigante','Oso']),nieve:pick(['Lobo de escarcha','Troll de escarcha']),ceniza:'Orco renegado'}[b],n=nm==='Oso'||nm.includes('Troll')?1+R(1):3+R(2);
   q={n:`Caza: ${nm.toLowerCase()}s al ${dw} de ${s.n}`,k:'rad',d:`Los vecinos de ${s.n} piden ayuda contra ${nm.toLowerCase()}s que rondan los caminos.`,st:[{o:`Mata ${n} × ${nm} al ${dw} de ${s.n}`,t:'kill',tag:D.ENT[nm][6],n,x,z,r:30,spawn:{name:nm,n}}],rw:{oro:20+tr*18+n*4,xp:15+tr*12}}}
  else q={n:`Recompensa: cabecilla bandido al ${dw} de ${s.n}`,k:'rad',d:'Un cabecilla bandido ha montado un campamento junto al camino.',st:[{o:`Mata al cabecilla bandido al ${dw} de ${s.n}`,t:'kill',name:'Cabecilla bandido',n:1,x,z,r:30,spawn:{name:'Bandido',n:2+R(2),leader:'Cabecilla bandido'}}],rw:{oro:50+tr*25,xp:30+tr*14,rep:{[s.k]:5}}}}
 else if(ty==='clear'){const d=pick(D.DUNGEONS.filter(d=>d.t<=lvT+1));q={n:`Limpieza: ${d.n}`,k:'rad',d:`Algo se ha instalado de nuevo en ${d.n}. Hay que acabar con su señor.`,st:[{o:`Derrota al jefe de ${d.n}`,t:'clear',dg:d.id}],rw:{oro:60+d.t*35,xp:40+d.t*20}}}
 else{const tg=pick(NPC.filter(n=>!n.d.gen&&!n.d.route&&n.s.id!==sid)),it='carta_'+id;q={n:`Correo: carta para ${tg.d.n}`,k:'rad',d:`Un vecino de ${s.n} necesita que alguien lleve una carta a ${tg.d.n}, en ${tg.s.n}.`,item:it,st:[{o:`Entrega la carta a ${tg.d.n} en ${tg.s.n}`,t:'deliver',npc:tg.id,item:it,opt:'Te traigo una carta.',say:pick(['¡Por fin noticias! Gracias, viajero.','¿Una carta? ¿De quién…? Ah. Gracias.','Llevaba semanas esperando esto. Toma, por las molestias.'])}],rw:{oro:25+Math.round(dist(s.x,s.z,tg.s.x,tg.s.z)/6),xp:20}}}
 return{id,...q}}
/* ================= MAZMORRAS ================= */
let inDg=null,DGRP=null,DINT=[];
function enterDg(d){G.ret={x:P.x,z:P.z};inDg=d;DINT=[];BOX=[];DGRP=new THREE.Group();scene.add(DGRP);const c=THC[d.th],N=4,C=18,RH=6.5,W=4;
 const cells=[],key=(i,j)=>i+','+j,con=new Set(),seen=new Set(['0,0']),st=[[0,0]];
 while(st.length){const[i,j]=st[st.length-1],nb=[[1,0],[-1,0],[0,1],[0,-1]].map(([a,b])=>[i+a,j+b]).filter(([a,b])=>a>=0&&b>=0&&a<N&&b<N&&!seen.has(key(a,b)));if(!nb.length){st.pop();continue}const n=nb[(Math.random()*nb.length)|0];seen.add(key(...n));con.add(key(i,j)+'|'+key(...n));con.add(key(...n)+'|'+key(i,j));st.push(n)}
 for(let k=0;k<2;k++){const i=R(N-1)-1,j=R(N)-1;con.add(key(i,j)+'|'+key(i+1,j));con.add(key(i+1,j)+'|'+key(i,j))}
 const isC=(a,b)=>con.has(a+'|'+b),cx=i=>DGX+i*C,cz=j=>j*C;
 const dpt={'0,0':0},q=['0,0'];while(q.length){const k=q.shift(),[i,j]=k.split(',').map(Number);for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const n=key(i+a,j+b);if(isC(k,n)&&dpt[n]==null){dpt[n]=dpt[k]+1;q.push(n)}}}
 const far=Object.keys(dpt).sort((a,b)=>dpt[b]-dpt[a])[0];
 const wm=M(c[0]),fl=new THREE.Mesh(new THREE.BoxGeometry(N*C+8,1,N*C+8),M(c[1]));fl.position.set(DGX+(N-1)*C/2,-.5,(N-1)*C/2);fl.receiveShadow=true;DGRP.add(fl);
 const wall=(x0,x1,z0,z1)=>{const w=x1-x0,dd=z1-z0;box(w,5,dd,wm,(x0+x1)/2,2.5,(z0+z1)/2,DGRP);BOX.push([x0,x1,z0,z1])};
 for(let i=0;i<N;i++)for(let j=0;j<N;j++){const k=key(i,j),x=cx(i),z=cz(j);
  const side=(dir,open)=>{const L2=RH+.5;if(dir==='E'||dir==='W'){const wx=dir==='E'?x+RH:x-RH-1;if(open){wall(wx,wx+1,z-L2,z-W/2);wall(wx,wx+1,z+W/2,z+L2)}else wall(wx,wx+1,z-L2,z+L2)}else{const wz=dir==='S'?z+RH:z-RH-1;if(open){wall(x-L2,x-W/2,wz,wz+1);wall(x+W/2,x+L2,wz,wz+1)}else wall(x-L2,x+L2,wz,wz+1)}};
  side('E',isC(k,key(i+1,j)));side('W',isC(k,key(i-1,j)));side('S',isC(k,key(i,j+1)));side('N',isC(k,key(i,j-1)));
  if(isC(k,key(i+1,j))){wall(x+RH+1,x+C-RH-1,z-W/2-1,z-W/2);wall(x+RH+1,x+C-RH-1,z+W/2,z+W/2+1)}if(isC(k,key(i,j+1))){wall(x-W/2-1,x-W/2,z+RH+1,z+C-RH-1);wall(x+W/2,x+W/2+1,z+RH+1,z+C-RH-1)}
  for(const[a,b]of[[-1,-1],[1,1]])box(.4,.4,.4,EM(c[2]),x+a*(RH-.2),3,z+b*(RH-.2),DGRP);
  for(let p=0;p<3;p++){const px=x+rnd(-4,4),pz=z+rnd(-4,4);if(d.th==='cueva'||d.th==='mina')box(rnd(.6,1.4),rnd(.4,1.2),rnd(.6,1.4),M(0x5a4a3a),px,.4,pz,DGRP);else if(d.th==='hielo')box(.5,rnd(1,2.5),.5,M(0x9fd8ff,{emissive:0x2a6a9a,emissiveIntensity:.6}),px,1,pz,DGRP);else if(d.th==='culto')box(.3,.05,2,EM(0xff2a1a),px,.03,pz,DGRP);else box(1.8,.8,.9,M(0x77737f),px,.4,pz,DGRP)}
  const dp=dpt[k];if(k==='0,0'){const ex=box(2.6,3.4,.4,EM(0x58b6ff),x,1.7,z-RH+.3,DGRP);DINT.push({x,z:z-RH+1.6,r:3,lab:'Salir de la mazmorra',fn:exitDg})}
  else if(k===far){const b=spawnE(d.boss,d.t,x,z,{dg:1,dgBoss:1,hx:x,hz:z});b.room=k;spawnE(pick(d.en),d.t,x+3,z+2,{dg:1})}
  else{const n=Math.random()<.2?0:1+(dp>3?1:0)+(Math.random()<.3?1:0);for(let e=0;e<n;e++)spawnE(pick(d.en),d.t,x+rnd(-4,4),z+rnd(-4,4),{dg:1});
   const deg=[[1,0],[-1,0],[0,1],[0,-1]].filter(([a,b])=>isC(k,key(i+a,j+b))).length;if(deg===1||Math.random()<.15)dgChest(x+rnd(-3,3),z+rnd(-3,3),d.t)}}
 const[sx,sz]=[cx(0),cz(0)];P.x=sx;P.z=sz+1;P.y=0;P.face=0;P.yaw=Math.PI;V.zone='';zoneBanner(d.n,d.d);L('Entras en '+d.n+'.');save()}
function dgChest(x,z,t,boss){const g=new THREE.Group();g.position.set(x,0,z);box(1,.6,.65,M(0x6b4423),0,.3,0,g);box(1.04,.22,.7,M(0xd9a520,{metalness:.5}),0,.7,0,g);DGRP.add(g);const it={x,z,r:2.6,lab:'Abrir el cofre',fn:()=>{g.visible=false;DINT.splice(DINT.indexOf(it),1);
 const s=fx({oro:R(15)+t*12,pot:Math.random()<.4?1:0});L('Cofre: '+s,'gold');if(boss||Math.random()<.45){const g2=lootGear(t+(boss?1:0));G.inv.push(g2);L('Encuentras: '+g2.n,'good')}}};DINT.push(it)}
function dgBossDown(e){const d=inDg;if(!d)return;G.clr[d.id]=G.day;L(`¡Has derrotado a ${e.name}! ${d.n} queda en silencio.`,'gold');zoneBanner('¡Victoria!',e.name+' ha caído');
 for(const id of active()){const st=stg(id);if(!st||st.dg!==d.id)continue;if(st.t==='clear'){if(st.fx)fx(st.fx);advance(id)}else if(st.t==='item')giveItem(st.item)}
 dgChest(e.x+1.5,e.z,d.t,1);const ex=box(2.6,3.4,.4,EM(0x58b6ff),e.x,1.7,e.z-3,DGRP);DINT.push({x:e.x,z:e.z-2,r:3,lab:'Salir de la mazmorra',fn:exitDg})}
function exitDg(){if(!inDg)return;const d=inDg;EN.filter(e=>e.dg).forEach(removeE);scene.remove(DGRP);DGRP=null;BOX=[];DINT=[];inDg=null;P.x=d.x;P.z=d.z+4;P.y=gH(P.x,P.z);P.face=0;P.yaw=Math.PI;V.zone='';L('Sales a la superficie.');save()}
/* ================= ENTRADA ================= */
const keys={},joy={x:0,y:0,id:null,ox:0,oy:0},look={id:null,lx:0,ly:0};let camD=8.5,pitch=.4;
const kmove=()=>keys.KeyW||keys.KeyA||keys.KeyS||keys.KeyD;
function moveDir(){const fx=-Math.sin(P.yaw),fz=-Math.cos(P.yaw),rx=Math.cos(P.yaw),rz=-Math.sin(P.yaw);const mx=joy.x+(keys.KeyD?1:0)-(keys.KeyA?1:0),mz=joy.y+(keys.KeyS?1:0)-(keys.KeyW?1:0);return Math.atan2(rx*mx-fx*mz,rz*mx-fz*mz)}
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;keys[e.code]=1;if(e.code==='Space'){jump();e.preventDefault()}if(e.code==='KeyJ')attack();if(e.code==='KeyK')skill();if(e.code==='KeyL'||e.code==='ShiftLeft')roll();if(e.code==='KeyH')potion();if(e.code==='KeyE'&&V.near&&!V.panel)V.near.fn();if(e.code==='KeyM'&&G&&!V.panel)openP('mapa');if(e.code==='Escape'&&V.panel&&canClose())closeP()});
addEventListener('keyup',e=>keys[e.code]=0);
cv.addEventListener('pointerdown',e=>{if(V.panel)return;cv.setPointerCapture(e.pointerId);
 if(e.pointerType!=='mouse'&&e.clientX<innerWidth*.45&&e.clientY>innerHeight*.35&&joy.id===null){joy.id=e.pointerId;joy.ox=e.clientX;joy.oy=e.clientY;const j=$('joy');j.style.display='block';j.style.left=e.clientX+'px';j.style.top=e.clientY+'px'}
 else if(look.id===null){look.id=e.pointerId;look.lx=e.clientX;look.ly=e.clientY}});
cv.addEventListener('pointermove',e=>{if(e.pointerId===joy.id){let dx=e.clientX-joy.ox,dy=e.clientY-joy.oy;const l=Math.hypot(dx,dy);if(l>55){dx*=55/l;dy*=55/l}joy.x=dx/55;joy.y=dy/55;$('knob').style.transform=`translate(${dx}px,${dy}px)`}
 if(e.pointerId===look.id){P.yaw-=(e.clientX-look.lx)*.006;pitch=cl(pitch+(e.clientY-look.ly)*.004,.08,1.15);look.lx=e.clientX;look.ly=e.clientY}});
const up=e=>{if(e.pointerId===joy.id){joy.id=null;joy.x=joy.y=0;$('joy').style.display='none';$('knob').style.transform=''}if(e.pointerId===look.id)look.id=null};
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);cv.addEventListener('wheel',e=>{camD=cl(camD+e.deltaY*.01,4,18)},{passive:true});
document.querySelectorAll('#btns button').forEach(b=>b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();({atk:attack,skill,pot:potion,jump,roll})[b.dataset.k]()}));
$('inter').addEventListener('click',()=>V.near&&V.near.fn());$('bmap').addEventListener('click',()=>G&&openP('mapa'));$('bjour').addEventListener('click',()=>G&&openP('diario'));$('bsheet').addEventListener('click',()=>G&&openP('ficha'));
/* ================= DIÁLOGO ================= */
function talkTo(n){V.dlg={n,txt:greet(n),opts:null};G.disp[n.id]=G.disp[n.id]||0;if(G.dday[n.id]!==G.day){G.dday[n.id]=G.day;G.disp[n.id]++}openP('dlg')}
function greet(n){if(!n.d.gen)return pick(n.d.hola);const r=n.d.role,h=hour(),t=h<12?'Buenos días':h<20?'Buenas tardes':'Buenas noches';return`${t}. `+pick(D.GEN[r]||D.GEN.aldeano)}
function newsFor(n){if(n.d.news&&Math.random()<.6)return pick(n.d.news);const k=n.s.k;const ok=D.NEWS.filter(x=>(!x.k||x.k===k)&&(!x.req||G.f[x.req])&&(!x.not||!G.f[x.not]));return pick(ok).t}
function bio(n){if(!n.d.gen)return n.d.bio;const r=D.ROLE_N[n.d.role]||'Vecino';return`Soy ${n.d.n}, ${r.toLowerCase()} de ${n.s.n}. ${pick(['Nací aquí y aquí moriré, si los dioses quieren.','Llegué hace unos años buscando trabajo.','Mi familia lleva tres generaciones en este lugar.','No hay mucho que contar. Trabajo, como y duermo.'])}`}
function dlgOpts(n){const o=[];
 for(const id of active()){const st=stg(id);if(!st||st.npc!==n.id)continue;
  if(st.t==='talk')o.push({l:'» '+st.opt,q:1,fn:()=>{V.dlg.txt=st.say;if(st.fx)fx(st.fx);advance(id);V.dlg.opts=null}});
  if(st.t==='deliver'&&hasItem(st.item))o.push({l:'» '+st.opt,q:1,fn:()=>{V.dlg.txt=st.say;if(!st.keep)takeItem(st.item);if(st.fx)fx(st.fx);advance(id);V.dlg.opts=null}});
  if(st.t==='choice'){const qs=G.qs[id];qs.fail=qs.fail||[];o.push({l:'» '+st.opt,q:1,fn:()=>{V.dlg.txt=st.say;V.dlg.opts=st.ch.map((c,ci)=>[c,ci]).filter(([c,ci])=>(!c.req||G.f[c.req]||hasItem(c.req))&&!qs.fail.includes(ci)).map(([c,ci])=>({l:c.l+(c.chk?` [${SN[c.chk]} CD ${c.dc}]`:'')+(c.cost?` [${c.cost} oro]`:''),fn:()=>{
   if(c.cost){if(G.oro<c.cost){V.dlg.txt='No tienes suficiente oro.';return}G.oro-=c.cost}
   if(c.chk){const ok=chk(c.chk,c.dc),res=ok?c.ok:c.ko;V.dlg.txt=res.say;if(res.fx)fx(res.fx);if(ok||res.adv){if(c.end)complete(id);else advance(id,res.next)}else qs.fail.push(ci)}
   else{V.dlg.txt=c.say;if(c.fx)fx(c.fx);if(c.end)complete(id);else advance(id,c.next)}V.dlg.opts=null}}))}})}}
 for(const[id,q]of Object.entries(D.QUESTS))if(q.start&&q.start.npc===n.id&&!G.qs[id]&&reqOk(q))o.push({l:'» '+q.start.opt,q:1,fn:()=>{V.dlg.txt=q.start.say;if(q.start.fx)fx(q.start.fx);startQ(id);V.dlg.opts=null}});
 o.push({l:'¿Quién eres?',fn:()=>{V.dlg.txt=bio(n)}});o.push({l:'¿Qué se cuenta por aquí?',fn:()=>{V.dlg.txt=newsFor(n)}});
 if(n.d.rad)o.push({l:'¿Hay trabajo para mí?',fn:()=>{const q=genRad(n.s.id);V.dlg.txt=`${q.d} ¿Te interesa? (${q.rw.oro} oro)`;V.dlg.opts=[{l:'Acepto',fn:()=>{G.rad[q.id]=q;if(q.item)giveItem(q.item,'Carta sellada');startQ(q.id);V.dlg.txt='Bien. Vuelve vivo.';V.dlg.opts=null}},{l:'Ahora no',fn:()=>{V.dlg.opts=null;V.dlg.txt='Como quieras.'}}]}});
 if(n.d.shop)o.push({l:'Quiero comerciar',fn:()=>{openP('tienda',n.d.shop)}});
 if(n.d.role==='tabernero')o.push({l:'Quiero una cama (10 oro)',fn:()=>{V.dlg.txt=rest()}});
 o.push({l:'Adiós',fn:()=>closeP()});return o}
function rest(){if(G.oro<10)return'No te alcanza, amigo.';G.oro-=10;const h=hour();G.time+=((24-h+7)%24||24)*60;G.day=Math.floor(G.time/1440)+1;G.hp=mxHp();G.mp=mxMp();G.sta=mxSt();L(`Duermes y despiertas descansado. Día ${G.day}, ${clock()}.`,'good');return'Que descanses. (Despiertas a las 07:00, como nuevo).'}
/* ================= PANELES ================= */
const canClose=()=>V.panel&&!['crear','muerte','nivel'].includes(V.panel.n);
function openP(n,a){V.panel={n,a};V.conf=0;rP()}
function closeP(){V.panel=null;V.dlg=null;$('panel').hidden=true;save()}
const card=(h,b,f='')=>`<div class="card"><h3>${h}</h3><div class="sm">${b}</div>${f?`<div class="row" style="margin-top:8px">${f}</div>`:''}</div>`;
const ftag=f=>`<span class="tag" style="background:${D.FACTIONS[f].c}">${D.FACTIONS[f].n}</span>`;
const DESC={taberna:'Risas, humo de leña y olor a estofado.',palacio:'Tapices, guardias y susurros de corte.',herreria:'El yunque resuena y el aire quema.',tienda:'Estantes llenos de frascos y hierbas secas.',templo:'Velas encendidas y un silencio cálido.',cuartel:'Armas en los muros y soldados jugando a los dados.',gremio:'Trofeos de caza y mercenarios afilando hojas.',colegio:'Libros que flotan y olor a ozono.',salon:'Mapas del pueblo y cuentas por pagar.',molino:'El crujir de las aspas y harina en el aire.'};
function qLine(id){const q=Q(id),s=G.qs[id],st=stg(id);return card((G.track===id?'◆ ':'')+esc(q.n),`${q.f?ftag(q.f)+' ':''}${q.k==='main'?'<span class="tag" style="background:#ffd56a">Principal</span> ':''}${esc(st.o)}${st.t==='kill'&&st.n>1?` (${s.p}/${st.n})`:''}`,G.track===id?'':`<button class="btn" data-a="track" data-v="${id}">Seguir</button>`)}
function body(){const p=V.panel,n=p.n,x=`<button class="btn x" data-a="close">Cerrar</button>`;
 if(n==='crear'){const s=V.sel,r=D.RACES[s.r],c=D.CLASSES[s.c],o=D.ORIGINS[s.o],st={};for(const k of ST)st[k]=2+(r.b[k]||0)+(c.b[k]||0)+(o.b[k]||0);
  return`<h2>Crónicas de las Tres Coronas</h2><p class="sm mut">${D.LORE}</p><h3>Nombre</h3><input type="text" id="nmi" maxlength="22" placeholder="Tu nombre" value="${esc(s.name)}">
  <h3 style="margin-top:12px">Raza</h3><div class="grid pick">${Object.keys(D.RACES).map(k=>`<button class="btn ${s.r===k?'on':''}" data-a="race" data-v="${k}"><b>${D.RACES[k].n}</b><br><span class="sm mut">${D.RACES[k].d}</span></button>`).join('')}</div>
  <h3 style="margin-top:12px">Clase</h3><div class="grid pick">${Object.keys(D.CLASSES).map(k=>`<button class="btn ${s.c===k?'on':''}" data-a="cls" data-v="${k}"><b>${D.CLASSES[k].n}</b><br><span class="sm mut">${D.CLASSES[k].sn}: ${D.CLASSES[k].sd}</span></button>`).join('')}</div>
  <h3 style="margin-top:12px">Origen</h3><div class="grid pick">${Object.keys(D.ORIGINS).map(k=>`<button class="btn ${s.o===k?'on':''}" data-a="org" data-v="${k}"><b>${D.ORIGINS[k].n}</b><br><span class="sm mut">${D.ORIGINS[k].d}</span></button>`).join('')}</div>
  <h3 style="margin-top:12px">Atributos</h3><div class="stats">${ST.map(k=>`<div>${SN[k]}<b>${st[k]}</b></div>`).join('')}</div>
  <button class="btn p" data-a="start" style="width:100%;margin-top:12px">Comenzar la aventura</button>`}
 if(n==='historia')return`<h2>${esc(V.story.t)}</h2><p>${V.story.b}</p><button class="btn p" data-a="close" style="width:100%">Continuar</button>`;
 if(n==='dlg'){const d=V.dlg,np=d.n,opts=d.opts||(d.opts=dlgOpts(np));d._o=opts;const where=np.d.route?'Viajero de los caminos':np.s.n;
  return`<h2>${esc(np.d.n)}</h2><div class="sm mut">${D.ROLE_N[np.d.role]||''} · ${D.RACES[np.d.r]?.n||''} · ${where} · Afecto ${G.disp[np.id]||0}</div><p class="say">«${esc(d.txt)}»</p><div class="opts">${opts.map((o,i)=>`<button class="btn ${o.q?'qo':''}" data-a="opt" data-v="${i}">${esc(o.l)}</button>`).join('')}</div>`}
 if(n==='edif'){const b=BBY[p.a],s=SBY[b.s],inside=NPC.filter(q=>q.inside===b.uid),kind=b.kind;
  return x+`<h2>${esc(b.label)}</h2><p class="sm mut">${s.n} · ${clock()} · ${DESC[kind]||''}</p>${inside.length?`<h3>Dentro</h3><div class="opts">${inside.map(q=>`<button class="btn" data-a="talk" data-v="${q.id}">Hablar con ${esc(q.d.n)} <span class="mut sm">(${D.ROLE_N[q.d.role]||''}${hour()>=23||hour()<6?', adormilado':''})</span></button>`).join('')}</div>`:'<p class="mut">No hay nadie a la vista ahora mismo.</p>'}
  ${kind==='taberna'?card('Habitación','Duerme hasta las 07:00 y recupera fuerzas.',`<button class="btn p" data-a="rest">Alquilar cama (10 oro)</button>`):''}
  ${kind==='herreria'||kind==='tienda'?card('Comercio','Compra y vende con el dueño del local.',`<button class="btn p" data-a="shop" data-v="${kind}">Comerciar</button>`):''}
  ${kind==='templo'?card('Bendición','Los sacerdotes curan tus heridas por un donativo.',`<button class="btn p" data-a="bless">Donar 15 oro</button>`):''}`}
 if(n==='tienda'){const k=p.a,tier=cl(Math.ceil(G.lv/3),1,5),sel=G.inv.filter(i=>i.k!=='quest');
  const stock=k==='herreria'?[0,1].flatMap(o=>[mkGearFixed('arma',tier-1+o),mkGearFixed('armadura',tier-1+o)]):[];V.stock=stock;
  return x+`<h2>${k==='herreria'?'Herrería':'Botica'}</h2><p class="sm">Tienes <b>${G.oro}</b> de oro.</p>
  ${card('Comprar',(k==='tienda'?`<div class="row"><span>Poción de salud · tienes ${G.pot}</span><button class="btn" data-a="buy" data-v="pot">15 oro</button></div><div class="row" style="margin-top:6px"><span>Poción de maná · tienes ${G.potm}</span><button class="btn" data-a="buy" data-v="potm">18 oro</button></div>`:stock.map((it,i)=>`<div class="row" style="margin-top:6px"><span>${it.n} <b>+${it.v}</b> <span class="mut">(${it.k})</span></span><button class="btn" data-a="buy" data-v="${i}">${it.val} oro</button></div>`).join('')))}
  ${card('Vender',sel.length?sel.map(it=>`<div class="row" style="margin-top:6px"><span>${it.n} +${it.v}</span><button class="btn" data-a="sell" data-v="${it.id}">${Math.round(it.val/2)} oro</button></div>`).join(''):'<span class="mut">No tienes nada que vender.</span>')}`}
 if(n==='tablon'){const s=SBY[p.a];if(!G.board[s.id]||G.board[s.id].day!==G.day)G.board[s.id]={day:G.day,o:[genRad(s.id),genRad(s.id),genRad(s.id)]};const o=G.board[s.id].o;
  return x+`<h2>Tablón de ${s.n}</h2><p class="sm mut">Encargos nuevos cada día. Llevas ${Object.keys(G.rad).length}/4 encargos.</p>${o.map((q,i)=>q.taken?'':card(esc(q.n),esc(q.d)+`<br>Recompensa: ${q.rw.oro} oro · ${q.rw.xp} XP`,`<button class="btn p" data-a="takerad" data-v="${i}">Aceptar</button>`)).join('')}`}
 if(n==='diario'){const ac=active(),dn=Object.keys(G.qs).filter(id=>G.qs[id].done&&Q(id));
  return x+`<h2>Diario</h2>${ac.length?ac.map(qLine).join(''):'<p class="mut">No tienes misiones activas.</p>'}${dn.length?`<h3 style="margin-top:14px">Completadas</h3><p class="sm mut">${dn.map(id=>esc(Q(id).n)).join(' · ')}</p>`:''}<h3 style="margin-top:14px">Historia</h3><p class="sm mut">${D.LORE}</p>`}
 if(n==='mapa')return x+`<h2>Mapa de los reinos</h2><p class="sm mut">Toca un lugar descubierto para viajar rápido (pasa el tiempo).</p><canvas id="bigmap" width="560" height="560" style="width:100%;border-radius:10px;touch-action:none"></canvas><div class="opts" style="margin-top:8px">${SETS.filter(s=>G.disc[s.id]).map(s=>`<button class="btn" data-a="travel" data-v="${s.id}">Viajar a ${s.n} <span class="mut sm">(${D.KINGDOMS[s.k]})</span></button>`).join('')}</div>`;
 if(n==='nivel')return`<h2>¡Nivel ${G.lv}!</h2><p>Elige un atributo para mejorar (${G.pts} punto${G.pts>1?'s':''}).</p><div class="grid">${ST.map(k=>`<button class="btn p" data-a="stat" data-v="${k}">${SN[k]} ${G.s[k]} → ${G.s[k]+1}</button>`).join('')}</div>`;
 if(n==='muerte')return`<h2>Has caído</h2><p>Unos viajeros te encuentran y te llevan al asentamiento más cercano que conoces. Pierdes el 20 % de tu oro (${Math.round(G.oro*.2)}).</p><button class="btn p" data-a="revive" style="width:100%">Despertar</button>`;
 if(n==='ficha'){const c=CL();return x+`<h2>${esc(G.name)}</h2><p class="sm">${D.RACES[G.r].n} ${c.n} · ${D.ORIGINS[G.o].n} · Nivel ${G.lv} · Día ${G.day}, ${clock()} · Honor: <b>${G.al>=3?'Honorable':G.al<=-3?'Infame':'Neutral'}</b></p>
  <div class="stats">${ST.map(k=>`<div>${SN[k]}<b>${G.s[k]}</b></div>`).join('')}</div>
  <p class="sm">Daño ${G.w.v+main()}+d6 · Defensa ${defP()} · Aguante ${mxSt()} · Habilidad <b>${c.sn}</b> (${c.cost} PM)</p>
  ${card('Equipo',`Arma: <b>${G.w.n}</b> (+${G.w.v})<br>Armadura: <b>${G.a.n}</b> (+${G.a.v})<br>Pociones: ${G.pot} de salud · ${G.potm} de maná`)}
  ${card('Inventario',G.inv.length?G.inv.map(it=>`<div class="row" style="margin-top:6px"><span>${esc(it.n)}${it.v!=null?` <b>+${it.v}</b>`:''} <span class="mut">${it.k==='quest'?'(misión)':it.k}</span></span>${it.k!=='quest'?`<button class="btn" data-a="equip" data-v="${it.id}">Equipar</button>`:''}</div>`).join(''):'Vacío.')}
  ${card('Facciones',Object.keys(D.FACTIONS).map(k=>`<div class="row"><span>${D.FACTIONS[k].n}${G.mem[k]?' · <b class="good">miembro</b>':''}</span><b>${G.rep[k]||0}</b></div>`).join(''))}
  ${card('Esperar','Deja pasar el tiempo (no funciona con enemigos cerca).',`<button class="btn" data-a="wait" data-v="1">1 hora</button><button class="btn" data-a="wait" data-v="4">4 horas</button>`)}
  ${card('Bitácora',V.log.slice(0,10).map(l=>`<div class="${l.c}">${esc(l.t)}</div>`).join('')||'Vacía.')}
  <div class="row" style="margin-top:12px"><button class="btn" data-a="reset">${V.conf?'Pulsa otra vez para borrar la partida':'Nueva partida'}</button></div>`}}
function mkGearFixed(k,t){const g=mkGear(t,k,0);return g}
function rP(){$('panel').hidden=false;$('sheet').innerHTML=body();$('sheet').scrollTop=0;if(V.panel.n==='mapa')drawBig()}
const A={close:()=>closeP(),race:v=>V.sel.r=v,cls:v=>V.sel.c=v,org:v=>V.sel.o=v,
 start:()=>{const r=D.RACES[V.sel.r],c=D.CLASSES[V.sel.c],o=D.ORIGINS[V.sel.o],s={};for(const k of ST)s[k]=2+(r.b[k]||0)+(c.b[k]||0)+(o.b[k]||0);const rep={};for(const k in D.FACTIONS)rep[k]=0;for(const src of[r.rep||{},o.rep||{}])for(const k in src)rep[k]+=src[k];
  G={v:1,name:V.sel.name.trim()||'Viajero',r:V.sel.r,c:V.sel.c,o:V.sel.o,s,lv:1,xp:0,pts:0,oro:o.oro,pot:3+(o.pot||0),potm:1,inv:[],rep,mem:{},al:0,qs:{},rad:{},track:null,f:{},disc:{robledo:1},day:1,time:7*60+15,disp:{},dday:{},board:{},clr:{},x:0,z:0};
  G.w=mkGear(0,'arma');G.a=mkGear(o.arm?1:0,'armadura');G.hp=mxHp();G.mp=mxMp();G.sta=mxSt();buildPlayer();const s0=SBY.robledo;P.x=s0.x+4;P.z=s0.z-14;P.y=gH(P.x,P.z);P.yaw=Math.PI;
  startQ('main1');V.story={t:'Robledo, al amanecer',b:'El humo todavía sube de la casa de los Ferrán. Llegaste anoche, justo cuando una sombra alada cruzaba el cielo escupiendo fuego. Ahora los vecinos te miran con desconfianza y esperanza a la vez. La alcaldesa Marta está en la plaza. Quizá deberías hablar con ella.'};openP('historia')},
 opt:i=>{const o=V.dlg._o[+i];o.fn()},talk:id=>talkTo(NBY[id]),rest:()=>{L(rest())},
 shop:k=>openP('tienda',k),bless:()=>{if(G.oro<15)return L('Oro insuficiente.','bad');G.oro-=15;G.hp=mxHp();fx({rep:{alba:1}});L('Los sacerdotes te bendicen. Tus heridas sanan.','good')},
 buy:v=>{if(v==='pot'||v==='potm'){const c=v==='pot'?15:18;if(G.oro<c)return L('Oro insuficiente.','bad');G.oro-=c;G[v]++;return}const it=V.stock[+v];if(G.oro<it.val)return L('Oro insuficiente.','bad');G.oro-=it.val;G.inv.push(it);L('Compras: '+it.n,'good')},
 sell:id=>{const i=G.inv.findIndex(x=>x.id===id);if(i<0)return;const it=G.inv.splice(i,1)[0];G.oro+=Math.round(it.val/2);L('Vendes: '+it.n)},
 equip:id=>{const i=G.inv.findIndex(x=>x.id===id);if(i<0)return;const it=G.inv[i];if(it.k==='arma'){G.inv[i]=G.w;G.w=it}else{G.inv[i]=G.a;G.a=it;P.mat.color.setHex(it.col)}L('Equipas: '+it.n,'good')},
 takerad:i=>{const o=G.board[V.panel.a].o[+i];if(Object.keys(G.rad).length>=4)return L('Ya llevas 4 encargos.','bad');o.taken=1;const q={...o};G.rad[q.id]=q;if(q.item)giveItem(q.item,'Carta sellada');startQ(q.id)},
 track:id=>{G.track=id},travel:id=>travelTo(id),
 stat:k=>{G.pts--;G.s[k]++;G.hp=mxHp();G.mp=mxMp();if(!G.pts)closeP()},
 wait:h=>{if(P.calm<5)return L('No puedes esperar con enemigos cerca.','bad');G.time+=h*60;G.day=Math.floor(G.time/1440)+1;L(`Esperas ${h} hora(s). Son las ${clock()}.`)},
 revive:()=>{const l=Math.round(G.oro*.2);G.oro-=l;G.hp=Math.ceil(mxHp()/2);G.mp=Math.ceil(mxMp()/2);P.dead=false;if(inDg)exitDg();const s=SETS.filter(s=>G.disc[s.id]).sort((a,b)=>dist(a.x,a.z,P.x,P.z)-dist(b.x,b.z,P.x,P.z))[0]||SBY.robledo;P.x=s.x+4;P.z=s.z+8;P.y=gH(P.x,P.z);for(const e of EN)e.ag=0;closeP();L(`Despiertas en ${s.n}. Pierdes ${l} de oro.`,'bad')},
 reset:()=>{if(!V.conf){V.conf=1;return}try{localStorage.removeItem(KEY)}catch(e){}location.reload()}};
function travelTo(id){if(P.calm<5)return L('No puedes viajar con enemigos cerca.','bad');if(inDg)return L('Sal primero de la mazmorra.','bad');const s=SBY[id],h=Math.max(1,Math.round(dist(P.x,P.z,s.x,s.z)/45));G.time+=h*60;G.day=Math.floor(G.time/1440)+1;P.x=s.x+4;P.z=s.z+10;P.y=gH(P.x,P.z);closeP();L(`Viajas a ${s.n}. El camino dura ${h} hora(s).`,'good')}
$('sheet').addEventListener('input',e=>{if(e.target.id==='nmi')V.sel.name=e.target.value});
$('sheet').addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b||b.disabled)return;const a=b.dataset.a;A[a](b.dataset.v);if(V.panel&&!['close','travel','revive'].includes(a)&&!(a==='stat'&&!G.pts)&&!(a==='opt'&&!V.panel)&&!(a==='talk'))rP();else if(a==='talk'&&V.panel)rP()});
$('panel').addEventListener('click',e=>{if(e.target.id==='panel'&&canClose())closeP()});
function zoneBanner(t,s){const z=$('zone');z.innerHTML=`${esc(t)}<small>${esc(s)}</small>`;z.style.opacity=1;clearTimeout(zoneBanner.t);zoneBanner.t=setTimeout(()=>z.style.opacity=0,3000)}
/* ================= MAPAS ================= */
const MAPIMG=document.createElement('canvas');MAPIMG.width=MAPIMG.height=200;{const g=MAPIMG.getContext('2d');for(let y=0;y<200;y++)for(let x=0;x<200;x++){const wx=x*4-400,wz=y*4-400,h=gH(wx,wz);g.fillStyle=h<WL?'#2f6fa8':'#'+gcol(wx,wz,h,0).getHexString();g.fillRect(x,y,1,1)}}
function drawBig(){const c=$('bigmap');if(!c)return;const g=c.getContext('2d'),W=560,k=W/800,X=x=>(x+400)*k,Y=z=>(z+400)*k;g.imageSmoothingEnabled=false;g.drawImage(MAPIMG,0,0,W,W);
 g.font='bold 13px Cinzel, serif';g.textAlign='center';for(const s of SETS){const d=G.disc[s.id];g.fillStyle=d?'#ffe2a8':'rgba(255,255,255,.35)';g.beginPath();g.arc(X(s.x),Y(s.z),s.ty==='ciudad'?7:5,0,7);g.fill();g.strokeStyle='#1a0d05';g.lineWidth=3;const t=d?s.n:'?';g.strokeText(t,X(s.x),Y(s.z)-11);g.fillText(t,X(s.x),Y(s.z)-11)}
 for(const d of D.DUNGEONS)if(G.disc[d.id]){g.fillStyle=G.clr[d.id]?'#7fd09c':'#ff8a92';g.fillRect(X(d.x)-4,Y(d.z)-4,8,8)}
 const t=G.track&&qTarget(G.track);if(t){g.fillStyle='#ffd56a';g.beginPath();g.arc(X(t[0]),Y(t[1]),7,0,7);g.fill();g.strokeStyle='#000';g.lineWidth=2;g.stroke()}
 const px=inDg?inDg.x:P.x,pz=inDg?inDg.z:P.z;g.save();g.translate(X(px),Y(pz));g.rotate(-P.face+Math.PI);g.fillStyle='#fff';g.beginPath();g.moveTo(0,-9);g.lineTo(6,6);g.lineTo(-6,6);g.fill();g.restore();
 c.onclick=e=>{const r=c.getBoundingClientRect(),mx=(e.clientX-r.left)/r.width*800-400,mz=(e.clientY-r.top)/r.height*800-400,s=SETS.find(s=>G.disc[s.id]&&dist(mx,mz,s.x,s.z)<20);if(s)travelTo(s.id)}}
const mini=$('mini'),mg=mini.getContext('2d');
function drawMini(){const W=110,h=W/2,sc=1.6;mg.clearRect(0,0,W,W);mg.save();mg.beginPath();mg.arc(h,h,h,0,7);mg.clip();
 if(inDg){mg.fillStyle='#120c16';mg.fillRect(0,0,W,W);mg.fillStyle='#4a3e3a';for(const b of BOX){mg.fillRect(h+(b[0]-P.x)/.5,h+(b[2]-P.z)/.5,(b[1]-b[0])/.5,(b[3]-b[2])/.5)}}
 else{const ix=(P.x+400)/4,iz=(P.z+400)/4,span=W*sc/4;mg.imageSmoothingEnabled=false;mg.drawImage(MAPIMG,ix-span/2,iz-span/2,span,span,0,0,W,W)}
 const s2=inDg?.5:sc,dot=(wx,wz,c,r)=>{const x=h+(wx-P.x)/s2,y=h+(wz-P.z)/s2;if(Math.hypot(x-h,y-h)>h-2)return;mg.fillStyle=c;mg.beginPath();mg.arc(x,y,r,0,7);mg.fill()};
 for(const e of EN)if(!e.dead)dot(e.x,e.z,e.o.passive?'#e8d8a8':e.boss?'#ff2a3a':'#ff8a92',e.boss?3.5:2);for(const n of NPC)if(n.mesh.visible)dot(n.x,n.z,'#9fd0ff',1.6);
 const t=G.track&&qTarget(G.track);if(t&&!inDg){const x=h+(t[0]-P.x)/sc,y=h+(t[1]-P.z)/sc,a=Math.atan2(y-h,x-h),r=Math.min(Math.hypot(x-h,y-h),h-6);mg.fillStyle='#ffd56a';mg.beginPath();mg.arc(h+Math.cos(a)*r,h+Math.sin(a)*r,4,0,7);mg.fill()}
 mg.restore();mg.save();mg.translate(h,h);mg.rotate(-P.face+Math.PI);mg.fillStyle='#fff';mg.beginPath();mg.moveTo(0,-7);mg.lineTo(5,5);mg.lineTo(-5,5);mg.fill();mg.restore()}
function compass(){const fwd=P.yaw+Math.PI,mk=[],wrap=a=>{while(a>Math.PI)a-=Math.PI*2;while(a<-Math.PI)a+=Math.PI*2;return a};const add=(a,html)=>{const r=wrap(fwd-a);if(Math.abs(r)<Math.PI/2)mk.push(`<span style="left:${50+r/(Math.PI/2)*50}%">${html}</span>`)};
 [['N',Math.PI],['E',Math.PI/2],['S',0],['O',-Math.PI/2]].forEach(([t,a])=>add(a,`<b>${t}</b>`));
 if(!inDg){for(const s of SETS)if(G.disc[s.id]&&dist(P.x,P.z,s.x,s.z)<260&&dist(P.x,P.z,s.x,s.z)>s.r)add(Math.atan2(s.x-P.x,s.z-P.z),`<i class="cs"></i>`);const t=G.track&&qTarget(G.track);if(t)add(Math.atan2(t[0]-P.x,t[1]-P.z),'<i class="cq"></i>')}
 $('comp').innerHTML=mk.join('')}
/* ================= BUCLE ================= */
let last=performance.now(),fr=0,saveT=0,secT=0;const v3=new THREE.Vector3(),skyD=new THREE.Color(0x8ec5ff),skyN=new THREE.Color(0x0b0e26),skyS=new THREE.Color(0xff9a5a),sky=new THREE.Color();
function env(){if(inDg){scene.background=new THREE.Color(0x050308);scene.fog.color.setHex(0x050308);scene.fog.near=6;scene.fog.far=46;sun.intensity=0;hemi.intensity=.75;torch.intensity=5;parts.visible=false;return}
 scene.fog.near=80;scene.fog.far=330;const h=G?G.time/60%24:9,a=(h-6)/24*Math.PI*2,sh=Math.sin(a),dl=cl(sh*1.7+.25,0,1);sun.position.set(P.x+Math.cos(a)*90,P.y+Math.max(sh,.12)*110,P.z+40);sun.target.position.set(P.x,P.y,P.z);
 sky.copy(skyN).lerp(skyD,dl);if(sh>-.15&&sh<.3)sky.lerp(skyS,(1-Math.abs(sh-.07)/.22)*.4);scene.background=sky;scene.fog.color.copy(sky);sun.intensity=.15+dl*2.2;hemi.intensity=.4+dl*.85;torch.intensity=dl<.35?1.3:0;
 WIN.emissiveIntensity=LAMP.emissiveIntensity=dl<.45?1.6:.1;const b=biome(P.x,P.z);parts.visible=b==='nieve'||b==='ceniza';pmat.color.setHex(b==='ceniza'?0x8a8078:0xffffff)}
function tick(now){requestAnimationFrame(tick);const dt=Math.min(.05,(now-last)/1000);last=now;fr++;
 if(G&&P.mesh&&!V.panel&&!P.dead){G.time+=dt;G.day=Math.floor(G.time/1440)+1;const h=hour();
  const l=Math.hypot(joy.x+(keys.KeyD?1:0)-(keys.KeyA?1:0),joy.y+(keys.KeyS?1:0)-(keys.KeyW?1:0));
  if(P.roll>0){P.roll-=dt;let nx=P.x+P.rdx*15*dt,nz=P.z+P.rdz*15*dt;[nx,nz]=collide(nx,nz,.5);if(inDg||gH(nx,nz)>WL-1){P.x=nx;P.z=nz}P.walk+=dt*16}
  else if(l>.08){const a=moveDir(),sp=7.2*Math.min(1,l);let nx=P.x+Math.sin(a)*sp*dt,nz=P.z+Math.cos(a)*sp*dt;if(!inDg){nx=cl(nx,-370,370);nz=cl(nz,-370,370)}[nx,nz]=collide(nx,nz,.5);if(inDg||gH(nx,nz)>WL-1){P.x=nx;P.z=nz}
   let df=a-P.face;while(df>Math.PI)df-=Math.PI*2;while(df<-Math.PI)df+=Math.PI*2;if(P.atk<=0)P.face+=df*Math.min(1,dt*12);P.walk+=dt*11*Math.min(1,l)}else P.walk*=.85;
  P.vy-=22*dt;P.y+=P.vy*dt;const gh=inDg?0:Math.max(gH(P.x,P.z),WL-.6);if(P.y<=gh){P.y=gh;P.vy=0;P.ground=true}
  P.cd-=dt;P.scd-=dt;P.atk-=dt;P.calm+=dt;P.inv-=dt;G.sta=Math.min(mxSt(),G.sta+dt*(P.roll>0?0:22));
  if(P.calm>5){G.hp=Math.min(mxHp(),G.hp+dt*(1+G.lv*.3));G.mp=Math.min(mxMp(),G.mp+dt*.6)}
  for(const e of EN){
   if(e.dead){if(e.fall<1){e.fall+=dt*2;e.g.rotation.z=e.fall*1.5}else if(e.qid||e.dg)e.g.visible=false;continue}
   const ex=P.x-e.x,ez=P.z-e.z,d=Math.hypot(ex,ez);if(d>110){e.g.visible=d<170;continue}e.g.visible=true;
   const hd=dist(e.x,e.z,e.hx,e.hz),reach=1.3+e.s*.9;
   if(e.o.passive){if(d<12)e.flee=Math.max(e.flee||0,2)}else{if(d<(e.boss?18:13)&&hd<45)e.ag=1;if((hd>50&&!e.dg)||d>32){if(e.ag&&hd>50)e.hp=e.mx;e.ag=0}}
   let tx=e.tx,tz=e.tz,sp=e.k==='beast'?2:1.6;
   if(e.flee>0){e.flee-=dt;tx=e.x-ex;tz=e.z-ez;sp=7}else if(e.ag){tx=P.x;tz=P.z;sp=e.k==='beast'?5.6:e.k==='dragon'?4.2:4.4}else{e.wt-=dt;if(e.wt<=0){e.wt=2+R(4);e.tx=e.hx+rnd(-12,12);e.tz=e.hz+rnd(-12,12)}}
   const mx2=tx-e.x,mz2=tz-e.z,md=Math.hypot(mx2,mz2);
   if(e.wind>0){e.wind-=dt;e.flash=.05;if(e.wind<=0){if(d<reach+.7&&!P.dead)hitP(e);e.cd=e.boss?1.1:1.5}}
   else if(e.ag&&!e.o.passive&&d<reach){e.cd-=dt;e.g.rotation.y=Math.atan2(ex,ez);if(e.cd<=0){e.wind=e.boss?.55:.45;e.atkA=.5}}
   else{if(e.ag&&e.o.rng&&d>5&&d<20){e.rc=(e.rc||rnd(1,3))-dt;if(e.rc<=0){e.rc=e.boss?2.2:3.2;e.g.rotation.y=Math.atan2(ex,ez);e.atkA=.3;shoot(e.k==='dragon'||e.tag==='culto'?'efire':'arrow',{x:e.x,y:gH(e.x,e.z)+1.5*e.s,z:e.z},{x:P.x,y:P.y+1.2,z:P.z},R(e.dmg)+e.t,false,0,'e')}}
    if(md>1&&!(e.ag&&e.o.rng&&d<12&&d>5)){let nx=e.x+mx2/md*sp*dt,nz=e.z+mz2/md*sp*dt;[nx,nz]=collide(nx,nz,.3*e.s);if(e.dg||gH(nx,nz)>WL-.3){e.x=nx;e.z=nz}e.walk+=dt*sp*1.6;let df=Math.atan2(mx2,mz2)-e.g.rotation.y;while(df>Math.PI)df-=Math.PI*2;while(df<-Math.PI)df+=Math.PI*2;e.g.rotation.y+=df*Math.min(1,dt*8)}}
   if(d<.6+e.s*.5&&d>0){P.x=e.x+ex/d*(.6+e.s*.5);P.z=e.z+ez/d*(.6+e.s*.5)}
   e.atkA=(e.atkA||0)-dt;e.g.position.set(e.x,e.dg?0:gH(e.x,e.z),e.z);anim(e.g,e.walk,e.atkA>0?.3-e.atkA*.5:0);e.flash-=dt;e.mat.emissive.setHex(e.wind>0?0xaa5a10:e.flash>0?0xaa2020:0)}
  for(let i=PJ.length-1;i>=0;i--){const p=PJ[i];p.life-=dt;if(p.tg&&!p.tg.dead){v3.set(p.tg.x,(p.tg.dg?0:gH(p.tg.x,p.tg.z))+p.tg.s,p.tg.z).sub(p.m.position).normalize();p.d.lerp(v3,.15).normalize();p.m.lookAt(p.m.position.clone().add(p.d))}
   p.m.position.addScaledVector(p.d,dt*p.sp);const pos=p.m.position;let done=p.life<=0||pos.y<(inDg?0:gH(pos.x,pos.z));
   if(p.own==='p'){for(const e of EN)if(!e.dead&&dist(e.x,e.z,pos.x,pos.z)<.8+e.s*.5&&Math.abs((e.dg?0:gH(e.x,e.z))+e.s-pos.y)<2+e.s){hurtE(e,p.dmg,p.crit);if(p.splash){ring(e.x,e.z,0xff7a2a,p.splash);for(const o of EN)if(o!==e&&!o.dead&&dist(o.x,o.z,e.x,e.z)<p.splash)hurtE(o,Math.round(p.dmg*.6),false)}done=true;break}}
   else if(dist(P.x,P.z,pos.x,pos.z)<.9&&Math.abs(P.y+1-pos.y)<1.6){if(P.inv>0)floatT('esquivas',P.x,P.y+2.3,P.z,'#b7a9c9');else{G.hp-=p.dmg;P.calm=0;floatT('-'+p.dmg,P.x,P.y+2.3,P.z,'#ff6a74');shake=.2;if(G.hp<=0)die()}done=true}
   if(done){scene.remove(p.m);PJ.splice(i,1)}}
  secT+=dt;if(secT>.5){secT=0;if(!inDg){groupsUpdate();qGoto();for(const s of SETS)if(!G.disc[s.id]&&dist(P.x,P.z,s.x,s.z)<s.r+25){G.disc[s.id]=1;L('Descubres '+s.n+'. Ya puedes viajar aquí desde el mapa.','good')}for(const d of D.DUNGEONS)if(!G.disc[d.id]&&dist(P.x,P.z,d.x,d.z)<45){G.disc[d.id]=1;L('Descubres: '+d.n,'good')}}
   const s=!inDg&&setAt(P.x,P.z,10),zn=inDg?inDg.n:s?s.n:D.KINGDOMS[{pradera:'valdoria',bosque:'sylvaren',nieve:'norhelm',ceniza:'grakhar'}[biome(P.x,P.z)]];
   if(zn!==V.zone&&!inDg){V.zone=zn;zoneBanner(zn,s?D.KINGDOMS[s.k]+' · '+s.d.split('.')[0]:'Tierras salvajes')}}
  chatter(dt);if(G.pts>0&&!V.panel)openP('nivel');saveT+=dt;if(saveT>6){saveT=0;save()}
  let best=null,bd=99;if(!P.dead){const L2=inDg?DINT:INT;for(const it of L2){const d=dist(it.x,it.z,P.x,P.z);if(d<it.r&&d<bd){bd=d;best=it}}if(!inDg)for(const n of NPC){if(!n.mesh.visible)continue;const d=dist(n.x,n.z,P.x,P.z);if(d<3&&d<bd+1.5){bd=d;best={lab:'Hablar con '+n.d.n,fn:()=>talkTo(n),n}}}}
  if((best&&best.lab)!==V.nlab){V.nlab=best&&best.lab;$('inter').hidden=!best;if(best)$('inter').textContent=best.lab}V.near=best}
 if(G){const h=hour(),nearR=130;for(const n of NPC)npcUpdate(n,V.panel?0:dt,h,!inDg&&dist(P.x,P.z,n.x,n.z)<nearR)}
 if(P.mesh){P.mesh.position.set(P.x,P.y,P.z);P.mesh.rotation.y=P.face;anim(P.mesh,P.walk,P.atk);P.mesh.visible=!P.dead;if(P.roll>0)P.mesh.rotation.x=(1-P.roll/.42)*Math.PI*2;else P.mesh.rotation.x=0}
 const ts=now/1000;SPIN.forEach(o=>o.rotation.z!==undefined&&(o.isGroup?o.rotation.z=ts*.8:o.rotation.y=ts));
 flyer.position.set(250+Math.cos(ts*.08)*150,95+Math.sin(ts*.3)*6,-110+Math.sin(ts*.08)*150);flyer.rotation.y=-ts*.08;anim(flyer,0,0);flyer.visible=!inDg;
 for(let i=FX.length-1;i>=0;i--){const f=FX[i];f.t+=dt;if(f.m){const s=1+f.t/.45*f.r;f.m.scale.set(s,s,s);f.m.material.opacity=1-f.t/.45;if(f.t>.45){scene.remove(f.m);FX.splice(i,1)}}
  else{f.p.y+=dt*f.vy;v3.copy(f.p).project(cam);f.el.style.transform=`translate(${(v3.x*.5+.5)*innerWidth}px,${(-v3.y*.5+.5)*innerHeight}px) translate(-50%,-50%)`;f.el.style.opacity=v3.z<1?Math.min(1,(f.dur-f.t)*2):0;if(f.t>f.dur){f.el.remove();FX.splice(i,1)}}}
 if(parts.visible){const a=pg.attributes.position;for(let i=0;i<PN;i++){let y=a.getY(i)-dt*(pmat.color.r>.9?3:1.2);if(y<-2)y+=30;a.setY(i,y)}a.needsUpdate=true;parts.position.set(P.x,P.y-2,P.z)}
 env();if(inDg)torch.position.set(P.x,P.y+3,P.z);else torch.position.set(P.x,P.y+3,P.z);
 const tx=P.x,ty=P.y+1.6,tz=P.z,cd=inDg?Math.min(camD,7):camD;let cx=tx+Math.sin(P.yaw)*Math.cos(pitch)*cd,cz=tz+Math.cos(P.yaw)*Math.cos(pitch)*cd,cy=ty+Math.sin(pitch)*cd;if(!inDg)cy=Math.max(cy,gH(cx,cz)+.7);
 if(shake>0){shake-=dt;cx+=rnd(-.15,.15);cy+=rnd(-.15,.15)}cam.position.set(cx,cy,cz);cam.lookAt(tx,ty,tz);
 if(G){const hp=Math.max(0,Math.floor(G.hp));$('bh').style.width=hp/mxHp()*100+'%';$('th').textContent=`${hp}/${mxHp()}`;$('bm').style.width=G.mp/mxMp()*100+'%';$('tm').textContent=`${Math.floor(G.mp)}/${mxMp()}`;$('bs').style.width=G.sta/mxSt()*100+'%';
  if(fr%10===0){$('nm').textContent=`${G.name} · Nv ${G.lv}`;$('gold').textContent=`${G.oro} oro · ${G.pot} pociones · XP ${G.xp}/${G.lv*30}`;$('clk').textContent=`Día ${G.day} · ${clock()}`;$('bpot').textContent=`Poción ${G.pot}`;$('bsk').textContent=CL().sn;
   const st=G.track&&stg(G.track);$('trk').innerHTML=st?`<b>${esc(Q(G.track).n)}</b><br>${esc(st.o)}${st.t==='kill'&&st.n>1?` (${G.qs[G.track].p}/${st.n})`:''}`:'';$('trk').hidden=!st;compass()}
  $('bsk').classList.toggle('cd',P.scd>0||G.mp<CL().cost);const t=V.tg;if(t&&!t.dead&&dist(t.x,t.z,P.x,P.z)<30){$('tgt').hidden=false;$('tgn').textContent=t.name;$('tgh').style.width=t.hp/t.mx*100+'%'}else $('tgt').hidden=true;
  if(fr%5===0)drawMini()}
 ren.render(scene,cam)}
function resize(){ren.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}addEventListener('resize',resize);resize();
if(G){buildPlayer();P.x=G.x;P.z=G.z;P.y=gH(P.x,P.z);for(const id of active()){const st=stg(id);if(st&&st.spawn)enterStage(id,1)}L(`Bienvenido de nuevo, ${G.name}.`,'gold')}else openP('crear');
$('load').remove();requestAnimationFrame(tick);
window.__dbg={ren,get G(){return G},P,V,NPC,EN,A,startQ,advance,enterDg,exitDg,talkTo,travelTo,openP};
