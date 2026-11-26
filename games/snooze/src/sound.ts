// Soft sounds made on the spot: a plop for a miss, a pop for a hit, a little
// rising tune when a creature wakes, a short fanfare at the end. If audio
// is unavailable the game stays quiet.

let ctx: AudioContext | null = null;

// Browsers only allow sound after a tap; the first tap on a grid calls this.
export const unlockSound = (): void => {
    try {
        ctx ??= new AudioContext();
        void ctx.resume();
    } catch {
        ctx = null;
    }
};

const tone = (from: number, to: number, length: number, type: OscillatorType, volume: number, delay = 0) => {
    if (!ctx || ctx.state !== "running") return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + length);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + length + 0.05);
};

export const plop = () => tone(420, 180, 0.18, "sine", 0.18);

export const pop = () => tone(520, 900, 0.09, "triangle", 0.2);

export const wake = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.16, "triangle", 0.14, i * 0.08));

export const fanfare = () => [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.22, "triangle", 0.15, i * 0.11));
