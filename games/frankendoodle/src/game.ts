// The game as plain data and pure steps; nothing here touches the DOM.

export type PartKind = "hat" | "head" | "body" | "tail" | "legs";

export type Point = [x: number, y: number];

// One pen stroke. A null colour is the eraser.
export type Stroke = { color: string | null; size: number; points: Point[] };

export type Part = { kind: PartKind; player: number; strokes: Stroke[] };

export type Creature = { parts: Part[]; name: string };

export type Setup = {
    players: string[];
    timer: boolean;
    // An empty theme means no theme.
    theme: string;
};

export type Phase = "setup" | "handover" | "draw" | "reveal" | "gallery";

export type State = {
    phase: Phase;
    setup: Setup;
    creature: Creature | null;
    // The part being drawn, counted from the top.
    part: number;
    // How many creatures this group has made.
    round: number;
};

const ORDER: PartKind[] = ["hat", "head", "body", "tail", "legs"];

// Head, body and legs always; a 4th player adds a tail or a hat at random,
// and a 5th adds both. Always in order from the top.
export const partsFor = (players: number, random: () => number = Math.random): PartKind[] => {
    const kinds: PartKind[] = ["head", "body", "legs"];
    if (players === 4) kinds.push(random() < 0.5 ? "tail" : "hat");
    if (players >= 5) kinds.push("tail", "hat");
    return ORDER.filter((kind) => kinds.includes(kind));
};

export const initialState = (setup: Setup): State => ({
    phase: "setup",
    setup,
    creature: null,
    part: 0,
    round: 0,
});

// Who draws what is shuffled for every creature. Players take the parts in
// turn down a shuffled order, so nobody draws two parts in a row and, with
// as many parts as players, everyone draws one.
export const assign = (players: number, parts: number, random: () => number = Math.random): number[] => {
    const order = Array.from({ length: players }, (_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
    }
    return Array.from({ length: parts }, (_, i) => order[i % players]);
};

const newCreature = (setup: Setup, random?: () => number): Creature => {
    const kinds = partsFor(setup.players.length, random);
    const who = assign(setup.players.length, kinds.length, random);
    return { name: "", parts: kinds.map((kind, i) => ({ kind, player: who[i], strokes: [] })) };
};

export const start = (state: State, setup: Setup, random?: () => number): State => ({
    ...state,
    setup,
    phase: "handover",
    creature: newCreature(setup, random),
    part: 0,
});

export const current = (state: State): Part => (state.creature as Creature).parts[state.part];

export const previous = (state: State): Part | null =>
    state.part > 0 ? (state.creature as Creature).parts[state.part - 1] : null;

export const isLastPart = (state: State): boolean =>
    state.part === (state.creature as Creature).parts.length - 1;

export const beginDrawing = (state: State): State => ({ ...state, phase: "draw" });

export const finishPart = (state: State, strokes: Stroke[]): State => {
    const creature = state.creature as Creature;
    const parts = creature.parts.map((part, i) => (i === state.part ? { ...part, strokes } : part));
    const done = isLastPart(state);
    return {
        ...state,
        creature: { ...creature, parts },
        phase: done ? "reveal" : "handover",
        part: done ? state.part : state.part + 1,
    };
};

export const rename = (state: State, name: string): State => ({
    ...state,
    creature: { ...(state.creature as Creature), name },
});

export const another = (state: State, random?: () => number): State => {
    const round = state.round + 1;
    return { ...state, round, phase: "handover", creature: newCreature(state.setup, random), part: 0 };
};

export const toSetup = (state: State): State => ({ ...state, phase: "setup" });
export const toGallery = (state: State): State => ({ ...state, phase: "gallery" });
