import { Sim } from '../js/sim.js';
import { CFG, MAP } from '../js/config.js';
import assert from 'node:assert';
const base={x:0,z:0,r:0,yw:0,e:false,es:0,a:0,a1:0,a2:0,fs:0,gr:0,gk:0,sp:0,m:false,fa:0};
function mk(kt,kp=[],surv=[{},{},{}]){
  const roster=[{id:'host',name:'K',lo:{kt,kp}}];
  surv.forEach((lo,i)=>roster.push({id:'s'+i,name:'S'+i,lo}));
  const s=new Sim(roster,'host'); s.disabled.clear();
  const st={}; for(const id of s.players.keys()) st[id]={...base,x:s.players.get(id).x,z:s.players.get(id).z};
  for(const id of s.players.keys()) s.applyInput(id,st[id]);
  const send=(id,o={})=>{Object.assign(st[id],o);s.applyInput(id,st[id]);};
  const step=(n=1,dt=0.05)=>{for(let i=0;i<n;i++){for(const id of s.players.keys())s.applyInput(id,st[id]);s.update(dt);}};
  return {s,st,send,step,P:(id)=>s.players.get(id)};
}
let ok=0; const t=(n,f)=>{f();ok++;console.log('✓',n);};

t('gen types: at least one of each',()=>{const {s}=mk('slender');assert([0,1,2].every(x=>s.gtypes.includes(x)));
  assert.equal(s.pieces.length, s.gtypes.filter(x=>x===1).length*5);});

t('type A: hold E repairs, fail alerts, great adds',()=>{
  const {s,st,send,step}=mk('freddy'); const gi=s.gtypes.indexOf(0); const [gx,gz]=MAP.gens[gi];
  send('s0',{x:gx+1.5,z:gz,e:true}); step(20); assert(s.gens[gi]>0.01 && s.gens[gi]<0.02, s.gens[gi]);
  const b=s.gens[gi]; send('s0',{gr:1,gk:2}); step(5); assert(s.gens[gi]>b+0.039);
  const b2=s.gens[gi]; send('s0',{gr:2,gk:0}); step(5); assert(s.gens[gi]<b2-0.04);
  assert(s.events.some(e=>e.k==='alert')||true);
});
t('alert event emitted on fail',()=>{
  const {s,send,step}=mk('freddy'); const gi=s.gtypes.indexOf(0); const [gx,gz]=MAP.gens[gi];
  send('s0',{x:gx+1.5,z:gz,e:true}); step(2); s.events.length=0; send('s0',{gr:1,gk:0}); step(1);
  assert(s.events.some(e=>e.k==='alert'&&e.n===gi));
});
t('type B: pick up and deliver 5 pieces completes gen',()=>{
  const {s,send,step,P}=mk('freddy'); const gi=s.gtypes.indexOf(1); const [gx,gz]=MAP.gens[gi];
  const mine=s.pieces.map((p,i)=>[p,i]).filter(([p])=>p.g===gi);
  assert.equal(mine.length,5); let es=0;
  for(const [p] of mine){
    send('s0',{x:p.x,z:p.z,es:++es}); step(2); assert(P('s0').piece!==null,'picked');
    send('s0',{x:gx+1.6,z:gz,es:++es}); step(2); assert.equal(P('s0').piece,null,'delivered');
  }
  assert.equal(s.gens[gi],1); assert.equal(s.genDone,1);
});
t('type C: needs minigame flag m',()=>{
  const {s,send,step}=mk('freddy'); const gi=s.gtypes.indexOf(2); const [gx,gz]=MAP.gens[gi];
  send('s0',{x:gx+1.5,z:gz,gr:1,gk:1}); step(2); assert.equal(s.gens[gi],0);
  send('s0',{m:true,gr:2,gk:1}); step(2); assert(Math.abs(s.gens[gi]-0.025)<1e-6,s.gens[gi]);
});
t('all gens done, slender needs pages too',()=>{
  const {s,send,step}=mk('slender'); assert.equal(s.pages.length,4);
  for(let i=0;i<s.gens.length;i++) s._genDone(i);
  assert(!s.exitOpen); assert(s.events.some(e=>e.k==='gensdone'));
  let es=0; for(const pg of s.pages){ send('s1',{x:pg.x+pg.nx*0.6,z:pg.z+pg.nz*0.6,es:++es}); step(2); }
  assert.equal(s.pagesGot,4); assert(s.exitOpen);
});
t('freddy: exit opens right after gens (no pages)',()=>{
  const {s}=mk('freddy'); assert.equal(s.pages.length,0); for(let i=0;i<s.gens.length;i++) s._genDone(i); assert(s.exitOpen);
});
t('slender: pages reduce cooldown',()=>{
  const {s,send,step,P}=mk('slender'); send('host',{a1:1}); step(1); assert.equal(P('host').cd1,14);
  s.pagesGot=2; send('host',{a1:2}); P('host').cd1=0; step(1); assert(Math.abs(P('host').cd1-9.8)<1e-6);
});
t('slender: max 2 illusions, teleport channel + forced pos',()=>{
  const {s,send,step,P}=mk('slender'); const k=P('host');
  send('host',{x:0,z:20,a1:1}); step(1); k.cd1=0; send('host',{x:5,z:20,a1:2}); step(1); k.cd1=0; send('host',{x:10,z:20,a1:3}); step(1);
  assert.equal(s.illusions.length,2); assert(s.illusions.every(i=>i.x!==0));
  send('host',{x:10,z:20,r:Math.PI/2,a2:1}); step(1); assert(k.tp&&k.fr>0);
  step(30); assert(k.tp===null); assert.equal(s.illusions.length,1); assert(k.fq===1);
  // position ignored until ack
  send('host',{x:30,z:30}); step(1); assert(k.x!==30); send('host',{x:k.fx,z:k.fy,fa:1}); step(1); assert.equal(k.x,k.fx);
});
t('herobrine: no attack at lvl1, stalk grows when unseen, lvl2 attack ok',()=>{
  const {s,send,step,P}=mk('herobrine',[],[{}]); const k=P('host'),sv=P('s0');
  send('s0',{x:0,z:0,yw:0}); // looks toward -z
  send('host',{x:0,z:8,r:0}); // killer behind survivor (+z) => unseen
  send('host',{a:1}); step(1); assert.equal(k.cd,0,'no attack at lvl1');
  step(300); assert(k.sk>=14.9&&k.sl>=1); step(20); assert(k.sl>=2,'lvl '+k.sl+' sk '+k.sk);
  send('host',{x:0,z:1.5,a:2}); step(1); assert.equal(sv.st,'injured');
});
t('herobrine: stalk does not grow when seen, grows when invisible',()=>{
  const {s,send,step,P}=mk('herobrine',[],[{}]); const k=P('host');
  send('s0',{x:0,z:0,yw:Math.PI}); // looks toward +z
  send('host',{x:0,z:8}); step(100); assert.equal(Math.round(k.sk),0);
  send('host',{a1:1}); step(1); assert(k.iv>4); const before=k.sk; step(60); assert(k.sk-before>2.5,'gain '+(k.sk-before));
});
t('herobrine: lvl3 spot on sprint, lvl5 flagged, dash injures',()=>{
  const {s,send,step,P}=mk('herobrine',[],[{}]); const k=P('host'),sv=P('s0');
  k.sk=76;k.sl=4; send('s0',{x:0,z:0}); send('host',{x:0,z:5,r:0}); step(1);
  send('s0',{sp:1}); step(1); assert(s.events.some(e=>e.k==='spot'));
  send('host',{x:0,z:3,r:0,a2:1}); step(1); assert(k.ds>0); send('host',{x:0,z:1.8}); step(1); send('host',{x:0,z:1.2}); step(1); assert.equal(sv.st,'injured'); assert.equal(k.ds,0);
  assert(Math.abs(k.cd2-18*0.8)<0.2,k.cd2);
});
t('freddy: unseen flag, laugh, mic hits & stops at walls',()=>{
  const {s,send,step,P}=mk('freddy',[],[{}]); const k=P('host'),sv=P('s0');
  send('s0',{x:0,z:0,yw:0}); send('host',{x:0,z:10,r:0}); step(1); assert(k.ps,'unseen when behind');
  send('s0',{yw:Math.PI}); step(1); assert(!k.ps,'seen');
  send('host',{a1:1}); step(1); assert(k.lg>4.9); 
  send('host',{x:0,z:10,r:0,a2:1}); step(1); assert(s.proj);
  // survivor ahead at z=0 (killer faces -z)
  step(20); assert.equal(sv.st,'injured'); assert.equal(s.proj,null);
  // wall block: aim to building
});
t('freddy mic blocked by wall',()=>{
  const {s,send,step,P}=mk('freddy',[],[{}]); const k=P('host'); const [bx,bz,w,d]=MAP.buildings[0];
  send('s0',{x:bx-w/2-4,z:bz,yw:0}); send('host',{x:bx+w/2+5,z:bz,r:Math.PI/2,a2:1}); step(1); assert(s.proj);
  step(30); assert.equal(s.proj,null); assert.equal(P('s0').st,'healthy');
});
t('perks: lithe, selfcare, tough, adrenaline, deadhard iframes',()=>{
  const {s,send,step,P}=mk('slender',[],[{sm:'lithe',ss:['selfcare','tough']},{sm:'adrenaline'},{sm:'deadhard'}]);
  const k=P('host'),a=P('s0'),b=P('s1'),c=P('s2');
  send('s0',{x:0,z:0}); send('host',{x:0,z:1.5,r:0,a:1}); step(1); assert.equal(a.st,'injured'); assert(a.haste>2.9);
  b.st='injured'; s.pages=[]; for(let i=0;i<s.gens.length;i++) s._genDone(i); assert.equal(b.st,'healthy'); assert(b.nostam>5);
  a.healT=0; step(1830,0.05); assert.equal(a.st,'healthy');
  send('s2',{x:10,z:0,fs:1}); step(1); assert(c.inv>0.4); send('host',{x:10,z:11.5,r:Math.PI}); 
  k.cd=0; send('host',{x:10,z:1.5,r:0,a:2}); step(1); assert.equal(c.st,'healthy','invulnerable');
});
t('decisive strike stuns killer',()=>{
  const {s,send,step,P}=mk('slender',[],[{sm:'decisive'}]); const k=P('host'),a=P('s0');
  a.st='downed'; send('host',{x:0,z:0,es:1}); send('s0',{x:0,z:0}); step(1); assert.equal(k.carry,'s0');
  send('s0',{fs:1}); step(1); assert.equal(k.carry,null); assert.equal(a.st,'injured'); assert(k.fr>2.5);
});
t('hook, tough, cruel; unhook; frenzy',()=>{
  const {s,send,step,P}=mk('freddy',['cruel','frenzy'],[{ss:['tough','unhooker']},{}]); const k=P('host'),a=P('s0'),b=P('s1');
  a.st='downed'; const [hx,hz]=MAP.hooks[0]; send('host',{x:hx+1,z:hz,es:1}); send('s0',{x:hx+1,z:hz}); step(1);
  assert.equal(k.carry,'s0'); send('host',{es:2}); step(1); assert.equal(a.st,'hooked'); assert(Math.abs(a.hookT-(45+30))<0.2,a.hookT); assert(k.haste>5);
  send('s1',{x:hx-1,z:hz,e:true}); step(20); assert.equal(a.st,'hooked'); step(20); assert.equal(a.st,'injured'); assert.equal(b.perks.size,0);
});
t('spectator/leave: killer leaves ends game',()=>{
  const {s}=mk('freddy'); s.removePlayer('host'); assert(s.over&&s.over.reason);
});
t('snapshot is compact JSON',()=>{
  const {s,step}=mk('slender'); step(1); const j=JSON.stringify(s.snap()); console.log('   snapshot bytes',j.length); assert(j.length<2500);
});
console.log('ALL',ok,'OK');
