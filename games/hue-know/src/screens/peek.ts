import { css } from "../colour";
import { h } from "../../../../shared/dom";
import { cueGiver, currentRound, guesser, peeked } from "../game";
import { renderWall } from "../wall";
import { t } from "../strings";
import { type Screen, holdToPeek, playerName, roundLabel, stage } from "./layout";

export const peekScreen: Screen = (state, act) => {
    const round = currentRound(state);
    let root: HTMLElement;

    root = stage(
        renderWall({ chips: state.chips, secret: round.secret }),
        roundLabel(state),
        h("h2", { class: "heading" }, t("youGiveClues")(playerName(state, cueGiver(state)))),
        h("p", { class: "lead" }, t("lookAway")(playerName(state, guesser(state)))),
        h("div", { class: "swatch", style: { background: css(round.secret.colour) }, attrs: { "aria-hidden": "true" } }),
        // On a phone the dock sits at the bottom of the screen, in thumb reach.
        h(
            "div",
            { class: "dock" },
            holdToPeek(() => root, t("holdToSee")),
            h(
                "button",
                { class: "btn", attrs: { type: "button", "data-autofocus": true }, on: { click: () => act(peeked(state)) } },
                t("gotIt")
            )
        )
    );

    return root;
};
