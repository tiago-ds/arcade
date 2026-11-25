// Translation for the arcade: English and Brazilian Portuguese.
//
// The language comes from a saved choice, else the browser's languages,
// else English. Each game keeps its own strings next to its code (see
// `defineStrings`); plain HTML text is translated through `data-i18n`
// attributes (see `translatePage`). Switching language re-renders in
// place, so a game in progress keeps its state.

import { load, save } from "./storage";

export const LANGS = ["en", "pt"] as const;
export type Lang = (typeof LANGS)[number];

const STORAGE_KEY = "arcade:lang";

// The locale passed to Intl, for plurals and number formatting.
const LOCALES: Record<Lang, string> = { en: "en", pt: "pt-BR" };

const isLang = (value: unknown): value is Lang => LANGS.includes(value as Lang);

const fromBrowser = (): Lang => {
	for (const tag of navigator.languages ?? [navigator.language]) {
		const base = tag.toLowerCase().split("-")[0];
		if (isLang(base)) return base;
	}
	return "en";
};

let current: Lang = (() => {
	const saved = load<string | null>(STORAGE_KEY, null);
	return isLang(saved) ? saved : fromBrowser();
})();

const listeners = new Set<(lang: Lang) => void>();

export const lang = (): Lang => current;

export const setLang = (next: Lang): void => {
	if (next === current) return;
	current = next;
	save(STORAGE_KEY, next);
	document.documentElement.lang = LOCALES[next];
	listeners.forEach((listener) => listener(next));
};

// Called after every language change, e.g. to re-render the screen.
export const onLangChange = (listener: (lang: Lang) => void): void => {
	listeners.add(listener);
};

// ---------- Strings ----------

// A string, or a function of parameters for text with names and numbers.
type Entry = string | ((...args: any[]) => string);

// English is the source; the Portuguese table must have every key, with the
// same kind of entry, or the type check fails.
export const defineStrings = <T extends Record<string, Entry>>(table: {
	en: T;
	pt: { [K in keyof T]: T[K] };
}) => {
	return <K extends keyof T>(key: K): T[K] => table[current][key];
};

// "1 point" or "2 points", in the current language. Zero is plural in both:
// the plural rules for Portuguese call it singular, but "0 pontos" is what
// people write in Brazil.
export const plural = (count: number, forms: { one: string; other: string }): string =>
	count !== 0 && new Intl.PluralRules(LOCALES[current]).select(count) === "one" ? forms.one : forms.other;

// Numbers in the current language: 0.231 in English, 0,231 in Portuguese.
export const formatNumber = (value: number, options: Intl.NumberFormatOptions = {}): string =>
	new Intl.NumberFormat(LOCALES[current], options).format(value);

// ---------- Static HTML ----------

// Fills `data-i18n="key"` elements with their text, and
// `data-i18n-attr="aria-label:key;placeholder:key"` with attributes.
export const translatePage = (strings: (key: string) => Entry, root: ParentNode = document): void => {
	const text = (key: string) => {
		const entry = strings(key);
		return typeof entry === "function" ? entry() : entry;
	};

	root.querySelectorAll<HTMLElement>("[data-i18n]").forEach((el) => {
		el.textContent = text(el.dataset.i18n!);
	});
	root.querySelectorAll<HTMLElement>("[data-i18n-attr]").forEach((el) => {
		el.dataset.i18nAttr!.split(";").forEach((pair) => {
			const [attr, key] = pair.split(":").map((part) => part.trim());
			el.setAttribute(attr, text(key));
		});
	});
};

// ---------- The switch ----------

// A small EN | PT control. Each game places and colours it to suit its look
// through the `.lang-switch` class.
export const langSwitch = (): HTMLElement => {
	const group = document.createElement("div");
	group.className = "lang-switch";
	group.setAttribute("role", "group");
	group.setAttribute("aria-label", "Language / Idioma");

	const buttons = LANGS.map((code) => {
		const button = document.createElement("button");
		button.type = "button";
		button.textContent = code.toUpperCase();
		button.lang = LOCALES[code];
		button.setAttribute("aria-label", code === "en" ? "English" : "Português");
		button.addEventListener("click", () => setLang(code));
		return button;
	});

	const mark = () =>
		buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(LANGS[i] === current)));

	mark();
	onLangChange(mark);
	group.append(...buttons);
	return group;
};

document.documentElement.lang = LOCALES[current];
