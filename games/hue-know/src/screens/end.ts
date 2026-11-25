import { MAX_POINTS } from "../constants";
import { h } from "../../../../shared/dom";
import { newPlayers, playAgain, total } from "../game";
import { paintCard } from "../paint";
import { langSwitch } from "../../../../shared/i18n";
import { type Rating, t } from "../strings";
import { type Screen, playerName } from "./layout";

const rating = (points: number): Rating => {
    if (points >= 13) return "spotOn";
    if (points >= 9) return "goodEye";
    if (points >= 5) return "warmer";
    return "aisle";
};

export const endScreen: Screen = (state, act) => {
    const points = total(state);

    return h(
        "div",
        { class: "end" },
        h("p", { class: "kicker" }, t("players")(playerName(state, 0).toUpperCase(), playerName(state, 1).toUpperCase())),
        h("h2", { class: "end__heading" }, t("yourShop")),
        h(
            "p",
            { class: "end__score" },
            h("strong", {}, t("outOf")(points, MAX_POINTS)),
            ` ${t(rating(points))}`
        ),
        h(
            "ol",
            { class: "end__chips" },
            ...state.rounds.map((round) =>
                h(
                    "li",
                    { class: "end__chip" },
                    paintCard(round, "small"),
                    h("p", { class: "end__points" }, t("points")(round.points))
                )
            )
        ),
        h(
            "div",
            { class: "end__actions" },
            h("button", { class: "btn", attrs: { type: "button", "data-autofocus": true }, on: { click: () => act(playAgain(state)) } }, t("playAgain")),
            h("button", { class: "btn btn--quiet", attrs: { type: "button" }, on: { click: () => act(newPlayers(state)) } }, t("newPlayers"))
        ),
        langSwitch()
    );
};
