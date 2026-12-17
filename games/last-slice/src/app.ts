import { onLangChange } from "../../../shared/i18n";
import { load, save } from "../../../shared/storage";
import "../../../shared/styles/lang.css";
import { type Mode, type Phase, type State, initialState } from "./game";
import { type Screen, endScreen, playScreen, roundScreen, setupScreen } from "./view";

// @ts-ignore
import "./styles.scss";

const MODE_KEY = "last-slice:mode";
const GAME_KEY = "last-slice:game";

const SCREENS: Record<Phase, Screen> = {
	setup: setupScreen,
	play: playScreen,
	round: roundScreen,
	end: endScreen,
};

// A game in progress survives a reload.
const saved = load<State | null>(GAME_KEY, null);
let state: State =
	saved && saved.phase in SCREENS && Array.isArray(saved.pawns) && Array.isArray(saved.walls)
		? saved
		: initialState(load<Mode>(MODE_KEY, "two"));

const root = document.getElementById("app") as HTMLElement;
let cleanups: (() => void)[] = [];

const render = () => {
	cleanups.forEach((cleanup) => cleanup());
	cleanups = [];
	root.replaceChildren(SCREENS[state.phase](state, act, (cleanup) => cleanups.push(cleanup)));
	document.body.dataset.phase = state.phase;
	(root.querySelector("[data-autofocus]") as HTMLElement | null)?.focus({ preventScroll: true });
};

const act = (next: State) => {
	if (next.mode !== state.mode) save(MODE_KEY, next.mode);
	const moved = next.phase !== state.phase;
	state = next;
	save(GAME_KEY, state);
	render();
	if (moved) window.scrollTo(0, 0);
};

onLangChange(render);

render();
