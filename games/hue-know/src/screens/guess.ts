import type { Chip } from "../board";
import { css } from "../colour";
import { h } from "../../../../shared/dom";
import { cluesGiven, currentRound, guesser, lockIn } from "../game";
import { renderWall } from "../wall";
import { t } from "../strings";
import { type Screen, playerName, roundLabel, stage } from "./layout";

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
        second && picked === round.first ? t("keepIt") : t("lockIn")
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
        lock.textContent = second && chip === round.first ? t("keepIt") : t("lockIn");
        (board.querySelector("[aria-pressed='true']") as HTMLElement | null)?.focus({ preventScroll: true });
    };

    let board = wall();

    return stage(
        board,
        roundLabel(state),
        h("h2", { class: "lead" }, t("findIt")(playerName(state, guesser(state)))),
        h(
            "ol",
            { class: "clues" },
            ...round.clues.map((clue) => h("li", { class: "clues__word" }, clue))
        ),
        h(
            "p",
            { class: "lead" },
            second ? t("moveLead") : t("pickLead")
        ),
        h("div", { class: "dock dock--row" }, swatch, lock)
    );
};
