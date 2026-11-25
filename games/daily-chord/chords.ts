export const NOTE_NAMES = [
	"C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B",
] as const;

export type Quality = {
	id: string;
	label: string;
	suffix: string;
	/* How the answer reads in a sentence: "C♯ major", "C♯7". */
	spoken: string;
	/* Semitones above the root, in role order: root, 3rd, 5th, 7th. */
	intervals: number[];
	/* Letter names above the root for each role, for spelling (sus4 = 3). */
	steps: number[];
};

// Symmetric chords (augmented, diminished 7th) and pairs that share notes
// (sus2/sus4, m7/6) are left out: two different answers would sound and
// score identically.
export const QUALITIES: Quality[] = [
	{ id: "maj", label: "Major", suffix: "", spoken: " major", intervals: [0, 4, 7], steps: [0, 2, 4] },
	{ id: "min", label: "Minor", suffix: "m", spoken: " minor", intervals: [0, 3, 7], steps: [0, 2, 4] },
	{ id: "dim", label: "Dim", suffix: "dim", spoken: " diminished", intervals: [0, 3, 6], steps: [0, 2, 4] },
	{ id: "sus4", label: "Sus4", suffix: "sus4", spoken: "sus4", intervals: [0, 5, 7], steps: [0, 3, 4] },
	{ id: "7", label: "7", suffix: "7", spoken: "7", intervals: [0, 4, 7, 10], steps: [0, 2, 4, 6] },
	{ id: "maj7", label: "Maj7", suffix: "maj7", spoken: " major 7", intervals: [0, 4, 7, 11], steps: [0, 2, 4, 6] },
	{ id: "m7", label: "m7", suffix: "m7", spoken: " minor 7", intervals: [0, 3, 7, 10], steps: [0, 2, 4, 6] },
];

export type Chord = { root: number; quality: string };

export type Mark = "hit" | "near" | "miss";

export const ALL_CHORDS: Chord[] = QUALITIES.flatMap((q) =>
	NOTE_NAMES.map((_, root) => ({ root, quality: q.id })),
);

export function qualityOf(chord: Chord): Quality {
	return QUALITIES.find((q) => q.id === chord.quality)!;
}

export function chordName(chord: Chord): string {
	return NOTE_NAMES[chord.root] + qualityOf(chord).suffix;
}

export function spokenName(chord: Chord): string {
	return NOTE_NAMES[chord.root] + qualityOf(chord).spoken;
}

const LETTERS = "CDEFGAB";
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
const ACCIDENTALS: Record<number, string> = { [-2]: "𝄫", [-1]: "♭", 0: "", 1: "♯", 2: "𝄪" };

/**
 * The chord's notes spelled the way a musician writes them: each role takes
 * the right letter, so C♯ major is C♯ E♯ G♯, not C♯ F A♭.
 */
export function spelledNotes(chord: Chord): string[] {
	const rootLetter = LETTERS.indexOf(NOTE_NAMES[chord.root][0]);
	const { intervals, steps } = qualityOf(chord);
	return intervals.map((interval, role) => {
		const letter = (rootLetter + steps[role]) % 7;
		const pc = (chord.root + interval) % 12;
		const offset = ((pc - LETTER_PC[letter] + 18) % 12) - 6;
		return LETTERS[letter] + ACCIDENTALS[offset];
	});
}

/** Pitch classes (0–11) of the chord, in role order. */
export function pitchClasses(chord: Chord): number[] {
	return qualityOf(chord).intervals.map((i) => (chord.root + i) % 12);
}

/** Root-position voicing from the octave starting at C3. */
export function frequencies(chord: Chord): number[] {
	const rootMidi = 48 + chord.root;
	return qualityOf(chord).intervals.map(
		(i) => 440 * Math.pow(2, (rootMidi + i - 69) / 12),
	);
}

/**
 * One mark per note of the guess: `hit` when the answer has that note in the
 * same role (root, 3rd, 5th, 7th), `near` when the answer has it in another
 * role, `miss` when the answer doesn't have it at all.
 */
export function score(guess: Chord, answer: Chord): Mark[] {
	const target = pitchClasses(answer);
	return pitchClasses(guess).map((pc, role) =>
		target[role] === pc ? "hit" : target.includes(pc) ? "near" : "miss",
	);
}

export function sameChord(a: Chord, b: Chord): boolean {
	return a.root === b.root && a.quality === b.quality;
}
