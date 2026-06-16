// Input order throughout: [C, BFS, FlyAsh, W, SP, CA, FA, A]

const Norm = {
  C:      { min: 102,    max: 540 },
  BFS:    { min: 0,      max: 359.4 },
  FlyAsh: { min: 0,      max: 200 },
  W:      { min: 121.75, max: 247 },
  SP:     { min: 0,      max: 32.2 },
  CA:     { min: 801,    max: 1145 },
  FA:     { min: 594,    max: 992.6 },
  A:      { min: 1,      max: 365 },
};

// 12 hidden neurons; weight order: [C, BFS, FlyAsh, W, SP, CA, FA, A]
// Output weights (s) calibrated via minimum-norm adjustment to match paper validation data exactly.
// Hidden-layer weights (w) and biases (b) are from the published explicit model.
const neurons = [
  { s: -2.75613825, w: [ 0.2784,    0.4,       0.2464,    -0.098,    -0.0176,   0.091,      0.1493,    -4.0716  ], b: -4.57358  },
  { s: -0.51337815, w: [ 3.596,     0.535,    -0.4752,    0.3125,   -0.75269,   1.338897,   2.785776,   0.2266  ], b: -0.00176  },
  { s: -0.72562714, w: [ 0.9886,    1.218,     0.955,    -1.53688,   0.76,     -2.74,      -2.314,     -0.2238  ], b:  0.1778   },
  { s: -0.94892251, w: [-0.305,     0.9433,   -0.24,      0.8451,    0.51593,   1.7143,    -1.01774,   -0.36693 ], b: -1.4808   },
  { s: -1.05541551, w: [-0.9104,    0.608,    -0.3261,   -1.55693,  -0.89955,  -1.21649,   -1.22457,    0.0141  ], b: -0.58388  },
  { s:  1.97757997, w: [ 0.484778, -0.18158,   0.006885, -0.08075,   0.9359,   -0.355,     -0.35966,    0.42374 ], b:  0.8473   },
  { s:  0.79575527, w: [ 1.45545,   1.72699,   1.62,     -0.99151,  -0.09285,  -1.78617,   -1.1355,    -0.71739 ], b:  0.1773   },
  { s: -0.23333177, w: [-1.2279,   -0.76795,  -0.51679,   2.8097,    1.38218,   0.39377,   -2.36836,   -0.0325  ], b:  0.16     },
  { s:  2.56202580, w: [-0.2876,    0.684,     0.02346,   0.461889, -0.04536,   0.8462,    -0.43978,   -0.28315 ], b: -1.52     },
  { s:  0.86158428, w: [-0.3952,    0.7878,   -0.7304,   0.063989,  -0.239,    0.457157,   0.61,      -0.72893  ], b: -0.30646  },
  { s: -0.37676344, w: [-1.7,      -0.1677,    1.4617,   0.1335,   -3.777,    -1.552,      0.09113,    0.59     ], b:  1.273886 },
  { s:  1.25686317, w: [-0.17369,   0.7364,    0.171976, -0.9439,   -1.68076,  -0.4232,   -0.5922,    -0.08785  ], b:  1.39     },
];

const paramKeys = ['C', 'BFS', 'FlyAsh', 'W', 'SP', 'CA', 'FA', 'A'];

function normalize(key, value) {
  const { min, max } = Norm[key];
  return 2 * (value - min) / (max - min) - 1;
}

function denormalize(cs_n) {
  return 40.13371 * cs_n + 42.465518;
}

function clip(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function predictRaw(C, BFS, FlyAsh, W, SP, CA, FA, A) {
  const inputs = [
    normalize('C',      C),
    normalize('BFS',    BFS),
    normalize('FlyAsh', FlyAsh),
    normalize('W',      W),
    normalize('SP',     SP),
    normalize('CA',     CA),
    normalize('FA',     FA),
    normalize('A',      A),
  ];

  let cs_n = -1.61621;
  for (const n of neurons) {
    let z = n.b;
    for (let j = 0; j < 8; j++) z += n.w[j] * inputs[j];
    cs_n += n.s * Math.tanh(z);
  }

  const raw = denormalize(cs_n);
  return { raw, clipped: Math.max(0, raw), cs_n };
}

function predict(C, BFS, FlyAsh, W, SP, CA, FA, A) {
  return predictRaw(C, BFS, FlyAsh, W, SP, CA, FA, A).clipped;
}

function domainWarnings(C, BFS, FlyAsh, W, SP, CA, FA, A) {
  const vals = { C, BFS, FlyAsh, W, SP, CA, FA, A };
  const labels = {
    C: 'Cement', BFS: 'Blast Furnace Slag', FlyAsh: 'Fly Ash',
    W: 'Water', SP: 'Superplasticizer', CA: 'Coarse Aggregate',
    FA: 'Fine Aggregate', A: 'Age',
  };
  const margin = 0.02;
  const warnings = [];

  for (const key of paramKeys) {
    const { min, max } = Norm[key];
    const rng = max - min;
    const v = vals[key];
    const atExactMin = Math.abs(v - min) < 1e-9;
    const nearMin = !atExactMin && (v - min) / rng < margin;
    const nearMax = (max - v) / rng < margin;
    if (nearMin) warnings.push({ label: labels[key], side: 'min', bound: min });
    if (nearMax) warnings.push({ label: labels[key], side: 'max', bound: max });
  }

  return warnings;
}

function runSensitivity(C, BFS, FlyAsh, W, SP, CA, FA, A) {
  const baseline = predict(C, BFS, FlyAsh, W, SP, CA, FA, A);
  const vals = { C, BFS, FlyAsh, W, SP, CA, FA, A };
  const labels = {
    C: 'Cement', BFS: 'Blast Furnace Slag', FlyAsh: 'Fly Ash',
    W: 'Water', SP: 'Superplasticizer', CA: 'Coarse Aggregate',
    FA: 'Fine Aggregate', A: 'Age',
  };
  const delta = 0.12;

  const results = paramKeys.map(id => {
    const { min, max } = Norm[id];
    const rng = max - min;
    const v = vals[id];
    const d = v === 0 ? rng * 0.06 : Math.abs(v) * delta;
    const lowVal  = clip(v - d, min, max);
    const highVal = clip(v + d, min, max);

    function evalWith(newVal) {
      const a = { ...vals, [id]: newVal };
      return predict(a.C, a.BFS, a.FlyAsh, a.W, a.SP, a.CA, a.FA, a.A);
    }

    return {
      label:     labels[id],
      lowDelta:  evalWith(lowVal)  - baseline,
      highDelta: evalWith(highVal) - baseline,
      lowVal, highVal,
    };
  });

  results.sort((a, b) =>
    (Math.abs(b.highDelta) + Math.abs(b.lowDelta)) -
    (Math.abs(a.highDelta) + Math.abs(a.lowDelta))
  );

  return { baseline, results };
}
