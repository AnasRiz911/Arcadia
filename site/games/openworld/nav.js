/* Map, waypoint, arrow steering, health bar and rounded characters */
(()=>{const $=i=>document.getElementById(i);
function part(a,b,c,mat){const d=[a,b,c],ax=d.indexOf(Math.max(a,b,c)),L=d[ax],[p,q]=d.filter((_,i)=>i!==ax),cube=L<Math.min(p,q)*1.25;
 if(cube)return new THREE.SphereGeometry(.56,16,12).scale(a,b,c);
 const R=(p+q)/4,h=Math.max(0,L/2-R*.7),pts=[];for(let i=0;i<=10;i++){const t=-Math.PI/2+i/10*Math.PI,y=Math.sin(t)*R*.7;pts.push(new THREE.Vector2(Math.max(.001,Math.cos(t)*R*1.08),y+(i<=5?-h:h)))}
 const g=new THREE.LatheGeometry(pts,12).scale(p/(2*R),1,q/(2*R));if(ax===0)g.rotateZ(Math.PI/2).rotateX(Math.PI/2);if(ax===2)g.rotateX(Math.PI/2);return g}
G.smooth=root=>{const list=[];root.traverse(m=>{if(m.isMesh&&m.geometry.type==='BoxGeometry')list.push(m)});
 for(const m of list){const k=m.geometry.parameters,a=k.width*m.scale.x,b=k.height*m.scale.y,c=k.depth*m.scale.z;if(Math.min(a,b,c)<.14)continue;
  m.geometry=part(a,b,c);m.scale.set(1,1,1);
  if(Math.abs(a-b)<.06&&Math.abs(a-c)<.06&&m.position.y>1.5)for(const s of[-.09,.09]){const e=new THREE.Mesh(new THREE.SphereGeometry(.035,6,6),new THREE.MeshBasicMaterial({color:0x1c1410}));e.position.set(s,.04,a*.55);m.add(e)}}};

const css=document.createElement('style');css.textContent=`
#tl .bar:not(.s):not(.x){height:18px;position:relative;border:2px solid #000b;border-radius:6px;background:#3a0d0d;overflow:hidden}
#hp{position:relative;display:block;height:100%;z-index:1;transition:width .2s}#ghost{position:absolute;left:0;top:0;bottom:0;background:#fff;opacity:.75;transition:width .7s .25s}
#hpt{z-index:2;line-height:14px!important;font-size:11px!important;font-weight:800;text-shadow:0 1px 2px #000}
#acts{left:auto;right:136px;top:max(10px,env(safe-area-inset-top))}#acts button{border-radius:999px;border:2px solid #fffa}
#mini{pointer-events:auto;cursor:pointer}
#arrows{position:absolute;left:max(18px,env(safe-area-inset-left));bottom:max(22px,env(safe-area-inset-bottom));display:none;gap:22px}
#arrows button,.touch.drive #vpad button{width:76px;height:76px;border-radius:50%;background:#0006;border:4px solid #000c;box-shadow:inset 0 0 0 3px #fffd;color:#fff;touch-action:none;user-select:none}
#arrows svg{width:36px;height:36px;fill:none;stroke:#fff;stroke-width:4.5}
.touch.drive.arrows #arrows{display:flex}#swheel{position:absolute;left:max(18px,env(safe-area-inset-left));bottom:max(18px,env(safe-area-inset-bottom));width:132px;height:132px;display:none;touch-action:none;filter:drop-shadow(0 2px 5px #000a)}#swheel svg{width:100%;height:100%;pointer-events:none}.touch.drive.wheel #swheel{display:block}.touch.drive.wheel #stick{display:none}@media(max-width:480px){#swheel{width:112px;height:112px}}.touch.drive.arrows #stick{display:none}
#way{position:absolute;left:50%;top:92px;transform:translateX(-50%);display:none;text-align:center;font:800 13px system-ui;color:#fff;text-shadow:0 1px 4px #000;pointer-events:none}
#way i{display:block;font-style:normal;font-size:34px;line-height:1;color:#ffd23f}
#map{position:absolute;inset:0;z-index:4;background:#08101cf2;display:none;gap:16px;align-items:center;justify-content:center;color:#fff;font:13px system-ui;pointer-events:auto}
#map canvas{width:min(88vh,62vw);height:min(88vh,62vw);border-radius:16px;touch-action:none}
#map div{max-height:94vh;overflow-y:auto;display:flex;flex-direction:column;gap:8px;width:min(28vw,190px)}#map button{padding:10px;border-radius:999px;border:0;background:#24344d;color:#fff;font-weight:700}`;
document.head.appendChild(css);
const add=(tag,id,html)=>{const e=document.createElement(tag);e.id=id;e.innerHTML=html||'';document.body.appendChild(e);return e};
const chev=d=>`<button data-d="${d}" aria-label="${d<0?'Steer left':'Steer right'}"><svg viewBox="0 0 24 24"><path d="${d<0?'M15 4 7 12l8 8':'M9 4l8 8-8 8'}"/></svg></button>`;
const arrows=add('div','arrows',chev(-1)+chev(1));
const wheel=add('div','swheel','<svg viewBox="0 0 100 100" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"><circle cx="50" cy="50" r="44"/><circle cx="50" cy="50" r="10"/><path d="M8 50h32M60 50h32M50 60v32"/></svg>');
let wid=null,a0=0,turn=0;const angle=e=>{const r=wheel.getBoundingClientRect();return Math.atan2(e.clientY-r.top-r.height/2,e.clientX-r.left-r.width/2)};
const spin=v=>{turn=Math.max(-2,Math.min(2,v));wheel.firstChild.style.transform='rotate('+turn+'rad)';G.steer(turn/2)};
wheel.onpointerdown=e=>{e.preventDefault();wid=e.pointerId;wheel.setPointerCapture(wid);a0=angle(e)};
wheel.onpointermove=e=>{if(e.pointerId!==wid)return;const a=angle(e),d=Math.atan2(Math.sin(a-a0),Math.cos(a-a0));a0=a;spin(turn+d)};
wheel.onpointerup=wheel.onpointercancel=()=>{wid=null;spin(0)};
for(const b of arrows.children){const on=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);G.steer(+b.dataset.d)},off=()=>G.steer(0);b.onpointerdown=on;b.onpointerup=b.onpointercancel=off}
const way=add('div','way','<i>▲</i><span></span>'),map=add('div','map','<canvas width="880" height="880"></canvas><div><b>Hold on the map to set a destination</b><button data-a="clear">Clear destination</button><button data-a="steer"></button><button data-a="menu">Graphics and settings</button><button data-a="levels">Levels</button><button data-a="close">Resume</button></div>');
const cv=map.firstChild,x=cv.getContext('2d');let target=null,beacon;const MODES={arrows:'arrows',stick:'joystick',wheel:'steering wheel'},mode=()=>G.controls.touch.steer;
const span=()=>G.WR*2.2,to=(w,C)=>(w/span()+.5)*C;
let cached=null,key='';const route=()=>{const p=G.player.pos,k=[Math.round(p.x/6),Math.round(p.z/6),target.x,target.z].join();   // routing is not free: redo it every few metres
 if(k!==key){key=k;cached=G.lanes.route(0,260,p,target)}return cached};
function render(){const P=G.player,C=880;x.drawImage(G.miniBase(),0,0,C,C);x.save();x.translate(to(P.pos.x,C)-C/2,to(P.pos.z,C)-C/2);G.city.mini(x,C/span(),C);x.restore();
 const dot=(p,col,r)=>{x.fillStyle=col;x.strokeStyle='#000';x.lineWidth=4;x.beginPath();x.arc(to(p.x,C),to(p.z,C),r,0,7);x.fill();x.stroke()};
 if(target){x.strokeStyle='#ffd23f';x.lineWidth=7;x.setLineDash([18,12]);x.beginPath();route().forEach((p,i)=>x[i?'lineTo':'moveTo'](to(p.x,C),to(p.z,C)));x.stroke();x.setLineDash([]);dot(target,'#ffd23f',15)}
 dot(P.pos,'#fff',12);map.querySelector('[data-a=steer]').textContent='Driving: '+MODES[mode()]}
function show(v){G.mapOpen=v;map.style.display=v?'flex':'none';if(v){G.steer(0);if(document.pointerLockElement)document.exitPointerLock();render()}}
function set(p){target=p;if(!beacon){beacon=new THREE.Mesh(new THREE.CylinderGeometry(1.2,1.2,90,12,1,true),new THREE.MeshBasicMaterial({color:0xffd23f,transparent:true,opacity:.35,depthWrite:false,side:THREE.DoubleSide}));G.scene.add(beacon)}
 beacon.visible=false;if(p)beacon.position.set(p.x,45,p.z);if(!p)way.style.display='none'}
let hold,sx,sy;cv.onpointerdown=e=>{sx=e.clientX;sy=e.clientY;const r=cv.getBoundingClientRect(),w=v=>(v-.5)*span();hold=setTimeout(()=>{set({x:w((sx-r.left)/r.width),z:w((sy-r.top)/r.height)});buzz(30);render()},450)};
cv.onpointermove=e=>{if(Math.hypot(e.clientX-sx,e.clientY-sy)>12)clearTimeout(hold)};cv.onpointerup=cv.onpointercancel=()=>clearTimeout(hold);cv.oncontextmenu=e=>e.preventDefault();
map.onclick=e=>{const a=e.target.dataset.a;if(!a)return;if(a==='clear'){set(null);render()}if(a==='steer'){const k=Object.keys(MODES);G.controls.touch.steer=k[(k.indexOf(mode())+1)%3];G.controls.applyTouch();render()}if(a==='close')show(false);if(a==='menu'){show(false);$('pause').click()}if(a==='levels'){show(false);$('pause').click();LV.pick(true)}};
$('mini').onclick=()=>{if(G.miniBase&&G.miniBase())show(true)};
addEventListener('keydown',e=>{if(e.code==='KeyM'&&G.miniBase&&G.miniBase())show(!G.mapOpen);if(e.code==='Escape'&&G.mapOpen)show(false)});
G.nav={show,set,mini(c,s,W){if(!target)return;const P=G.player;c.strokeStyle='#ffd23f';c.lineWidth=5;c.beginPath();
 route().forEach((p,i)=>c[i?'lineTo':'moveTo'](W/2+(p.x-P.pos.x)*s,W/2+(p.z-P.pos.z)*s));c.stroke();
 let dx=(target.x-P.pos.x)*s,dz=(target.z-P.pos.z)*s;const k=Math.min(1,(W/2-12)/(Math.hypot(dx,dz)||1));c.fillStyle='#ffd23f';c.beginPath();c.arc(W/2+dx*k,W/2+dz*k,9,0,7);c.fill()}};
const bar=$('hp').parentNode,ghost=document.createElement('b');ghost.id='ghost';bar.prepend(ghost);
setInterval(()=>{const hp=$('hp'),v=parseFloat(hp.style.width)||0;ghost.style.width=v+'%';hp.style.background=v>55?'#3ecf5a':v>25?'#f5a623':'#e8362d';
 const ground=/car|tank|police|ambulance/i.test($('dash').textContent);document.body.classList.toggle('arrows',ground&&mode()==='arrows');document.body.classList.toggle('wheel',ground&&mode()==='wheel');
 if(target&&G.player){const P=G.player,dx=target.x-P.pos.x,dz=target.z-P.pos.z,d=Math.hypot(dx,dz);if(d<9){set(null);buzz(60);beep(880,.2);return}
  const t=G.lanes.next(route()),ax=t.at.x-P.pos.x,az=t.at.z-P.pos.z;way.style.display='block';way.firstChild.style.transform='rotate('+(G.cam.yaw+Math.PI-Math.atan2(ax,az))+'rad)';way.lastChild.textContent=t.turn?'Turn '+t.turn+' in '+Math.round(t.d)+' m':Math.round(t.d)+' m'}},100);
})();
