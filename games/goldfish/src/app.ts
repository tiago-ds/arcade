import { onLangChange } from "../../../shared/i18n";
import { load, save } from "../../../shared/storage";
import "../../../shared/styles/lang.css";
import { GAME_KEY, SETUP_KEY } from "./constants";
import { type Phase, type Setup, type State, defaultSetup, initialState, resume } from "./game";
import {
    type Screen,
    endScreen,
    handOnScreen,
    readyScreen,
    roundScreen,
    setupScreen,
    turnOverScreen,
    turnScreen,
    wordsScreen,
} from "./view";

// @ts-ignore
import "./styles.scss";

const SCREENS: Record<Phase, Screen> = {
    setup: setupScreen,
    words: wordsScreen,
    handOn: handOnScreen,
    round: roundScreen,
    ready: readyScreen,
    turn: turnScreen,
    turnOver: turnOverScreen,
    end: endScreen,
};

// A game in progress survives a reload, so a party doesn't lose its bowl.
const saved = load<State | null>(GAME_KEY, null);
let state: State =
    saved && saved.phase in SCREENS && Array.isArray(saved.words)
        ? resume(saved, Date.now())
        : initialState(load<Setup>(SETUP_KEY, defaultSetup()));

const root = document.getElementById("app") as HTMLElement;
let cleanups: (() => void)[] = [];

const render = () => {
    cleanups.forEach((cleanup) => cleanup());
    cleanups = [];
    root.replaceChildren(SCREENS[state.phase](state, act, (cleanup) => cleanups.push(cleanup)));
    document.body.dataset.phase = state.phase;
    (root.querySelector("[data-autofocus]") as HTMLElement | null)?.focus({ preventScroll: true });
};

// `quiet`: the screen has already shown the change itself.
const act = (next: State, quiet = false) => {
    if (next.setup !== state.setup) save(SETUP_KEY, next.setup);
    const moved = next.phase !== state.phase;
    state = next;
    save(GAME_KEY, state);
    if (quiet) return;
    render();
    if (moved) window.scrollTo(0, 0);
};

// The switch shows on the setup and end screens only.
onLangChange(render);

render();
