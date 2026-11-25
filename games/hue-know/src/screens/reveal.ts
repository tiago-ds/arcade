import { css } from "../colour";
import { MAX_POINTS, RINGS } from "../constants";
import { h } from "../../../../shared/dom";
import { currentRound, isLastRound, next, total } from "../game";
import { paintCard } from "../paint";
import { renderWall } from "../wall";
import { type Screen, roundLabel, stage } from "./layout";

export const RING_TEXT = [
    "Outside the rings · 0 points",
    "Inner ring · 3 points",
    "Middle ring · 2 points",
    "Outer ring · 1 point",
];

export const revealScreen: Screen = (state, act) => {
    const round = currentRound(state);

    return stage(
        renderWall({
            chips: state.chips,
            secret: round.secret,
            rings: RINGS,
            first: round.first,
            picked: round.final,
        }),
        roundLabel(state),
        paintCard(round, "large"),
        h(
            "div",
            { class: "result" },
            round.final &&
                h("div", { class: "result__pick", style: { background: css(round.final.colour) }, attrs: { "aria-hidden": "true" } }),
            h(
                "div",
                {},
                h("p", { class: "result__label" }, "Your pick"),
                h("p", { class: "result__ring" }, RING_TEXT[round.ring])
            )
        ),
        h("p", { class: "lead" }, `Team: ${total(state)} of ${MAX_POINTS}`),
        h(
            "div",
            { class: "dock" },
            h(
                "button",
                { class: "btn", attrs: { type: "button", "data-autofocus": true }, on: { click: () => act(next(state)) } },
                isLastRound(state) ? "See your paint shop" : "Swap seats"
            )
        )
    );
};
