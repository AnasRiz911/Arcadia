'use strict';
/* Arcadia Wilds: paid jobs (delivery and taxi), started from the map, and a paid heal. */
(function () {
  const panel = document.querySelector('#map div'); if (!panel) return;
  const line = document.createElement('div');
  line.style.cssText = 'position:absolute;left:50%;top:150px;transform:translateX(-50%);display:none;font:800 13px system-ui;color:#fff;text-shadow:0 1px 4px #000;pointer-events:none;white-space:nowrap';
  document.body.appendChild(line);
  let job = null, done = store.get('wildsJobs', 0), note = 0, last = performance.now();
  const J = G.jobs = { get current() { return job; } };
  const say = (text, secs) => { line.textContent = text; line.style.display = 'block'; note = secs || 0; };
  function spot(from) {   // a city street at least 80 m away
    for (;;) {
      const p = { x: 40 * ((Math.random() * 7 | 0) - 4) + 2, z: 260 + 40 * ((Math.random() * 7 | 0) - 4) + 18 };
      if (Math.hypot(p.x - from.x, p.z - from.z) > 80) return p;
    }
  }
  function leg(kind, stage, from) {
    const to = spot(from), d = Math.abs(to.x - from.x) + Math.abs(to.z - from.z);
    job = { kind, stage, to, time: 30 + d / 7, pay: Math.round((20 + d / 5) * (kind === 'taxi' ? 1.5 : 1) * (1 + Math.min(done, 20) * 0.05)) };
    G.manager.navigation.setTarget(to);
  }
  J.start = kind => leg(kind, kind === 'taxi' ? 'pickup' : 'drop', G.player.pos);
  J.heal = () => {
    const P = G.player;
    if (P.hp >= P.maxHp) say('Health is already full', 3);
    else if (P.gold < 30) say('Not enough coins', 3);
    else { P.gold -= 30; P.hp = P.maxHp; say('Healed for 30 coins', 3); }
  };
  for (const [label, run] of [['📦 Delivery job', () => J.start('delivery')], ['🚕 Taxi job', () => J.start('taxi')], ['❤ Heal: 30 coins', J.heal]]) {
    const b = document.createElement('button'); b.textContent = label;
    b.onclick = () => { run(); G.manager.navigation.showMap(false); };
    panel.insertBefore(b, panel.children[1]);
  }
  const end = text => { job = null; G.manager.navigation.setTarget(null); say(text, 4); };
  setInterval(() => {
    const now = performance.now(), dt = Math.min(0.25, (now - last) / 1000); last = now;
    const P = G.player;
    if (!P || G.mapOpen || document.getElementById('menu').classList.contains('on')) return;   // paused
    if (note > 0 && (note -= dt) <= 0) line.style.display = 'none';
    if (!job) return;
    job.time -= dt;
    if (P.dead || job.time <= 0) return end('Job failed');
    const taxi = job.kind === 'taxi', driving = /car|police|ambulance/i.test(document.getElementById('dash').textContent);
    if (Math.hypot(P.pos.x - job.to.x, P.pos.z - job.to.z) < 12 && (!taxi || driving)) {
      if (job.stage === 'pickup') { leg('taxi', 'drop', P.pos); return; }
      P.gold += job.pay; store.set('wildsJobs', ++done); return end('Job done: +' + job.pay + ' coins');
    }
    say((taxi ? (job.stage === 'pickup' ? 'Taxi: drive to the passenger' : 'Taxi: drop them off') : 'Delivery: reach the marker') + ' · ' + Math.ceil(job.time) + ' s · ' + job.pay + ' coins');
    note = 0;
  }, 200);
})();
