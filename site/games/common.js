const P=new URLSearchParams(location.search);
if(P.get('accent'))document.documentElement.style.setProperty('--accent',P.get('accent'));
const SOUND=P.get('sound')!=='0', HAPTIC=P.get('haptic')!=='0';
const store={get(k,d){try{return JSON.parse(localStorage.getItem('arcadia.'+k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem('arcadia.'+k,JSON.stringify(v))}catch(e){}}};
function buzz(ms){if(HAPTIC&&navigator.vibrate)navigator.vibrate(ms||10)}
let _ac;function beep(f,d){if(!SOUND)return;try{_ac=_ac||new (window.AudioContext||window.webkitAudioContext)();const o=_ac.createOscillator(),g=_ac.createGain();o.frequency.value=f||440;g.gain.value=.05;o.connect(g);g.connect(_ac.destination);o.start();o.stop(_ac.currentTime+(d||.08))}catch(e){}}
function swipe(el,cb){let x,y;el.addEventListener('touchstart',e=>{x=e.touches[0].clientX;y=e.touches[0].clientY},{passive:true});
el.addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-x,dy=e.changedTouches[0].clientY-y;if(Math.max(Math.abs(dx),Math.abs(dy))<24)return;cb(Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up'))},{passive:true})}
function keys(cb){addEventListener('keydown',e=>{const m={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'}[e.key];if(m){e.preventDefault();cb(m)}})}
