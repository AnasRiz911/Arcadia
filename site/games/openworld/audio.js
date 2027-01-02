'use strict';
/* Arcadia Wilds: continuous synthesized sound (engine or rotor, police siren, rain). No audio files. */
(function () {
  if (typeof SOUND !== 'undefined' && !SOUND) return;
  let ac, engine, siren, rain, t = 0;
  const level = G.audio = { engine: 0, siren: 0, rain: 0 };
  function voice(source, freq, type) {
    const f = ac.createBiquadFilter(), g = ac.createGain(); f.type = type; f.frequency.value = freq; g.gain.value = 0;
    source.connect(f); f.connect(g); g.connect(ac.destination); source.start();
    return { source, filter: f, gain: g.gain };
  }
  const osc = (type, f) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; return o; };
  function start() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC();
    const noise = ac.createBufferSource(), buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noise.buffer = buf; noise.loop = true;
    engine = voice(osc('sawtooth', 50), 400, 'lowpass'); siren = voice(osc('square', 700), 1500, 'lowpass'); rain = voice(noise, 2500, 'lowpass');
  }
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, start, { passive: true });   // browsers need a gesture first
  const set = (p, v) => p.setTargetAtTime(v, ac.currentTime, 0.08);
  setInterval(() => {
    const quiet = !G.player || G.mapOpen || document.hidden || document.getElementById('menu').classList.contains('on');
    const ride = !quiet && G.manager.traffic.ride(), sp = ride ? Math.abs(ride.sp) : 0, flying = ride && (ride.type === 'heli' || ride.type === 'plane');
    level.engine = ride ? (flying ? 0.05 : ride.cls === 'bike' ? 0 : 0.025 + Math.min(0.035, sp / 900) * (ride.cls === 'bus' || ride.cls === 'truck' ? 1.3 : 1)) : 0;
    level.siren = !quiet && G.manager.traffic.chased() ? 0.025 : 0;
    level.rain = !quiet && G.cinema ? Math.min(1, G.cinema.rain) * 0.07 : 0;
    if (!ac) return;
    set(engine.gain, level.engine); set(siren.gain, level.siren); set(rain.gain, level.rain);
    if (ride) { const k = ride.cls === 'moto' ? [80, 7, 1.8] : ride.cls === 'bus' || ride.cls === 'truck' ? [28, 3, 0.8] : [45, 5, 1.2]; set(engine.source.frequency, ride.type === 'heli' ? 38 : k[0] + (sp % 14) * k[1] + sp * k[2]); }   // bikes scream, heavy diesels rumble   // pitch climbs, then drops like a gear change
    t += 0.1; set(siren.source.frequency, t % 1.2 < 0.6 ? 650 : 900);
  }, 100);
})();
