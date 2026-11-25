// Drawing only: each screen turns the state into elements and hands the
// next state to `act`. Rules live in game.ts.

import { h } from "../../../shared/dom";
import { langSwitch } from "../../../shared/i18n";
import { COOP_ROUNDS, MAX_CLUE, MAX_END, MAX_NAME, MAX_POINTS, VERSUS_GOALS } from "./constants";
import { createDial } from "./dial";
import {
    type Mode,
    type Setup,
    type State,
    adjustScore,
    coopMax,
    coopRating,
    type State as GameState,
    current,
    isOver,
    lockIn,
    newTarget,
    next,
    rematch,
    score,
    setClue,
    setTheme,
    start,
    toSetup,
    winner,
} from "./game";
import { t } from "./strings";

// A team name left empty at setup shows in the current language, so it
// follows the switch.
const teamName = (state: GameState, team: 0 | 1): string =>
    state.setup.names[team] ||
    (state.setup.mode === "coop" ? t("us") : team === 0 ? t("teamA") : t("teamB"));

export type Act = (next: State) => void;
export type Screen = (state: State, act: Act) => HTMLElement;

// ---------- Shared parts ----------

const plate = (value: number, quiet = false) =>
    h("span", { class: `plate${quiet ? " plate--quiet" : ""}` }, String(value));

type HeaderOptions = {
    // The team whose turn it is; defaults to the current round's.
    playing?: 0 | 1;
    // The round number shown in co-op; defaults to the current round's.
    round?: number;
    // The +/- buttons for fixing a score, shown on the reveal.
    fixes?: boolean;
};

const header = (state: State, act: Act, options: HeaderOptions = {}): HTMLElement => {
    const { mode, goal } = state.setup;
    const playing = options.playing ?? (state.rounds.length ? current(state).team : 0);
    const fixes = options.fixes ?? false;

    const fix = (team: 0 | 1) =>
        fixes &&
        h(
            "span",
            { class: "fix" },
            h("button", { class: "fix__btn", attrs: { type: "button", "aria-label": t("takePoint")(teamName(state, team)) }, on: { click: () => act(adjustScore(state, team, -1)) } }, "−"),
            h("button", { class: "fix__btn", attrs: { type: "button", "aria-label": t("givePoint")(teamName(state, team)) }, on: { click: () => act(adjustScore(state, team, 1)) } }, "+")
        );

    const team = (index: 0 | 1, side: "left" | "right") =>
        h(
            "div",
            { class: `bar__team bar__team--${side}${index === playing ? "" : " bar__team--waiting"}` },
            h("span", { class: "bar__name" }, teamName(state, index)),
            plate(score(state, index)),
            fix(index)
        );

    if (mode === "coop") {
        const round = options.round ?? Math.max(1, state.rounds.length);
        return h(
            "header",
            { class: "bar" },
            team(0, "left"),
            h("p", { class: "bar__meta" }, t("roundOf")(round, goal))
        );
    }

    return h(
        "header",
        { class: "bar" },
        team(0, "left"),
        h("p", { class: "bar__meta" }, t("to")(goal)),
        team(1, "right")
    );
};

const ends = (left: string, right: string) =>
    h(
        "div",
        { class: "ends", attrs: { "aria-hidden": "true" } },
        h("span", { class: "ends__tag" }, `← ${left}`),
        h("span", { class: "ends__tag" }, `${right} →`)
    );

const screen = (...children: (Node | false | null | undefined)[]) =>
    h("div", { class: "screen" }, ...children);

const field = (id: string, label: string, value: string, max: number, extra = "") =>
    h(
        "label",
        { class: "field", attrs: { for: id } },
        h("span", { class: "field__label" }, label),
        h("input", {
            class: `field__input ${extra}`,
            attrs: { id, type: "text", value, maxlength: String(max), autocomplete: "off", spellcheck: "false" },
        })
    );

const input = (root: HTMLElement, id: string) =>
    root.querySelector(`#${id}`) as HTMLInputElement;

const clueGiver = (state: State) =>
    state.setup.mode === "coop" ? t("clueGiver") : t("teamsClueGiver")(teamName(state, current(state)?.team ?? 0));

// ---------- Setup ----------

export const setupScreen: Screen = (state, act) => {
    let { mode, names, goal } = state.setup;

    const goalsFor = (m: Mode) => (m === "coop" ? COOP_ROUNDS : VERSUS_GOALS);

    const choices = (legend: string, name: string, options: readonly (string | number)[], chosen: string | number, onPick: (v: string) => void, labels?: string[]) =>
        h(
            "fieldset",
            { class: "choices" },
            h("legend", { class: "field__label" }, legend),
            h(
                "div",
                { class: "choices__row" },
                ...options.map((option, i) =>
                    h(
                        "label",
                        { class: "choice" },
                        h("input", {
                            attrs: { type: "radio", name, value: String(option), checked: option === chosen },
                            on: { change: () => onPick(String(option)) },
                        }),
                        h("span", {}, labels ? labels[i] : String(option))
                    )
                )
            )
        );

    const form = h("form", { class: "setup__form", attrs: { novalidate: true } });

    const draw = () => {
        const versus = mode === "versus";
        form.replaceChildren(
            choices(t("mode"), "mode", ["versus", "coop"], mode, (v) => {
                names = [input(form, "name-a").value, input(form, "name-b")?.value ?? names[1]];
                mode = v as Mode;
                goal = goalsFor(mode)[1];
                draw();
                (form.querySelector("input[name=mode]:checked") as HTMLElement).focus();
            }, [t("twoTeams"), t("oneTeam")]),
            h(
                "div",
                { class: "setup__names" },
                field("name-a", versus ? t("firstTeam") : t("teamName"), names[0], MAX_NAME, "field__input--name"),
                versus && field("name-b", t("secondTeam"), names[1], MAX_NAME, "field__input--name")
            ),
            h(
                "div",
                { class: "setup__go" },
                choices(versus ? t("playTo") : t("rounds"), "goal", goalsFor(mode), goal, (v) => (goal = Number(v))),
                h("button", { class: "btn btn--main", attrs: { type: "submit" } }, t("start"))
            )
        );
    };

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        // Empty names stay empty and show in the current language.
        const a = input(form, "name-a").value.trim();
        const b = input(form, "name-b")?.value.trim() ?? "";
        const setup: Setup = { mode, names: [a, b], goal };
        act(start(state, setup));
    });

    draw();

    return h(
        "div",
        { class: "screen screen--setup" },
        h(
            "div",
            { class: "setup__title" },
            createDial({ needle: 70, target: 72, label: "" }).element,
            h("h1", { class: "wordmark" }, "Tune In"),
            h("p", { class: "lead" }, t("tagline"))
        ),
        form,
        langSwitch()
    );
};

// ---------- Theme ----------

export const themeScreen: Screen = (state, act) => {
    const error = h("p", { class: "error", attrs: { "aria-live": "polite" } });
    const form = h(
        "form",
        { class: "stack", attrs: { novalidate: true } },
        field("end-left", t("leftEnd"), "", MAX_END),
        field("end-right", t("rightEnd"), "", MAX_END),
        h("p", { class: "hint" }, t("themeHint")),
        state.lastTheme &&
            h(
                "button",
                {
                    class: "btn btn--ghost",
                    attrs: { type: "button" },
                    on: {
                        click: () => {
                            input(form, "end-left").value = state.lastTheme!.left;
                            input(form, "end-right").value = state.lastTheme!.right;
                        },
                    },
                },
                t("useLast")(state.lastTheme.left, state.lastTheme.right)
            ),
        error,
        h("button", { class: "btn btn--main btn--wide", attrs: { type: "submit" } }, t("nextPeek"))
    );

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        const left = input(form, "end-left").value.trim();
        const right = input(form, "end-right").value.trim();
        if (!left || !right) {
            error.textContent = t("bothEnds");
            input(form, left ? "end-right" : "end-left").focus();
            return;
        }
        act(setTheme(state, { left, right }));
    });

    // The round has not started yet, so name the team that plays next.
    const team = state.setup.mode === "coop" ? 0 : ((state.rounds.length % 2) as 0 | 1);
    const who = state.setup.mode === "coop" ? t("clueGiver") : t("teamsClueGiver")(teamName(state, team));

    (input(form, "end-left") as HTMLElement).setAttribute("data-autofocus", "");

    return screen(
        header(state, act, { playing: team, round: state.rounds.length + 1 }),
        h(
            "main",
            { class: "main main--form" },
            h("p", { class: "kicker" }, who.toUpperCase()),
            h("h2", { class: "heading" }, t("themeHeading")),
            form
        )
    );
};

// ---------- Peek and clue ----------

export const peekScreen: Screen = (state, act) => {
    const round = current(state);
    const dial = createDial({ needle: 50, target: round.target, label: "" });
    let root: HTMLElement;

    const show = (on: boolean) => root.classList.toggle("is-peeking", on);
    const isHoldKey = (event: KeyboardEvent) => event.key === " " || event.key === "Enter";
    const hold = h(
        "button",
        {
            class: "btn btn--hold btn--wide",
            attrs: { type: "button" },
            on: {
                pointerdown: () => show(true),
                pointerup: () => show(false),
                pointerleave: () => show(false),
                pointercancel: () => show(false),
                contextmenu: (event) => event.preventDefault(),
                keydown: (event) => {
                    if (!isHoldKey(event)) return;
                    event.preventDefault();
                    show(true);
                },
                keyup: (event) => isHoldKey(event) && show(false),
                blur: () => show(false),
            },
        },
        h("span", { class: "btn--hold__off" }, t("holdToSee")),
        h("span", { class: "btn--hold__on" }, t("targetShown"))
    );

    const error = h("p", { class: "error", attrs: { "aria-live": "polite" } });
    const clue = field("clue", t("yourClue"), round.clue, MAX_CLUE, "field__input--clue");
    const form = h(
        "form",
        { class: "controls", attrs: { novalidate: true } },
        clue,
        error,
        hold,
        h(
            "div",
            { class: "controls__pair" },
            h("button", { class: "btn btn--ghost", attrs: { type: "button" }, on: { click: () => act(newTarget(state)) } }, t("newTarget")),
            h("button", { class: "btn btn--main", attrs: { type: "submit" } }, t("startGuessing"))
        )
    );

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        const text = input(form, "clue").value.trim();
        if (!text) {
            error.textContent = t("clueFirst");
            input(form, "clue").focus();
            return;
        }
        act(setClue(state, text));
    });

    root = screen(
        header(state, act),
        h(
            "main",
            { class: "main" },
            h("p", { class: "warning" }, t("onlyFor")(clueGiver(state)), h("span", {}, t("lookAway"))),
            h("div", { class: "dial-block" }, dial.element, ends(round.theme.left, round.theme.right))
        ),
        form
    );
    root.classList.add("screen--peek");
    return root;
};

// ---------- Guess ----------

export const guessScreen: Screen = (state, act) => {
    const round = current(state);
    const dial = createDial({
        needle: round.needle,
        covered: true,
        label: t("needleLabel")(round.theme.left, round.theme.right),
        onChange: () => {},
    });
    // Arrow keys work straight away with a keyboard; on a touch screen a
    // focus ring around the dial would only get in the way.
    if (window.matchMedia("(pointer: fine)").matches) dial.element.setAttribute("data-autofocus", "");

    const nudge = (delta: number, label: string, glyph: string) =>
        h("button", { class: "nudge", attrs: { type: "button", "aria-label": label }, on: { click: () => dial.set(dial.value() + delta) } }, glyph);

    return screen(
        header(state, act),
        h(
            "main",
            { class: "main" },
            h("div", { class: "clue" }, h("p", { class: "kicker" }, t("theClue")), h("p", { class: "clue__text" }, round.clue)),
            h("div", { class: "dial-block" }, dial.element, ends(round.theme.left, round.theme.right))
        ),
        h(
            "div",
            { class: "controls" },
            h(
                "div",
                { class: "nudges" },
                nudge(-1, t("nudgeLeft"), "‹"),
                h("p", { class: "hint" }, t("dragHint")),
                nudge(1, t("nudgeRight"), "›")
            ),
            h("button", { class: "btn btn--main btn--wide", attrs: { type: "button" }, on: { click: () => act(lockIn(state, dial.value())) } }, t("lockIn"))
        )
    );
};

// ---------- Reveal ----------

const verdict = (points: number): string =>
    points === 4 ? t("verdict4") : points === 3 ? t("verdict3") : points === 2 ? t("verdict2") : t("verdict0");

export const revealScreen: Screen = (state, act) => {
    const round = current(state);
    const dial = createDial({ needle: round.needle, target: round.target, label: "" });
    const over = isOver(state);
    const coop = state.setup.mode === "coop";
    const following = coop ? t("nextRound") : t("nextTurn")(teamName(state, round.team === 0 ? 1 : 0));

    return screen(
        header(state, act, { fixes: true }),
        h(
            "main",
            { class: "main" },
            h("div", { class: "clue" }, h("p", { class: "kicker" }, t("theClue")), h("p", { class: "clue__text" }, round.clue)),
            h("div", { class: "dial-block dial-block--reveal" }, dial.element, ends(round.theme.left, round.theme.right))
        ),
        h(
            "div",
            { class: "controls" },
            h(
                "div",
                { class: "result" },
                h("p", { class: "result__points" }, round.points ? `+${round.points}` : "0"),
                h("p", { class: "result__line" }, coop ? verdict(round.points) : `${verdict(round.points)} ${teamName(state, round.team)}.`)
            ),
            h("button", { class: "btn btn--main btn--wide", attrs: { type: "button", "data-autofocus": true }, on: { click: () => act(next(state)) } }, over ? t("seeResults") : following)
        )
    );
};

// ---------- End ----------

export const endScreen: Screen = (state, act) => {
    const coop = state.setup.mode === "coop";
    const total = score(state, 0);

    const headline = coop
        ? h(
              "div",
              { class: "end__head" },
              h("p", { class: "kicker" }, t("roundsCount")(state.rounds.length)),
              h("h2", { class: "end__title" }, t(coopRating(total, coopMax(state)))),
              h("div", { class: "end__score" }, plate(total), h("span", {}, t("of")(coopMax(state))))
          )
        : h(
              "div",
              { class: "end__head" },
              h("p", { class: "kicker" }, `${t("roundsCount")(state.rounds.length)} · ${t("playedTo")(state.setup.goal)}`),
              h("h2", { class: "end__title" }, t("tunedIn")(teamName(state, winner(state)))),
              h(
                  "div",
                  { class: "end__score" },
                  plate(score(state, winner(state))),
                  h("span", {}, t("scoreTo")),
                  plate(score(state, winner(state) === 0 ? 1 : 0), true)
              )
          );

    const history = h(
        "ol",
        { class: "history", attrs: { "aria-label": t("everyRound") } },
        ...state.rounds.map((round) =>
            h(
                "li",
                { class: "history__row" },
                !coop && h("span", { class: "history__team" }, teamName(state, round.team)),
                h("span", { class: "history__theme" }, t("theme")(round.theme.left, round.theme.right)),
                h("span", { class: "history__clue" }, round.clue),
                h("span", { class: `history__points${round.points === MAX_POINTS ? " history__points--top" : ""}` }, round.points ? `+${round.points}` : "0")
            )
        )
    );

    return h(
        "div",
        { class: "screen screen--end" },
        h(
            "div",
            { class: "end" },
            headline,
            h("div", { class: "end__history" }, h("p", { class: "kicker" }, t("broadcast")), history),
            h(
                "div",
                { class: "end__actions" },
                h("button", { class: "btn btn--main", attrs: { type: "button", "data-autofocus": true }, on: { click: () => act(rematch(state)) } }, t("rematch")),
                h("button", { class: "btn btn--ghost", attrs: { type: "button" }, on: { click: () => act(toSetup(state)) } }, t("newSetup"))
            )
        ),
        langSwitch()
    );
};
