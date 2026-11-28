/**
 * Dots that wander around the hold button and sink into it while you hold.
 *
 * It's there so the screen isn't dead, without giving anything to count:
 * - each dot's velocity takes a damped random walk, so there's no rhythm;
 * - the button's pull is random on every hold and drifts during it, so
 *   how fast dots arrive says nothing about elapsed time;
 * - a dot that sinks in is replaced at the edge, so the count stays about
 *   the same and can't be read as a progress bar.
 */

// Site palette plus the amber used for feedback elsewhere in the arcade.
// No --light (#f6eefb): it vanishes on the card (#f3edf8).
const COLORS = ["#3d1860", "#e9b949", "#bb99cd", "#643579", "#e9b949", "#bb99cd"];
const COUNT = 26;
const IDLE_ALPHA = 0.55;
const HOLD_ALPHA = 0.9;
/* The button's border is decoration; dots sink once past it. */
const BORDER = 10;

type Dot = {
	x: number;
	y: number;
	vx: number;
	vy: number;
	size: number;
	base: number;
	alpha: number;
	color: string;
	sinking: boolean;
};

type Wave = Array<{ f: number; p: number; a: number }>;

/** A few sines at random, unrelated speeds: smooth, never repeating. */
function makeWave(): Wave {
	return Array.from({ length: 3 }, () => ({
		f: 0.05 + Math.random() * 0.22,
		p: Math.random() * Math.PI * 2,
		a: 0.4 + Math.random(),
	}));
}

function sample(wave: Wave, t: number): number {
	let sum = 0;
	let weight = 0;
	for (const { f, p, a } of wave) {
		sum += a * Math.sin(2 * Math.PI * f * t + p);
		weight += a;
	}
	return sum / weight;
}

export class Drift {
	#ctx: CanvasRenderingContext2D;
	#dots: Dot[] = [];
	#w = 0;
	#h = 0;
	#cx = 0;
	#cy = 0;
	#inner = 0;
	#raf = 0;
	#last = 0;
	#startedAt = 0;
	#running = false;
	#pull = 0;
	#swirl = 0;
	#pullWave: Wave = makeWave();
	#swirlWave: Wave = makeWave();
	#still = matchMedia("(prefers-reduced-motion: reduce)").matches;

	constructor(
		private canvas: HTMLCanvasElement,
		private button: HTMLElement,
	) {
		this.#ctx = canvas.getContext("2d")!;
		new ResizeObserver(() => this.#resize()).observe(canvas);
	}

	/** Start moving. `at` is the press event's timeStamp. */
	start(at: number) {
		if (this.#still || this.#w === 0) return;
		this.#running = true;
		this.#startedAt = at;
		this.#last = at;
		this.#pull = 30 + Math.random() * 40;
		this.#swirl = 10 + Math.random() * 25;
		this.#pullWave = makeWave();
		this.#swirlWave = makeWave();
		this.#raf = requestAnimationFrame(this.#tick);
	}

	/** Freeze where everything is. */
	stop() {
		this.#running = false;
		cancelAnimationFrame(this.#raf);
		for (const dot of this.#dots) {
			dot.vx = 0;
			dot.vy = 0;
		}
		this.#draw();
	}

	#resize() {
		const box = this.canvas.getBoundingClientRect();
		if (box.width === 0) return;
		const dpr = window.devicePixelRatio || 1;
		this.canvas.width = Math.round(box.width * dpr);
		this.canvas.height = Math.round(box.height * dpr);
		this.#ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

		const btn = this.button.getBoundingClientRect();
		this.#cx = btn.left - box.left + btn.width / 2;
		this.#cy = btn.top - box.top + btn.height / 2;
		this.#inner = btn.width / 2 - BORDER;

		const first = this.#w === 0;
		this.#w = box.width;
		this.#h = box.height;
		if (first) {
			this.#dots = Array.from({ length: COUNT }, (_, i) => this.#spawn(i, true));
		} else {
			for (const dot of this.#dots) {
				dot.x = Math.min(dot.x, this.#w - dot.size);
				dot.y = Math.min(dot.y, this.#h - dot.size);
			}
		}
		this.#draw();
	}

	/** A new dot outside the button: anywhere at first, later at an edge. */
	#spawn(i: number, anywhere: boolean): Dot {
		let x = 0;
		let y = 0;
		for (let tries = 0; tries < 20; tries++) {
			if (anywhere) {
				x = Math.random() * this.#w;
				y = Math.random() * this.#h;
			} else {
				const side = Math.floor(Math.random() * 4);
				x = side === 0 ? 0 : side === 1 ? this.#w : Math.random() * this.#w;
				y = side === 2 ? 0 : side === 3 ? this.#h : Math.random() * this.#h;
			}
			if (Math.hypot(x - this.#cx, y - this.#cy) > this.#inner + 24) break;
		}
		const size = 6 + Math.random() * 9;
		return {
			x,
			y,
			vx: 0,
			vy: 0,
			size,
			base: size,
			alpha: anywhere ? IDLE_ALPHA : 0,
			color: COLORS[i % COLORS.length],
			sinking: false,
		};
	}

	#tick = (now: number) => {
		if (!this.#running) return;
		const dt = Math.min(0.05, (now - this.#last) / 1000);
		this.#last = now;
		this.#step(dt, (now - this.#startedAt) / 1000);
		this.#draw();
		this.#raf = requestAnimationFrame(this.#tick);
	};

	#step(dt: number, t: number) {
		// Ease in over the first moments so the press doesn't jolt.
		const energy = Math.min(1, t / 0.7);
		const pull = this.#pull * (0.55 + 0.45 * sample(this.#pullWave, t)) * energy;

		this.#dots.forEach((dot, i) => {
			const r = dot.size / 2;
			const dx = this.#cx - (dot.x + r);
			const dy = this.#cy - (dot.y + r);
			const dist = Math.max(1, Math.hypot(dx, dy));
			const swirl = this.#swirl * sample(this.#swirlWave, t + i);
			const jitter = 240 * energy;

			dot.vx = dot.vx * 0.965 + ((dx / dist) * pull - (dy / dist) * swirl + (Math.random() - 0.5) * jitter) * dt;
			dot.vy = dot.vy * 0.965 + ((dy / dist) * pull + (dx / dist) * swirl + (Math.random() - 0.5) * jitter) * dt;
			dot.x += dot.vx * dt;
			dot.y += dot.vy * dt;

			if (dist < this.#inner) dot.sinking = true;
			if (dot.sinking) {
				dot.size = Math.max(0, dot.size - dot.base * 1.4 * dt);
				dot.alpha = Math.max(0, dot.alpha - 1.2 * dt);
				if (dot.size < 1 || dot.alpha === 0) this.#dots[i] = this.#spawn(i, false);
			} else {
				dot.alpha = Math.min(HOLD_ALPHA, dot.alpha + 1.5 * dt);
			}
		});
	}

	#draw() {
		const ctx = this.#ctx;
		ctx.clearRect(0, 0, this.#w, this.#h);
		for (const dot of this.#dots) {
			const r = dot.size / 2;
			ctx.globalAlpha = this.#running ? dot.alpha : Math.min(dot.alpha, IDLE_ALPHA);
			ctx.fillStyle = dot.color;
			ctx.beginPath();
			ctx.arc(dot.x + r, dot.y + r, r, 0, Math.PI * 2);
			ctx.fill();
		}
		ctx.globalAlpha = 1;
	}
}
