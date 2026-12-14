// Molly's sounds. The built-in ones are synthesized with WebAudio, so the app ships no audio
// files. Users can also pick their own recording for the click, meow and purr from the menu;
// main.js sends those files here and they replace the built-in sound.
window.Sound = (() => {
  let ctx = null;
  let master = null;
  let noise = null;
  // Three separate volume knobs: cat (meows, purrs, chirps), key (typing taps), mouse (clicks).
  const volumes = { cat: 0.7, key: 0.5, mouse: 0.6 };
  const bus = {};
  const custom = {}; // kind -> AudioBuffer

  function audio() {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 1;
      master.connect(ctx.destination);
      for (const name of Object.keys(volumes)) {
        bus[name] = ctx.createGain();
        bus[name].gain.value = curve(volumes[name]);
        bus[name].connect(master);
      }
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function env(g, t, peak, attack, end) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + end);
  }

  // ---------------------------------------------------------- your own recordings

  async function setCustom(kind, bytes) {
    if (!bytes) { delete custom[kind]; return; }
    const c = audio();
    try {
      const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
      custom[kind] = await c.decodeAudioData(copy);
    } catch (err) {
      delete custom[kind];
      console.error(`Could not read the ${kind} sound file:`, err);
    }
  }

  function playCustom(kind) {
    const buf = custom[kind];
    if (!buf) return false;
    const c = audio();
    const src = c.createBufferSource();
    src.buffer = buf;
    // tiny pitch variation so repeated sounds don't feel robotic
    src.playbackRate.value = kind === 'click' ? 1 : 0.96 + Math.random() * 0.08;
    src.connect(kind === 'click' ? bus.mouse : bus.cat);
    src.start();
    return true;
  }

  // ---------------------------------------------------------- key taps

  function tap() {
    const c = audio();
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noise;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800 + Math.random() * 1400;
    bp.Q.value = 3;
    const g = c.createGain();
    env(g, t, 0.2, 0.002, 0.045);
    src.connect(bp).connect(g).connect(bus.key);
    src.start(t, Math.random() * 0.5);
    src.stop(t + 0.06);

    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(170 + Math.random() * 40, t);
    o.frequency.exponentialRampToValueAtTime(90, t + 0.05);
    const og = c.createGain();
    env(og, t, 0.16, 0.002, 0.06);
    o.connect(og).connect(bus.key);
    o.start(t);
    o.stop(t + 0.07);
  }

  // ---------------------------------------------------------- mouse clicks

  const CLICKS = {
    // a muffled, cushioned click
    soft(c, t) {
      const src = c.createBufferSource();
      src.buffer = noise;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1400;
      const g = c.createGain();
      env(g, t, 0.35, 0.002, 0.05);
      src.connect(lp).connect(g).connect(bus.mouse);
      src.start(t, Math.random() * 0.5);
      src.stop(t + 0.06);
    },
    // a round bubble "pop"
    pop(c, t) {
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(900 + Math.random() * 120, t);
      o.frequency.exponentialRampToValueAtTime(220, t + 0.06);
      const g = c.createGain();
      env(g, t, 0.35, 0.003, 0.08);
      o.connect(g).connect(bus.mouse);
      o.start(t);
      o.stop(t + 0.09);
    },
    // a crisp, bright tick
    tick(c, t) {
      const o = c.createOscillator();
      o.type = 'square';
      o.frequency.value = 2600;
      const hp = c.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1500;
      const g = c.createGain();
      env(g, t, 0.08, 0.001, 0.02);
      o.connect(hp).connect(g).connect(bus.mouse);
      o.start(t);
      o.stop(t + 0.025);
    },
  };

  function click(style) {
    if (style === 'off') return;
    if (style === 'custom' && playCustom('click')) return;
    const c = audio();
    (CLICKS[style] || CLICKS.soft)(c, c.currentTime);
  }

  // ---------------------------------------------------------- meows

  const VOICES = {
    kitten: { base: [820, 980], dur: [0.32, 0.45], up: 1.25, down: 0.85, formant: [900, 2000, 1000], vib: 9 },
    molly: { base: [470, 620], dur: [0.5, 0.75], up: 1.3, down: 0.7, formant: [600, 1500, 700], vib: 7 },
    deep: { base: [300, 380], dur: [0.7, 0.95], up: 1.35, down: 0.65, formant: [450, 1100, 500], vib: 5 },
  };

  function meow(voice) {
    if (voice === 'custom' && playCustom('meow')) return;
    const v = VOICES[voice] || VOICES.molly;
    const c = audio();
    const t = c.currentTime + 0.01;
    const d = v.dur[0] + Math.random() * (v.dur[1] - v.dur[0]);
    const base = v.base[0] + Math.random() * (v.base[1] - v.base[0]);

    const osc = c.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(base * 0.85, t);
    osc.frequency.linearRampToValueAtTime(base * v.up, t + d * 0.3);
    osc.frequency.linearRampToValueAtTime(base * v.down, t + d);

    const vib = c.createOscillator();
    vib.frequency.value = v.vib;
    const vibAmt = c.createGain();
    vibAmt.gain.value = base * 0.02;
    vib.connect(vibAmt).connect(osc.frequency);

    // the "mi-aa-ow" comes from sweeping a vowel-like formant
    const f1 = c.createBiquadFilter();
    f1.type = 'bandpass';
    f1.Q.value = 4;
    f1.frequency.setValueAtTime(v.formant[0], t);
    f1.frequency.linearRampToValueAtTime(v.formant[1], t + d * 0.35);
    f1.frequency.linearRampToValueAtTime(v.formant[2], t + d);
    const f2 = c.createBiquadFilter();
    f2.type = 'bandpass';
    f2.Q.value = 6;
    f2.frequency.value = v.formant[1] * 1.8;
    const f2g = c.createGain();
    f2g.gain.value = 0.5;

    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(1.6, t + 0.05);
    g.gain.linearRampToValueAtTime(1.1, t + d * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);

    osc.connect(f1).connect(g);
    osc.connect(f2).connect(f2g).connect(g);
    g.connect(bus.cat);
    osc.start(t);
    vib.start(t);
    osc.stop(t + d + 0.05);
    vib.stop(t + d + 0.05);
  }

  function chirp(voice) {
    const pitch = voice === 'kitten' ? 1.4 : voice === 'deep' ? 0.7 : 1;
    const c = audio();
    const t = c.currentTime + 0.01;
    const o = c.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(650 * pitch, t);
    o.frequency.exponentialRampToValueAtTime(1100 * pitch, t + 0.12);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1200 * pitch;
    bp.Q.value = 2;
    const g = c.createGain();
    env(g, t, 0.6, 0.02, 0.18);
    o.connect(bp).connect(g).connect(bus.cat);
    o.start(t);
    o.stop(t + 0.2);
  }

  // ---------------------------------------------------------- purrs

  const PURRS = {
    soft: { cutoff: 320, rate: 25, level: 1.4 },
    deep: { cutoff: 200, rate: 20, level: 1.9 },
  };

  function purr(voice, duration = 1.6) {
    if (voice === 'custom' && playCustom('purr')) return;
    const p = PURRS[voice] || PURRS.soft;
    const c = audio();
    const t = c.currentTime + 0.01;
    const src = c.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = p.cutoff;

    // amplitude flutter at ~20-25 Hz is what makes it sound like a purr
    const flutter = c.createGain();
    flutter.gain.value = 0.5;
    const lfo = c.createOscillator();
    lfo.frequency.value = p.rate + Math.random() * 4;
    const lfoAmt = c.createGain();
    lfoAmt.gain.value = 0.5;
    lfo.connect(lfoAmt).connect(flutter.gain);

    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(p.level, t + 0.25);
    g.gain.setValueAtTime(p.level, t + duration - 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    src.connect(lp).connect(flutter).connect(g).connect(bus.cat);
    src.start(t);
    lfo.start(t);
    src.stop(t + duration + 0.05);
    lfo.stop(t + duration + 0.05);
  }

  // Sliders feel more even with a squared curve (ears hear loudness roughly logarithmically).
  function curve(v) {
    const x = Math.max(0, Math.min(1, Number(v) || 0));
    return x * x * 1.4;
  }

  function setVolumes(v) {
    for (const name of Object.keys(volumes)) {
      if (typeof v[name] === 'number') volumes[name] = v[name];
      if (bus[name]) bus[name].gain.value = curve(volumes[name]);
    }
  }

  return { tap, click, meow, chirp, purr, setVolumes, setCustom };
})();
