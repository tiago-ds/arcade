import type { Chip } from "../board";
import { css } from "../colour";
import { h } from "../../../../shared/dom";
import { cluesGiven, currentRound, guesser, lockIn } from "../game";
import { renderWall } from "../wall";
import { type Screen, roundLabel, stage } from "./layout";

export const guessScreen: Screen = (state, act) => {
    const round = currentRound(state);
    const second = cluesGiven(state) === 2;
    let picked: Chip | null = round.first;

    const lock = h(
        "button",
        {
            class: "btn",
            attrs: { type: "button", disabled: picked === null },
            on: { click: () => picked && act(lockIn(state, picked)) },
        },
        second && picked === round.first ? "Keep it here" : "Lock it in"
    );

    // A finger covers the chip it taps, so the dock repeats the pick.
    const swatch = h("div", {
        class: "dock__pick",
        attrs: { "aria-hidden": "true" },
        style: picked ? { background: css(picked.colour) } : {},
    });
    if (picked) swatch.classList.add("dock__pick--set");

    const wall = () =>
        renderWall({ chips: state.chips, first: round.first, picked, onPick: choose });

    const choose = (chip: Chip) => {
        picked = chip;
        board.replaceWith((board = wall()));
        lock.disabled = false;
        swatch.style.background = css(chip.colour);
        swatch.classList.add("dock__pick--set");
        lock.textContent = second && chip === round.first ? "Keep it here" : "Lock it in";
        (board.querySelector("[aria-pressed='true']") as HTMLElement | null)?.focus({ preventScroll: true });
    };

    let board = wall();

    return stage(
        board,
        roundLabel(state),
        h("h2", { class: "lead" }, `${guesser(state)}, find it. The clue:`),
        h(
            "ol",
            { class: "clues" },
            ...round.clues.map((clue) => h("li", { class: "clues__word" }, clue))
        ),
        h(
            "p",
            { class: "lead" },
            second ? "Move your pick, or keep it where it is." : "Pick the chip you think it is."
        ),
        h("div", { class: "dock dock--row" }, swatch, lock)
    );
};
