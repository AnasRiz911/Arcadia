const P=new URLSearchParams(location.search);
if(/^#[0-9a-f]{6}$/i.test(P.get('accent')))document.documentElement.style.setProperty('--accent',P.get('accent'));
const SOUND=P.get('sound')!=='0', HAPTIC=P.get('haptic')!=='0';
const store={get(k,d){try{return JSON.parse(localStorage.getItem('arcadia.'+k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem('arcadia.'+k,JSON.stringify(v))}catch(e){}}};
function buzz(ms){if(HAPTIC&&navigator.vibrate)navigator.vibrate(ms||10)}
let _ac;function beep(f,d){if(!SOUND)return;try{_ac=_ac||new (window.AudioContext||window.webkitAudioContext)();const o=_ac.createOscillator(),g=_ac.createGain();o.frequency.value=f||440;g.gain.value=.05;o.connect(g);g.connect(_ac.destination);o.start();o.stop(_ac.currentTime+(d||.08))}catch(e){}}
function swipe(el,cb){let x,y;el.addEventListener('touchstart',e=>{x=e.touches[0].clientX;y=e.touches[0].clientY},{passive:true});
el.addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-x,dy=e.changedTouches[0].clientY-y;if(Math.max(Math.abs(dx),Math.abs(dy))<24)return;cb(Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up'))},{passive:true})}
function keys(cb){addEventListener('keydown',e=>{const m={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'}[e.key];if(m){e.preventDefault();cb(m)}})}

/* ---- Levels: every game gets harder with each level you clear, and you can pick any level ---- */
const LV={n:1,id:'',cb:null,cleared:0,shown:20,name:'',
setup(id,cb,name,o){o=o||{};this.id=id;this.cb=cb;this.name=name||'';this.cleared=store.get('lv.'+id,0);this.n=Math.min(99,this.cleared+1);
 if(o.pill!==false){const bar=document.querySelector('.bar');const mk=l=>{const d=document.createElement('div');d.className='pill';d.innerHTML='<small>'+l+'</small><span></span>';return d};
  this.pl=mk('LEVEL');this.pl.style.cssText='cursor:pointer;background:var(--accent);color:#1f1f1f';this.pl.firstChild.style.color='#1f1f1f';this.pl.onclick=()=>this.pick(true);this.pg=mk('GOAL');this.pg.style.display='none';
  if(bar){bar.prepend(this.pg);bar.prepend(this.pl)}}
 this.upd();if(!o.manual)this.pick(false)},
upd(){if(this.pl)this.pl.lastChild.textContent=this.n+' ▾'},
goal(t){if(this.pg){this.pg.style.display='';this.pg.lastChild.textContent=t}},
ov(id){let o=document.getElementById(id);if(!o){o=document.createElement('div');o.id=id;o.className='lvp';['touchstart','touchend','pointerdown','mousedown','mousemove'].forEach(e=>o.addEventListener(e,ev=>ev.stopPropagation()));document.body.appendChild(o)}return o},
begin(n){this.stop();this.n=Math.max(1,Math.min(99,n));this.upd();['lvp','lvw'].forEach(i=>{const o=document.getElementById(i);if(o)o.classList.remove('on')});this.cb&&this.cb(this.n)},
pick(inGame){const o=this.ov('lvp'),max=Math.min(99,Math.max(this.shown,this.cleared+8));let h='<div class="lvc"><h2>'+this.name+'</h2><p>Choose a level. Clear one to unlock a harder, more advanced next level. You can replay any level.</p><div class="lvg">';
 for(let i=1;i<=max;i++)h+='<button class="lvb'+(i<=this.cleared?' done':'')+(i==this.cleared+1?' next':'')+(inGame&&i==this.n?' cur':'')+'" data-n="'+i+'">'+i+(i<=this.cleared?'<i>✓</i>':'')+'</button>';
 h+='</div>'+(max<99?'<button class="lvm">More levels</button>':'')+(inGame?'<button class="lvx">Close</button>':'')+'</div>';o.innerHTML=h;
 o.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.n)this.begin(+b.dataset.n);else if(b.classList.contains('lvm')){this.shown+=10;this.pick(inGame)}else if(b.classList.contains('lvx'))o.classList.remove('on')};
 o.classList.add('on');const nx=o.querySelector('.next');if(nx&&nx.scrollIntoView)nx.scrollIntoView({block:'center'})},
stop(){clearTimeout(this.t);clearInterval(this.iv)},
pass(info){const n=this.n,next=Math.min(99,n+1);if(n>this.cleared){this.cleared=n;store.set('lv.'+this.id,n)}beep(880,.2);buzz(60);this.stop();
 this.t=setTimeout(()=>{const o=this.ov('lvw');let left=4;const auto=n<99;o.innerHTML='<div class="lvc"><h2>🎉 Level '+n+' cleared</h2><p>'+(info||'')+'</p><p class="lvc-n">'+(auto?'Level '+next+' starts in '+left+'…':'You cleared the last level!')+'</p><div class="lvr">'+(auto?'<button class="btn" data-a="n">Next now</button>':'')+'<button data-a="r">Replay</button><button data-a="l">Levels</button></div></div>';
  o.onclick=e=>{const b=e.target.closest('button');if(!b)return;this.stop();const a=b.dataset.a;if(a=='n')this.begin(next);else if(a=='r')this.begin(n);else{o.classList.remove('on');this.pick(true)}};o.classList.add('on');
  if(auto)this.iv=setInterval(()=>{if(--left<=0)this.begin(next);else o.querySelector('.lvc-n').textContent='Level '+next+' starts in '+left+'…'},1000)},450)}};
