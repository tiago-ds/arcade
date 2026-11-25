// A match as plain data: who played, how long it runs and how each round went.

export type Side = "left" | "right";

export type Round = {
    winner: Side;
    // "early": the loser pressed before the signal (or guessed it).
    reason: "faster" | "early";
    // Reaction times in ms; null when that player did not press in time.
    times: Record<Side, number | null>;
};

export type Match = {
    names: Record<Side, string>;
    bestOf: number;
    rounds: Round[];
};

export const SIDES: Side[] = ["left", "right"];

export const other = (side: Side): Side => (side === "left" ? "right" : "left");

export const winsNeeded = (match: Match): number => Math.ceil(match.bestOf / 2);

export const wins = (match: Match, side: Side): number =>
    match.rounds.filter((round) => round.winner === side).length;

export const matchWinner = (match: Match): Side | null =>
    SIDES.find((side) => wins(match, side) >= winsNeeded(match)) ?? null;

export const bestTime = (match: Match, side: Side): number | null => {
    const times = match.rounds
        .map((round) => round.times[side])
        .filter((time): time is number => time !== null);
    return times.length ? Math.min(...times) : null;
};
