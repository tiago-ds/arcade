// Small sounds made on the spot: a soft tap for a step, a wooden knock for a
// stick, a little tune when an ant reaches the slice. If audio is
// unavailable the game stays quiet.

let ctx: AudioContext | null = null;

// Browsers only allow sound after a tap; the first tap on the board calls this.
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

export const tap = () => tone(660, 520, 0.07, "sine", 0.14);

export const knock = () => {
	tone(240, 150, 0.08, "triangle", 0.22);
	tone(480, 300, 0.05, "square", 0.04);
};

export const slice = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.18, "triangle", 0.14, i * 0.09));
