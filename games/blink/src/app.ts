// The controller: timers, input and the order of screens. Rules live in
// match.ts, drawing in view.ts.

import { onLangChange } from "../../../shared/i18n";
import { load, save } from "../../../shared/storage";
import {
    DEFAULT_BEST_OF,
    DONE_LOCK,
    GUESS_LIMIT,
    KEYS,
    LATE_WINDOW,
    NEXT_LOCK,
    STORAGE_KEY,
    WAIT_MAX,
    WAIT_MIN,
} from "./constants";
import { type Match, type Round, type Side, matchWinner, other } from "./match";
import { type Handlers, type Phase, arenaView, doneView, setupView } from "./view";
import "../../../shared/styles/lang.css";

// @ts-ignore
import "./styles.scss";

type Setup = { names: Record<Side, string>; bestOf: number };

const root = document.getElementById("app") as HTMLElement;

let setup: Setup = load<Setup>(STORAGE_KEY, { names: { left: "", right: "" }, bestOf: DEFAULT_BEST_OF });
let match: Match | null = null;
let phase: Phase | "setup" | "done" = "setup";
let round: Round | null = null;

// performance.now() when the signal reached the screen, and when the round's
// winner pressed (to spot an exact tie).
let signalAt = 0;
let winnerStamp = 0;
let resultAt = 0;
let doneAt = 0;
let waitTimer = 0;

const draw = () => {
    let screen: HTMLElement;
    if (phase === "setup") screen = setupView(setup.names, setup.bestOf, handlers);
    else if (phase === "done") screen = doneView(match as Match, handlers);
    else screen = arenaView(match as Match, phase, round, handlers);

    root.replaceChildren(screen);
    root.dataset.phase = phase;
    (root.querySelector("[data-autofocus]") as HTMLElement | null)?.focus();
};

const startRound = () => {
    phase = "wait";
    round = null;
    draw();
    const wait = WAIT_MIN + Math.random() * (WAIT_MAX - WAIT_MIN);
    waitTimer = window.setTimeout(showSignal, wait);
};

const showSignal = () => {
    phase = "signal";
    signalAt = performance.now();
    draw();
    // Two frames later the signal has been painted: time from there.
    requestAnimationFrame(() => requestAnimationFrame(() => (signalAt = performance.now())));
};

const finishRound = (next: Round) => {
    round = next;
    (match as Match).rounds.push(next);
    phase = "result";
    resultAt = performance.now();
    draw();
};

const press = (side: Side, stamp: number) => {
    if (!match) return;

    if (phase === "wait") {
        window.clearTimeout(waitTimer);
        finishRound({ winner: other(side), reason: "early", times: { left: null, right: null } });
        return;
    }

    if (phase === "signal") {
        const time = stamp - signalAt;
        if (time < GUESS_LIMIT) {
            finishRound({ winner: other(side), reason: "early", times: { left: null, right: null } });
            return;
        }
        winnerStamp = stamp;
        finishRound({
            winner: side,
            reason: "faster",
            times: { left: null, right: null, [side]: time } as Record<Side, number | null>,
        });
        return;
    }

    // The slower player, still in time to see their own number.
    if (phase === "result" && round && round.reason === "faster" && side !== round.winner) {
        if (round.times[side] !== null || stamp - winnerStamp > LATE_WINDOW) return;

        if (stamp === winnerStamp) {
            // A dead heat: nobody scores, play the round again.
            match.rounds.pop();
            startRound();
            return;
        }

        round.times[side] = stamp - signalAt;
        draw();
    }
};

const next = () => {
    if (phase !== "result" || performance.now() - resultAt < NEXT_LOCK) return;
    if (match && matchWinner(match)) {
        phase = "done";
        doneAt = performance.now();
        draw();
    } else {
        startRound();
    }
};

const handlers: Handlers = {
    start: (names, bestOf) => {
        setup = { names, bestOf };
        save(STORAGE_KEY, setup);
        match = {
            names: {
                left: names.left,
                right: names.right,
            },
            bestOf,
            rounds: [],
        };
        startRound();
    },
    press,
    next,
    // The winner screen ignores presses for a moment, so a player still
    // mashing Space does not skip straight past it.
    rematch: () => {
        if (!match || performance.now() - doneAt < DONE_LOCK) return;
        match = { ...match, rounds: [] };
        startRound();
    },
    setup: () => {
        if (performance.now() - doneAt < DONE_LOCK) return;
        phase = "setup";
        draw();
    },
};

window.addEventListener("keydown", (event) => {
    if (phase === "setup" || event.repeat) return;

    if (event.code === KEYS.left || event.code === KEYS.right) {
        event.preventDefault();
        press(event.code === KEYS.left ? "left" : "right", event.timeStamp);
    } else if (event.code === "Space" || event.code === "Enter") {
        if (phase !== "result") return;
        event.preventDefault();
        next();
    }
});

// Timers stall in a hidden tab, so a round in progress starts over.
document.addEventListener("visibilitychange", () => {
    if (document.hidden && (phase === "wait" || phase === "signal")) {
        window.clearTimeout(waitTimer);
    } else if (!document.hidden && (phase === "wait" || phase === "signal")) {
        startRound();
    }
});

// The switch only shows on the setup and winner screens, so a redraw never
// interrupts a round.
onLangChange(draw);

draw();
