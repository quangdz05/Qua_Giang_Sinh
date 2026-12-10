type AudioSettings = { backgroundFile: string; backgroundVolume: number; effectsVolume: number };

// All sound starts inside a real user gesture, including on iOS Safari.
// A local music file takes priority over the built-in instrumental arrangement.
export class ChristmasAudio {
  private context?: AudioContext;
  private musicBus?: GainNode;
  private effectsBus?: GainNode;
  private musicFile?: HTMLAudioElement;
  private scheduler?: ReturnType<typeof setInterval>;
  private nextBeat = 0;
  private beat = 0;
  private openTimers: ReturnType<typeof setTimeout>[] = [];
  private started = false;
  private usingFile = false;
  private settings: AudioSettings = { backgroundFile: '', backgroundVolume: .28, effectsVolume: .7 };
  onState: (playing: boolean) => void = () => {};
  onFileError: () => void = () => {};
  private notes = [
    76,76,76,0, 76,76,76,0, 76,79,72,74, 76,0,0,0,
    77,77,77,77, 77,76,76,76, 76,74,74,76, 74,0,79,0,
    76,76,76,0, 76,76,76,0, 76,79,72,74, 76,0,0,0,
    77,77,77,77, 77,76,76,76, 79,79,77,74, 72,0,0,0,
  ];
  private chords = [[48,52,55], [48,52,55], [48,52,55], [48,52,55], [53,57,60], [48,52,55], [50,53,57], [55,59,62], [48,52,55], [48,52,55], [48,52,55], [48,52,55], [53,57,60], [48,52,55], [55,59,62], [48,52,55]];

  constructor() {
    document.addEventListener('visibilitychange', () => {
      if (!this.context || !this.started) return;
      if (document.hidden) { this.musicFile?.pause(); void this.context.suspend(); }
      else { void this.context.resume().then(() => { this.nextBeat = this.context!.currentTime + .08; if (this.usingFile) void this.musicFile?.play().catch(() => {}); }).catch(() => {}); }
    });
  }

  async configure() {
    try {
      const result = await fetch(`${import.meta.env.BASE_URL}audio.json`);
      if (!result.ok) return;
      const data = await result.json();
      this.settings = {
        backgroundFile: typeof data.backgroundFile === 'string' ? data.backgroundFile : '',
        backgroundVolume: Number.isFinite(data.backgroundVolume) ? Math.min(1, Math.max(0, data.backgroundVolume)) : .28,
        effectsVolume: Number.isFinite(data.effectsVolume) ? Math.min(1, Math.max(0, data.effectsVolume)) : .7,
      };
      if (this.settings.backgroundFile) {
        this.musicFile = new Audio(new URL(this.settings.backgroundFile, new URL(import.meta.env.BASE_URL, location.href)).href);
        this.musicFile.loop = true; this.musicFile.preload = 'auto'; this.musicFile.volume = this.settings.backgroundVolume;
        this.musicFile.addEventListener('error', () => { this.usingFile = false; this.onFileError(); });
      }
    } catch { /* The offline instrumental remains available if the config cannot load. */ }
  }

  async start() {
    if (this.started && this.context?.state === 'running') return;
    if (!this.context) {
      this.context = new AudioContext();
      const limiter = this.context.createDynamicsCompressor(); limiter.threshold.value = -14; limiter.knee.value = 18; limiter.ratio.value = 5;
      limiter.connect(this.context.destination);
      this.musicBus = this.context.createGain(); this.musicBus.gain.value = this.settings.backgroundVolume; this.musicBus.connect(limiter);
      this.effectsBus = this.context.createGain(); this.effectsBus.gain.value = this.settings.effectsVolume; this.effectsBus.connect(limiter);
    }
    await this.context.resume();
    if (!this.started) {
      this.started = true; this.nextBeat = this.context.currentTime + .08;
      if (this.musicFile) {
        try { await this.musicFile.play(); this.usingFile = true; }
        catch { this.usingFile = false; this.onFileError(); }
      }
      this.scheduleMusic(); this.scheduler = setInterval(() => this.scheduleMusic(), 90);
    }
    this.onState(true);
  }

  private tone(frequency: number, time: number, duration: number, volume: number, bus: GainNode, type: OscillatorType = 'sine') {
    const c = this.context!;
    const voice = c.createOscillator(), envelope = c.createGain();
    voice.type = type; voice.frequency.setValueAtTime(frequency, time);
    envelope.gain.setValueAtTime(.0001, time); envelope.gain.exponentialRampToValueAtTime(Math.max(.0002, volume), time + .012);
    envelope.gain.exponentialRampToValueAtTime(.0001, time + duration);
    voice.connect(envelope); envelope.connect(bus); voice.start(time); voice.stop(time + duration + .04);
    voice.onended = () => { voice.disconnect(); envelope.disconnect(); };
    return voice;
  }
  private bell(note: number, time: number, volume: number, duration: number, bus: GainNode) {
    const frequency = 440 * 2 ** ((note - 69) / 12);
    this.tone(frequency, time, duration, volume, bus);
    this.tone(frequency * 2.002, time, duration * .55, volume * .22, bus);
    this.tone(frequency * 3.01, time, duration * .32, volume * .065, bus);
  }
  private noise(time: number, duration: number, volume: number, frequency: number, bus: GainNode, kind: BiquadFilterType = 'highpass') {
    const c = this.context!, buffer = c.createBuffer(1, Math.ceil(c.sampleRate * duration), c.sampleRate);
    const values = buffer.getChannelData(0);
    for (let i = 0; i < values.length; i++) values[i] = Math.random() * 2 - 1;
    const source = c.createBufferSource(), filter = c.createBiquadFilter(), gain = c.createGain();
    source.buffer = buffer; filter.type = kind; filter.frequency.value = frequency; filter.Q.value = .8;
    gain.gain.setValueAtTime(.0001, time); gain.gain.exponentialRampToValueAtTime(Math.max(.0002, volume), time + .008); gain.gain.exponentialRampToValueAtTime(.0001, time + duration);
    source.connect(filter); filter.connect(gain); gain.connect(bus); source.start(time); source.stop(time + duration);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
  }
  private scheduleMusic() {
    if (!this.context || this.context.state !== 'running' || document.hidden) return;
    if (this.nextBeat < this.context.currentTime) this.nextBeat = this.context.currentTime + .03;
    while (this.nextBeat < this.context.currentTime + .2) {
      if (!this.usingFile) {
        const note = this.notes[this.beat % this.notes.length], time = this.nextBeat;
        if (note) this.bell(note, time, .17, .95, this.musicBus!);
        if (this.beat % 4 === 0) {
          const chord = this.chords[Math.floor(this.beat / 4) % this.chords.length];
          chord.forEach((n, i) => this.tone(440 * 2 ** ((n - 69) / 12), time + i * .025, 1.45, .032, this.musicBus!, 'triangle'));
        }
        if (this.beat % 2 === 1) this.noise(time, .065, .022, 7200, this.musicBus!);
      }
      this.beat++; this.nextBeat += .34;
    }
  }
  private ready() { return this.started && this.context?.state === 'running' && !document.hidden; }
  shake() {
    if (!this.ready()) return;
    const t = this.context!.currentTime;
    for (let i = 0; i < 6; i++) {
      this.noise(t + i * .11, .11, .075, 3400 + i * 300, this.effectsBus!);
      this.bell([88,91,95,88,95,100][i], t + i * .11, .08, .3, this.effectsBus!);
    }
    const whoosh = this.tone(240, t, .45, .06, this.effectsBus!, 'triangle');
    whoosh.frequency.exponentialRampToValueAtTime(85, t + .42);
  }
  land(intensity = 1) {
    if (!this.ready()) return;
    const t = this.context!.currentTime;
    const thump = this.tone(135, t, .18, .11 * intensity, this.effectsBus!);
    thump.frequency.exponentialRampToValueAtTime(47, t + .16);
    this.noise(t, .15, .07 * intensity, 750, this.effectsBus!, 'lowpass');
    this.bell(91, t + .035, .035 * intensity, .26, this.effectsBus!);
  }
  open() {
    if (!this.ready()) return;
    this.cancelOpen();
    const c = this.context!, t = c.currentTime;
    this.musicBus!.gain.cancelScheduledValues(t); this.musicBus!.gain.setTargetAtTime(this.settings.backgroundVolume * .35, t, .12);
    if (this.usingFile && this.musicFile) this.musicFile.volume = this.settings.backgroundVolume * .35;
    // Paper/ribbon rustle, lid pop, then a rising, resolving music-box chime.
    this.noise(t + .05, .25, .055, 1800, this.effectsBus!, 'bandpass');
    this.noise(t + .46, .075, .13, 950, this.effectsBus!, 'bandpass');
    const pop = this.tone(370, t + .46, .14, .12, this.effectsBus!, 'triangle'); pop.frequency.exponentialRampToValueAtTime(160, t + .59);
    [79,83,86,91,95].forEach((note, i) => this.bell(note, t + .67 + i * .115, .16 - i * .012, 1.5, this.effectsBus!));
    this.noise(t + .7, .55, .035, 6500, this.effectsBus!);
    this.openTimers.push(setTimeout(() => this.restoreMusic(), 2100));
  }
  private restoreMusic() {
    if (!this.context) return;
    this.musicBus!.gain.setTargetAtTime(this.settings.backgroundVolume, this.context.currentTime, .3);
    if (this.musicFile) this.musicFile.volume = this.settings.backgroundVolume;
  }
  cancelOpen() { this.openTimers.forEach(clearTimeout); this.openTimers = []; this.restoreMusic(); }
  dispose() { clearInterval(this.scheduler); this.cancelOpen(); this.musicFile?.pause(); void this.context?.close(); }
}
