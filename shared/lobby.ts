// The lobby: translates the game cards and holds the language switch. The
// cards themselves are written into the page at build time, from games.ts.

import { GAMES } from "./games";
import { lang, langSwitch, onLangChange, translatePage } from "./i18n";
import "./styles/lang.css";

const LOBBY = {
	en: { older: "Older games", olderNote: "Made before the arcade, in their own style.", comingSoon: "Coming soon!" },
	pt: { older: "Jogos antigos", olderNote: "Feitos antes do arcade, cada um no seu estilo.", comingSoon: "Em breve!" },
};

const strings = (key: string): string =>
	GAMES.find((game) => game.id === key)?.description[lang()] ??
	LOBBY[lang()][key as keyof (typeof LOBBY)["en"]] ??
	key;

const translate = () => translatePage(strings);

document.getElementById("lobby-header")?.append(langSwitch());
onLangChange(translate);
translate();
