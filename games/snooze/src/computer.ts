// The computer's search. It only uses what a player could see: which
// squares it tried, whether each was a hit, and which creatures are found.
//
// For every creature still asleep it counts the places it could be, given
// those facts and the rules (no touching), and fires where the most places
// overlap. After a hit, places that cover the hit count far more, so it
// closes in. While searching it picks at random among the fairly good
// squares, not only the best: a fair opponent, not a perfect one, and never
// the same game twice.

import { type Rand, type Side, around, foundPieces, indexOf, squares } from "./game";
import { type Cell, type Size, posed, poses } from "./pieces";

// How often, while searching, it fires anywhere at all.
const HUNCH = 0.3;

export const computerShot = (size: Size, side: Side, rand: Rand = Math.random): number => {
    const known = squares(size, side);
    const found = foundPieces(size, side);
    // Hits on creatures not yet found.
    const open = known.map((sq) => sq === "hit");
    const hasOpen = open.some(Boolean);
    // Squares a creature can't use: tried and missed, found, or next to a
    // found creature.
    const blocked = known.map((sq) => sq === "miss" || sq === "found" || sq === "empty");

    const score = new Array<number>(size * size).fill(0);
    side.pieces.forEach((piece, i) => {
        if (found[i]) return;
        for (const pose of poses(piece.kind)) {
            const shape = posed(piece.kind, pose);
            const w = Math.max(...shape.map(([c]) => c)) + 1;
            const h = Math.max(...shape.map(([, r]) => r)) + 1;
            for (let r = 0; r + h <= size; r++) {
                for (let c = 0; c + w <= size; c++) {
                    const cells = shape.map(([dc, dr]) => indexOf(size, [c + dc, r + dr] as Cell));
                    if (cells.some((at) => blocked[at])) continue;
                    const mine = new Set(cells);
                    // An open hit right next to this place would belong to
                    // another creature touching it, which can't be.
                    if (cells.some((at) => around(size, at).some((n) => open[n] && !mine.has(n)))) continue;
                    const covered = cells.filter((at) => open[at]).length;
                    if (hasOpen && covered === 0) continue;
                    const weight = covered === 0 ? 1 : 40 ** covered;
                    for (const at of cells) if (known[at] === "unknown") score[at] += weight;
                }
            }
        }
    });

    const best = Math.max(...score);
    const unknown = known.map((sq, at) => (sq === "unknown" ? at : -1)).filter((at) => at >= 0);
    const anywhere = () => unknown[Math.floor(rand() * unknown.length)];
    // Now and then, while searching, a hunch: any square at all.
    if (best <= 0 || (!hasOpen && rand() < HUNCH)) return anywhere();
    const floor = hasOpen ? best : best * 0.4;
    const picks = score.map((s, at) => (s >= floor ? at : -1)).filter((at) => at >= 0);
    return picks[Math.floor(rand() * picks.length)];
};
