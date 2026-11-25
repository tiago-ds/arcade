import { css } from "../colour";
import { MAX_POINTS, RINGS } from "../constants";
import { h } from "../../../../shared/dom";
import { currentRound, isLastRound, next, total } from "../game";
import { paintCard } from "../paint";
import { renderWall } from "../wall";
import { t } from "../strings";
import { type Screen, roundLabel, stage } from "./layout";

const ringText = (ring: number): string =>
    [t("ringNone"), t("ringInner"), t("ringMiddle"), t("ringOuter")][ring];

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
                h("p", { class: "result__label" }, t("yourPick")),
                h("p", { class: "result__ring" }, ringText(round.ring))
            )
        ),
        h("p", { class: "lead" }, t("team")(total(state), MAX_POINTS)),
        h(
            "div",
            { class: "dock" },
            h(
                "button",
                { class: "btn", attrs: { type: "button", "data-autofocus": true }, on: { click: () => act(next(state)) } },
                isLastRound(state) ? t("seeShop") : t("swapSeats")
            )
        )
    );
};
