import { css } from "../colour";
import { h } from "../../../../shared/dom";
import { cueGiver, currentRound, guesser, peeked } from "../game";
import { renderWall } from "../wall";
import { type Screen, holdToPeek, roundLabel, stage } from "./layout";

export const peekScreen: Screen = (state, act) => {
    const round = currentRound(state);
    let root: HTMLElement;

    root = stage(
        renderWall({ chips: state.chips, secret: round.secret }),
        roundLabel(state),
        h("h2", { class: "heading" }, `${cueGiver(state)}, you give the clues.`),
        h("p", { class: "lead" }, `${guesser(state)}, look away from the screen.`),
        h("div", { class: "swatch", style: { background: css(round.secret.colour) }, attrs: { "aria-hidden": "true" } }),
        // On a phone the dock sits at the bottom of the screen, in thumb reach.
        h(
            "div",
            { class: "dock" },
            holdToPeek(() => root, "Hold to see your colour"),
            h(
                "button",
                { class: "btn", attrs: { type: "button", "data-autofocus": true }, on: { click: () => act(peeked(state)) } },
                "Got it"
            )
        )
    );

    return root;
};
