// The screens. Each turns the state into elements and hands the next state
// to `act`; work that outlives a screen (the clock, the fish) registers its
// clean-up with `leave`. The turn screen updates itself in place between
// words, so the fish keeps swimming: it calls `act(next, true)`, which saves
// the state without drawing the screen again.

import { h } from "../../../shared/dom";
import { langSwitch } from "../../../shared/i18n";
import { HURRY_SECONDS, MAX_PLAYERS, MAX_WORDS, MIN_TEAM, MIN_WORDS, TURN_SECONDS } from "./constants";
import { type Bowl, createBowl } from "./bowl";
import {
    type Setup,
    type State,
    type Team,
    type TeamIndex,
    addWord,
    beginTurn,
    canUndo,
    finishWriting,
    gotIt,
    newWords,
    pass,
    playAgain,
    removeWord,
    start,
    startWriting,
    timeUp,
    toReady,
    toSetup,
    totals,
    undo,
    winner,
    writers,
} from "./game";
import { blip, buzzer, tick, unlockSound } from "./sound";
import { t } from "./strings";

export type Act = (next: State, quiet?: boolean) => void;
export type Leave = (cleanup: () => void) => void;
export type Screen = (state: State, act: Act, leave: Leave) => HTMLElement;

// ---------- Names ----------

const teamName = (state: State, team: TeamIndex) => state.setup.teams[team].name || t("teamDefault")(team);

const playerName = (state: State, team: TeamIndex, player: number) =>
    state.setup.teams[team].players[player] || t("player")(teamName(state, team), player + 1);

// Who gives the clues next (or now, during a turn).
const giver = (state: State) => {
    const team = state.phase === "turn" && state.turn ? state.turn.team : state.team;
    const player = state.phase === "turn" && state.turn ? state.turn.giver : state.givers[team];
    return { team, name: playerName(state, team, player) };
};

const teamTag = (state: State, team: TeamIndex) =>
    h("span", { class: `team-tag team-tag--${team}` }, teamName(state, team));

const clockText = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

// A bowl that lives as long as the screen.
const bowlFor = (leave: Leave, size: "big" | "small" = "big"): Bowl => {
    const bowl = createBowl();
    bowl.element.classList.add(`bowl--${size}`);
    leave(bowl.dispose);
    return bowl;
};

const scores = (state: State, pair: [number, number], label?: string) =>
    h(
        "div",
        { class: "scores", attrs: label ? { role: "group", "aria-label": label } : {} },
        ...([0, 1] as TeamIndex[]).map((team) =>
            h("div", { class: `score score--${team}` }, h("span", { class: "score__team" }, teamName(state, team)), h("span", { class: "score__points" }, String(pair[team])))
        )
    );

// ---------- Setup ----------

export const setupScreen: Screen = (state, act, leave) => {
    const teams: Team[] = state.setup.teams.map((team) => ({
        name: team.name,
        players: team.players.length >= MIN_TEAM ? [...team.players] : ["", ""],
    }));
    let seconds = state.setup.seconds;
    let perPlayer = state.setup.perPlayer;

    const form = h("form", { class: "setup", attrs: { novalidate: true } });
    const total = () => teams[0].players.length + teams[1].players.length;
    const label = (ti: number) => teams[ti].name.trim() || t("teamDefault")(ti);

    const draw = (focus?: string) => {
        const teamCard = (team: Team, ti: number) =>
            h(
                "fieldset",
                { class: `team team--${ti}` },
                h("legend", { class: "sr-only" }, label(ti)),
                h("input", {
                    class: "field field--team",
                    attrs: { id: `team-${ti}`, type: "text", value: team.name, maxlength: "20", autocomplete: "off", placeholder: t("teamDefault")(ti), "aria-label": t("teamName")(ti) },
                    on: { input: (e) => (team.name = (e.target as HTMLInputElement).value) },
                }),
                ...team.players.map((name, pi) => {
                    const fallback = t("player")(label(ti), pi + 1);
                    return h(
                        "div",
                        { class: "player" },
                        h("input", {
                            class: "field",
                            attrs: { id: `p-${ti}-${pi}`, type: "text", value: name, maxlength: "16", autocomplete: "off", placeholder: fallback, "aria-label": fallback },
                            on: { input: (e) => (team.players[pi] = (e.target as HTMLInputElement).value) },
                        }),
                        team.players.length > MIN_TEAM &&
                            h(
                                "button",
                                {
                                    class: "icon-btn",
                                    attrs: { type: "button", "aria-label": t("removePlayer")(name.trim() || fallback) },
                                    on: { click: () => { team.players.splice(pi, 1); draw(); } },
                                },
                                "×"
                            )
                    );
                }),
                total() < MAX_PLAYERS &&
                    h(
                        "button",
                        {
                            class: "btn btn--dashed",
                            attrs: { type: "button" },
                            on: { click: () => { team.players.push(""); draw(`p-${ti}-${team.players.length - 1}`); } },
                        },
                        t("addPlayer")
                    )
            );

        form.replaceChildren(
            h("div", { class: "teams" }, teamCard(teams[0], 0), teamCard(teams[1], 1)),
            h("p", { class: "hint" }, t("playersHint")),
            h(
                "div",
                { class: "options" },
                h(
                    "fieldset",
                    { class: "choice" },
                    h("legend", { class: "choice__label" }, t("turnLength")),
                    h(
                        "div",
                        { class: "segmented" },
                        ...TURN_SECONDS.map((n) =>
                            h(
                                "label",
                                { class: "segmented__item" },
                                h("input", { attrs: { type: "radio", name: "seconds", value: String(n), checked: n === seconds }, on: { change: () => (seconds = n) } }),
                                h("span", {}, t("seconds")(n))
                            )
                        )
                    )
                ),
                h(
                    "div",
                    { class: "choice" },
                    h("span", { class: "choice__label", attrs: { id: "words-each" } }, t("wordsEach")),
                    h(
                        "div",
                        { class: "stepper" },
                        h("button", {
                            class: "icon-btn",
                            attrs: { id: "fewer", type: "button", "aria-label": t("fewerWords"), disabled: perPlayer <= MIN_WORDS },
                            on: { click: () => { perPlayer--; draw(perPlayer > MIN_WORDS ? "fewer" : "more"); } },
                        }, "−"),
                        h("output", { attrs: { "aria-labelledby": "words-each", "aria-live": "polite" } }, String(perPlayer)),
                        h("button", {
                            class: "icon-btn",
                            attrs: { id: "more", type: "button", "aria-label": t("moreWords"), disabled: perPlayer >= MAX_WORDS },
                            on: { click: () => { perPlayer++; draw(perPlayer < MAX_WORDS ? "more" : "fewer"); } },
                        }, "+")
                    )
                )
            ),
            h("button", { class: "btn btn--main", attrs: { type: "submit" } }, t("fillBowl"))
        );
        if (focus) (form.querySelector(`#${focus}`) as HTMLElement | null)?.focus();
    };

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        const setup: Setup = {
            teams: teams.map((team) => ({ name: team.name.trim(), players: team.players.map((p) => p.trim()) })) as [Team, Team],
            seconds,
            perPlayer,
        };
        act(start(state, setup));
    });

    draw();

    const bowl = bowlFor(leave);
    return h(
        "div",
        { class: "screen" },
        langSwitch(),
        h("div", { class: "title" }, bowl.element, h("h1", { class: "wordmark" }, "Goldfish")),
        h("p", { class: "lead" }, t("tagline")),
        form
    );
};

// ---------- Filling the bowl ----------

export const wordsScreen: Screen = (state, act) => {
    const writer = writers(state.setup)[state.writer];
    const name = playerName(state, writer.team, writer.player);
    const n = state.setup.perPlayer;
    const full = state.draft.length >= n;
    const last = state.writer === writers(state.setup).length - 1;

    const input = h("input", {
        class: "field field--big",
        attrs: {
            type: "text",
            maxlength: "40",
            autocomplete: "off",
            autocorrect: "off",
            autocapitalize: "words",
            enterkeyhint: "done",
            placeholder: t("wordPlaceholder"),
            "aria-label": t("wordPlaceholder"),
            "data-autofocus": !full,
        },
    });

    return h(
        "div",
        { class: "screen" },
        h("p", { class: "kicker" }, teamTag(state, writer.team)),
        h("h1", { class: "heading" }, t("addYourWords")(name, n)),
        h("p", { class: "lead" }, t("wordsHint")),
        h(
            "ul",
            { class: "slips", attrs: { "aria-label": t("inTheBowl")(state.draft.length) } },
            ...Array.from({ length: n }, (_, i) => h("li", { class: i < state.draft.length ? "slip slip--in" : "slip" }))
        ),
        h("p", { class: "status", attrs: { "aria-live": "polite" } }, t("wordsToGo")(n - state.draft.length)),
        !full &&
            h(
                "form",
                {
                    class: "add",
                    on: {
                        submit: (event) => {
                            event.preventDefault();
                            const next = addWord(state, input.value);
                            if (next !== state) act(next);
                        },
                    },
                },
                input,
                h("button", { class: "btn btn--main", attrs: { type: "submit" } }, t("add"))
            ),
        state.draft.length > 0 &&
            h("button", { class: "link", attrs: { type: "button" }, on: { click: () => act(removeWord(state)) } }, t("removeLast")),
        full &&
            h(
                "button",
                { class: "btn btn--main btn--wide", attrs: { type: "button", "data-autofocus": true }, on: { click: () => act(finishWriting(state)) } },
                last ? t("startGame") : t("handItOn")
            )
    );
};

export const handOnScreen: Screen = (state, act) => {
    const writer = writers(state.setup)[state.writer];
    const name = playerName(state, writer.team, writer.player);
    return h(
        "div",
        { class: "screen screen--center" },
        h("p", { class: "kicker" }, teamTag(state, writer.team)),
        h("h1", { class: "heading heading--huge" }, t("handTo")(name)),
        h("p", { class: "lead" }, t("noPeeking")),
        h("button", { class: "btn btn--main btn--wide", attrs: { type: "button", "data-autofocus": true }, on: { click: () => act(startWriting(state)) } }, t("itsMe")(name))
    );
};

// ---------- Between turns ----------

const progress = (round: number) =>
    h(
        "ol",
        { class: "progress", attrs: { "aria-hidden": "true" } },
        ...[0, 1, 2].map((r) => h("li", { class: r < round ? "progress__step progress__step--done" : r === round ? "progress__step progress__step--now" : "progress__step" }, String(r + 1)))
    );

export const roundScreen: Screen = (state, act) => {
    const r = state.round;
    const next = giver(state);
    const carried = state.carry > 0;
    const before = totals(state);

    return h(
        "div",
        { class: "screen" },
        progress(r),
        h(
            "div",
            { class: "round" },
            carried && h("p", { class: "round__news" }, t("bowlEmpty")),
            h("p", { class: "kicker" }, t("roundOf")(r + 1)),
            h("h1", { class: "heading heading--huge" }, t("roundName")(r)),
            h("p", { class: "round__rule" }, t("roundRule")(r)),
            h("p", { class: "lead" }, r === 0 ? t("wordsInBowl")(state.words.length) : t("sameWords"))
        ),
        r > 0 && scores(state, before),
        h(
            "p",
            { class: "next" },
            carried ? t("goesOn")(next.name, Math.ceil(state.carry / 1000)) : t("firstUp")(next.name, teamName(state, next.team))
        ),
        h("button", { class: "btn btn--main btn--wide", attrs: { type: "button", "data-autofocus": true }, on: { click: () => act(toReady(state)) } }, t("startRound")(r + 1)),
        h(
            "div",
            { class: "links" },
            canUndo(state) && h("button", { class: "link", attrs: { type: "button" }, on: { click: () => act(undo(state, Date.now())) } }, t("undoLast")),
            h("button", { class: "link", attrs: { type: "button" }, on: { click: () => act(toSetup(state)) } }, t("quit"))
        )
    );
};

export const readyScreen: Screen = (state, act, leave) => {
    const next = giver(state);
    const full = state.setup.seconds * 1000;
    const target = state.carry > 0 ? state.carry / full : 1;

    // The bowl fills up for the new turn.
    const bowl = bowlFor(leave);
    bowl.level(0);
    requestAnimationFrame(() => bowl.fillTo(target, 900));

    return h(
        "div",
        { class: "screen screen--center" },
        h("p", { class: "kicker" }, t("roundShort")(state.round + 1, t("roundName")(state.round))),
        bowl.element,
        h("p", { class: "kicker" }, teamTag(state, next.team)),
        h("h1", { class: "heading heading--huge" }, next.name),
        h("p", { class: "lead" }, t("givesClues")),
        state.carry > 0 && h("p", { class: "status" }, t("leftOver")(Math.ceil(state.carry / 1000))),
        h(
            "button",
            {
                class: "btn btn--main btn--wide",
                attrs: { type: "button", "data-autofocus": true },
                on: { click: () => { unlockSound(); act(beginTurn(state, Date.now())); } },
            },
            t("go")
        )
    );
};

// ---------- The turn ----------

export const turnScreen: Screen = (state, act, leave) => {
    let s = state;
    const full = s.setup.seconds * 1000;
    const who = giver(s);

    const bowl = bowlFor(leave, "small");
    const clock = h("span", { class: "clock", attrs: { role: "timer" } });
    const word = h("p", { class: "slip__word", attrs: { "aria-live": "assertive" } });
    const left = h("p", { class: "status" });
    const passButton = h("button", { class: "btn btn--pass", attrs: { type: "button" } }, t("pass"));
    const gotButton = h("button", { class: "btn btn--got", attrs: { type: "button" } }, t("gotIt"));
    const undoButton = h("button", { class: "link", attrs: { type: "button" } }, t("undo"));

    const show = () => {
        const text = s.turn?.word != null ? s.words[s.turn.word] : "";
        word.textContent = text;
        word.dataset.size = text.length > 24 ? "s" : text.length > 13 ? "m" : "l";
        left.textContent = s.bowl.length === 0 ? t("lastWord") : t("wordsLeft")(s.bowl.length);
        passButton.disabled = s.bowl.length === 0;
        undoButton.disabled = !canUndo(s);
    };

    // Within the turn the screen stays; anything else draws the next screen.
    const move = (next: State) => {
        if (next === s) return;
        if (next.phase !== "turn") {
            act(next);
            return;
        }
        s = next;
        act(next, true);
        show();
    };

    const got = () => { blip(); bowl.bubble(true); move(gotIt(s, Date.now())); };
    const skip = () => move(pass(s));
    gotButton.addEventListener("click", got);
    passButton.addEventListener("click", skip);
    undoButton.addEventListener("click", () => move(undo(s, Date.now())));

    // Arrow keys, for a laptop on the table.
    const onKey = (event: KeyboardEvent) => {
        if (event.key === "ArrowRight") got();
        else if (event.key === "ArrowLeft") skip();
    };
    window.addEventListener("keydown", onKey);
    leave(() => window.removeEventListener("keydown", onKey));

    let shown = -1;
    const update = () => {
        const remaining = (s.turn?.endsAt ?? 0) - Date.now();
        if (remaining <= 0) {
            buzzer();
            navigator.vibrate?.(300);
            act(timeUp(s));
            return;
        }
        bowl.level(remaining / full);
        const secs = Math.ceil(remaining / 1000);
        if (secs !== shown) {
            shown = secs;
            clock.textContent = clockText(secs);
            clock.setAttribute("aria-label", t("secondsLeft")(secs));
            const hurry = secs <= HURRY_SECONDS;
            clock.classList.toggle("clock--hurry", hurry);
            bowl.mood(hurry ? "hurry" : "swim");
            if (hurry) tick();
        }
    };
    const timer = setInterval(update, 100);
    leave(() => clearInterval(timer));

    // Keep the screen awake while the clock runs, where the browser allows.
    let lock: WakeLockSentinel | null = null;
    navigator.wakeLock?.request("screen").then((l) => (lock = l)).catch(() => {});
    leave(() => void lock?.release());

    show();
    update();

    return h(
        "div",
        { class: "screen screen--turn" },
        h("div", { class: "turn__head" }, h("span", { class: "turn__who" }, `${who.name} · `, teamTag(s, who.team)), h("span", { class: "turn__round" }, t("roundShort")(s.round + 1, t("roundName")(s.round)))),
        h("div", { class: "turn__clock" }, bowl.element, clock),
        h("div", { class: "turn__word" }, h("div", { class: "slip slip--word" }, word), left),
        h("div", { class: "turn__actions" }, undoButton, h("div", { class: "turn__buttons" }, passButton, gotButton))
    );
};

export const turnOverScreen: Screen = (state, act, leave) => {
    const turn = state.turn!;
    const next = giver(state);
    const bowl = bowlFor(leave);
    bowl.level(0);
    bowl.mood("rest");

    return h(
        "div",
        { class: "screen screen--center" },
        bowl.element,
        h("h1", { class: "heading heading--huge" }, t("timesUp")),
        h("p", { class: "lead" }, turn.got.length === 0 ? t("gotNone") : t("got")(teamName(state, turn.team), turn.got.length)),
        turn.got.length > 0 && h("ul", { class: "got" }, ...turn.got.map((w) => h("li", {}, state.words[w]))),
        scores(state, state.scores[state.round], t("thisRound")),
        h("p", { class: "next" }, t("nextUp")(next.name, teamName(state, next.team))),
        h("button", { class: "btn btn--main btn--wide", attrs: { type: "button", "data-autofocus": true }, on: { click: () => act(toReady(state)) } }, t("nextTurn"))
    );
};

// ---------- The end ----------

export const endScreen: Screen = (state, act, leave) => {
    const win = winner(state);
    const sums = totals(state);
    const bowl = bowlFor(leave);

    return h(
        "div",
        { class: "screen" },
        langSwitch(),
        h("div", { class: "end__head" }, bowl.element, h("h1", { class: "heading heading--huge" }, win === null ? t("tie") : t("wins")(teamName(state, win)))),
        h(
            "table",
            { class: "results" },
            h("thead", {}, h("tr", {}, h("th", { attrs: { scope: "col" } }, t("round")), h("th", { attrs: { scope: "col" } }, teamTag(state, 0)), h("th", { attrs: { scope: "col" } }, teamTag(state, 1)))),
            h(
                "tbody",
                {},
                ...state.scores.map((pair, r) =>
                    h("tr", {}, h("th", { attrs: { scope: "row" } }, t("roundName")(r)), h("td", {}, String(pair[0])), h("td", {}, String(pair[1])))
                )
            ),
            h("tfoot", {}, h("tr", {}, h("th", { attrs: { scope: "row" } }, t("total")), h("td", {}, String(sums[0])), h("td", {}, String(sums[1]))))
        ),
        h("button", { class: "btn btn--main btn--wide", attrs: { type: "button", "data-autofocus": true }, on: { click: () => act(playAgain(state)) } }, t("playAgain")),
        h("div", { class: "links" },
            h("button", { class: "link", attrs: { type: "button" }, on: { click: () => act(newWords(state)) } }, t("newWords")),
            h("button", { class: "link", attrs: { type: "button" }, on: { click: () => act(toSetup(state)) } }, t("changeTeams"))
        )
    );
};
