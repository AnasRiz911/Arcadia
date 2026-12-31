'use strict';
/* Arcadia Wilds: one place that defines real-world scale. 1 unit = 1 metre.
   Every model is brought to these sizes when it is created. */
G.SCALE = {
  unit: 1,
  gravity: 24,                                  // m/s^2 used by every moving thing (player, vehicles, ragdolls, debris, props)                                     // metres per unit
  adult: { base: 1.78, min: 1.65, max: 1.85 }, // adult height in metres; individuals vary inside min..max
  player: 1.80, cop: 1.82, soldier: 1.85, civ: 1.75,
  craftLen: { chopper: 11, apache: 15, mirage: 15, trident: 35 },   // fuselage length in metres (model files are smaller than real life)
  carMaxLen: 5.8, carMaxWidth: 2.1,            // cars are clamped to this so the oversized low-poly pack stays believable
};
G.SCALE.adultAt = r => G.SCALE.adult.min + (G.SCALE.adult.max - G.SCALE.adult.min) * r;
G.GRAVITY = G.SCALE.gravity;
