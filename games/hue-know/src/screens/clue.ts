import { css } from "../colour";
import { h } from "../../../../shared/dom";
import { checkClue, cluesGiven, cueGiver, currentRound, giveClue } from "../game";
import { renderWall } from "../wall";
import { t } from "../strings";
import { type Screen, holdToPeek, playerName, roundLabel, stage } from "./layout";

export const clueScreen: Screen = (state, act) => {
    const round = currentRound(state);
    const second = cluesGiven(state) === 1;
    let root: HTMLElement;

    const input = h("input", {
        class: "field field--clue",
        attrs: { id: "clue", type: "text", autocomplete: "off", spellcheck: "false", maxlength: "40", "data-autofocus": true },
    });
    const error = h("p", { class: "error", attrs: { id: "clue-error", "aria-live": "polite" } });

    const submit = (event: SubmitEvent) => {
        event.preventDefault();
        const needed = checkClue(state, input.value);
        if (needed !== null) {
            error.textContent = needed === 1 ? t("oneWordOnly") : t("exactlyWords")(needed);
            input.setAttribute("aria-invalid", "true");
            input.setAttribute("aria-describedby", "clue-error");
            input.focus();
            return;
        }
        act(giveClue(state, input.value));
    };

    root = stage(
        renderWall({ chips: state.chips, secret: round.secret, picked: round.first }),
        roundLabel(state),
        h(
            "h2",
            { class: "heading" },
            second ? t("twoWords")(playerName(state, cueGiver(state))) : t("oneWord")(playerName(state, cueGiver(state)))
        ),
        h(
            "p",
            { class: "lead" },
            second
                ? t("secondClueLead")
                : t("firstClueLead")
        ),
        h(
            "form",
            { class: "clue-form", on: { submit } },
            h("label", { class: "label", attrs: { for: "clue" } }, second ? t("twoWordLabel") : t("oneWordLabel"), input),
            error,
            h("button", { class: "btn", attrs: { type: "submit" } }, t("giveClue"))
        ),
        h("div", { class: "swatch swatch--small", style: { background: css(round.secret.colour) }, attrs: { "aria-hidden": "true" } }),
        holdToPeek(() => root, t("holdAgain"), true)
    );

    return root;
};
