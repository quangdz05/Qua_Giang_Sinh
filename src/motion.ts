type Axes = { x: number | null; y: number | null; z: number | null };
type Vector = { x: number; y: number; z: number };
export type MotionSample = { acceleration?: Axes | null; accelerationIncludingGravity?: Axes | null };

function vector(axes?: Axes | null): Vector | null {
  if (!axes || ![axes.x, axes.y, axes.z].every(value => typeof value === 'number' && Number.isFinite(value))) return null;
  return { x: axes.x!, y: axes.y!, z: axes.z! };
}
const length = (v: Vector) => Math.hypot(v.x, v.y, v.z);

/** Detect two distinct pushes/reversals, rather than changes in vector length.
 * Opposite accelerations can have exactly the same length on iPhone.
 */
export class ShakeDetector {
  private previous: Vector | null = null;
  private gravity: Vector | null = null;
  private peak: Vector | null = null;
  private peakAt = -Infinity;
  private lastSampleAt = -Infinity;
  private lastShakeAt = -Infinity;

  reset() { this.previous = this.gravity = this.peak = null; this.peakAt = this.lastSampleAt = -Infinity; }

  sample(sample: MotionSample, now: number) {
    const linear = vector(sample.acceleration), raw = vector(sample.accelerationIncludingGravity);
    if (!linear && !raw) return false;
    const elapsed = now - this.lastSampleAt;
    if (elapsed > 800 || elapsed < 0) this.reset();
    this.lastSampleAt = now;
    let movement = linear;
    if (!movement && raw) {
      if (!this.gravity) this.gravity = { ...raw };
      const alpha = 1 - Math.exp(-Math.min(Math.max(elapsed, 8), 100) / 350);
      this.gravity.x += alpha * (raw.x - this.gravity.x);
      this.gravity.y += alpha * (raw.y - this.gravity.y);
      this.gravity.z += alpha * (raw.z - this.gravity.z);
      movement = { x: raw.x - this.gravity.x, y: raw.y - this.gravity.y, z: raw.z - this.gravity.z };
      if (this.previous) {
        const delta = { x: raw.x - this.previous.x, y: raw.y - this.previous.y, z: raw.z - this.previous.z };
        if (length(delta) > 5.5 && length(delta) > length(movement)) movement = delta;
      }
    }
    if (raw) this.previous = raw;
    if (!movement || now - this.lastShakeAt < 2300 || length(movement) < 4.5) return false;
    const age = now - this.peakAt;
    if (!this.peak || age > 700 || age < 0) { this.peak = movement; this.peakAt = now; return false; }
    if (age < 75) return false;
    const alignment = (movement.x * this.peak.x + movement.y * this.peak.y + movement.z * this.peak.z) / (length(movement) * length(this.peak));
    if (alignment < .35) {
      this.lastShakeAt = now; this.peak = null; this.peakAt = -Infinity; return true;
    }
    return false;
  }
}

export type MotionState = 'waiting' | 'requesting' | 'granted' | 'denied' | 'unavailable';
type MotionEnvironment = {
  available: boolean;
  requestPermission?: () => Promise<string>;
  attach: () => void;
  onState: (state: MotionState) => void;
};

/** Keep the permission request synchronous with a trusted click/touch activation.
 * NotAllowedError is retryable: never remove the gesture handler on that error.
 */
export class MotionAccess {
  state: MotionState = 'waiting';
  private environment: MotionEnvironment;
  constructor(environment: MotionEnvironment) {
    this.environment = environment;
    if (!environment.available) this.setState('unavailable');
    else if (!environment.requestPermission) this.grant();
  }
  private setState(state: MotionState) { this.state = state; this.environment.onState(state); }
  private grant() { this.environment.attach(); this.setState('granted'); }
  requestFromGesture(): Promise<void> {
    if (this.state !== 'waiting') return Promise.resolve();
    if (!this.environment.requestPermission) { this.grant(); return Promise.resolve(); }
    this.setState('requesting');
    let request: Promise<string>;
    try { request = this.environment.requestPermission(); }
    catch { this.setState('waiting'); return Promise.resolve(); }
    return request.then(result => {
      if (result === 'granted') this.grant(); else this.setState('denied');
    }).catch(() => { this.setState('waiting'); });
  }
}
