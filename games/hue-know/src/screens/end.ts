import { MAX_POINTS } from "../constants";
import { h } from "../../../../shared/dom";
import { newPlayers, playAgain, total } from "../game";
import { paintCard } from "../paint";
import type { Screen } from "./layout";

const rating = (points: number): string => {
    if (points >= 13) return "Spot on.";
    if (points >= 9) return "A good eye.";
    if (points >= 5) return "Getting warmer.";
    return "Back to the paint aisle.";
};

export const endScreen: Screen = (state, act) => {
    const points = total(state);

    return h(
        "div",
        { class: "end" },
        h("p", { class: "kicker" }, `${state.players[0].toUpperCase()} AND ${state.players[1].toUpperCase()}`),
        h("h2", { class: "end__heading" }, "Your paint shop"),
        h(
            "p",
            { class: "end__score" },
            h("strong", {}, `${points} of ${MAX_POINTS}`),
            ` ${rating(points)}`
        ),
        h(
            "ol",
            { class: "end__chips" },
            ...state.rounds.map((round) =>
                h(
                    "li",
                    { class: "end__chip" },
                    paintCard(round, "small"),
                    h("p", { class: "end__points" }, `${round.points} ${round.points === 1 ? "point" : "points"}`)
                )
            )
        ),
        h(
            "div",
            { class: "end__actions" },
            h("button", { class: "btn", attrs: { type: "button", "data-autofocus": true }, on: { click: () => act(playAgain(state)) } }, "Play again"),
            h("button", { class: "btn btn--quiet", attrs: { type: "button" }, on: { click: () => act(newPlayers(state)) } }, "New players")
        )
    );
};
