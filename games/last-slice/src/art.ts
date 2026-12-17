// The drawings: the ants, painted like board-game pawns, and the slice.

export type Colour = "red" | "black" | "blue" | "purple";

// Each ant's paint: the body, and a darker shade for the base and antennae.
const PAINT: Record<Colour, [string, string]> = {
	red: ["#d23a22", "#7a1a0d"],
	black: ["#2e2724", "#0f0c0b"],
	blue: ["#2f6fd0", "#163f80"],
	purple: ["#7c4bb0", "#3f2063"],
};

// The colours by seat, going round the board from the bottom left; two
// players are red and black.
export const COLOURS: Colour[] = ["red", "blue", "black", "purple"];

export const pawnSvg = (colour: Colour) => {
	const [body, dark] = PAINT[colour];
	return `<svg viewBox="0 0 48 48" aria-hidden="true" class="pawn-art">
<g fill="none" stroke="${dark}" stroke-width="2.4" stroke-linecap="round"><path d="M20 8Q17 2 13 2M28 8Q31 2 35 2"/></g>
<circle cx="13" cy="2" r="2.2" fill="${dark}"/><circle cx="35" cy="2" r="2.2" fill="${dark}"/>
<path d="M13 42Q13 28 24 23Q35 28 35 42Z" fill="${body}"/>
<rect x="9" y="39" width="30" height="7" rx="3.5" fill="${dark}"/>
<circle cx="24" cy="14" r="9.5" fill="${body}"/>
<path d="M17 31Q19 27 22 26" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="0.35"/>
<circle cx="19.5" cy="10.5" r="2.2" fill="#fff" opacity="0.35"/>
<circle cx="20.5" cy="14" r="2.9" fill="#fff"/><circle cx="27.5" cy="14" r="2.9" fill="#fff"/>
<circle cx="20.7" cy="14.5" r="1.5" fill="#1b1512"/><circle cx="27.7" cy="14.5" r="1.5" fill="#1b1512"/>
</svg>`;
};

export const SLICE = `<svg viewBox="0 0 40 40" aria-hidden="true" class="slice-art">
<path d="M5 10Q20 2 35 10L21.5 37Q20 39.5 18.5 37Z" fill="#ffcf4a"/>
<path d="M4 10Q20 0 36 10" fill="none" stroke="#c77b33" stroke-width="6.5" stroke-linecap="round"/>
<path d="M8 7.5Q20 2 32 7.5" fill="none" stroke="#e39b52" stroke-width="2" stroke-linecap="round"/>
<g fill="#d23a22"><circle cx="15" cy="17" r="3.8"/><circle cx="25.5" cy="18.5" r="3.8"/><circle cx="20" cy="27.5" r="3.2"/></g>
<g fill="#ff8a6e"><circle cx="14" cy="16" r="1.1"/><circle cx="24.5" cy="17.5" r="1.1"/></g>
<path d="M18 21q3-3 5 0q-3 2-5 0z" fill="#3f8f3a"/>
</svg>`;

export const COMPUTER = `<svg viewBox="0 0 24 24" aria-hidden="true" class="computer-art" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>`;
