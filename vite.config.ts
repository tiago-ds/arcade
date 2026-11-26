import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { type Plugin, defineConfig } from "vite";
import { GAMES, type Game, type GameGroup } from "./shared/games";

// Every folder in games/ is its own page, so adding a game needs no config.
const games = Object.fromEntries(
	readdirSync(resolve(__dirname, "games")).map((name) => [
		name,
		resolve(__dirname, "games", name, "index.html"),
	]),
);

const SITE = "https://tiago-ds.github.io/arcade/";

const escape = (text: string) =>
	text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const card = (game: Game) => `<li>
	<a class="game" href="${escape(game.url)}">
		<img src="${escape(game.icon)}" alt="" width="72" height="72" />
		<span>
			<strong class="title">${escape(game.name)}</strong>
			<span data-i18n="${escape(game.id)}">${escape(game.description.en)}</span>
		</span>
	</a>
</li>`;

const cards = (group: GameGroup) => GAMES.filter((game) => game.group === group).map(card).join("\n");

// "Coming soon" tiles that fill the last row of the grid on wider screens:
// enough for rows of three, and the first ones also for rows of two (the
// classes say which; see index.html). Phones, with the list, show none.
const comingSoon = () => {
	const count = GAMES.filter((game) => game.group === "arcade").length;
	const forThree = (3 - (count % 3)) % 3;
	const forTwo = (2 - (count % 2)) % 2;
	return Array.from({ length: Math.max(forThree, forTwo) }, (_, i) => {
		const classes = ["soon", i < forThree && "soon--3", i < forTwo && "soon--2"].filter(Boolean).join(" ");
		return `<li class="${classes}" aria-hidden="true">
	<span class="soon__icon">?</span>
	<strong class="title" data-i18n="comingSoon">Coming soon!</strong>
</li>`;
	}).join("\n");
};

// The list with absolute addresses, for sites other than the lobby.
const gamesJson = (site: string) =>
	JSON.stringify(
		GAMES.map((game) => ({
			...game,
			url: new URL(game.url, site).href,
			icon: new URL(game.icon, site).href,
		})),
		null,
		"\t",
	);

// Writes the game cards into the lobby, and publishes the list as games.json
// (served in dev too, open to other origins so the portfolio can read it).
const gameList = (): Plugin => ({
	name: "game-list",
	transformIndexHtml: {
		order: "pre",
		handler: (html, ctx) =>
			ctx.path === "/index.html"
				? html
						.replace("<!-- games:arcade -->", `${cards("arcade")}\n${comingSoon()}`)
						.replace("<!-- games:older -->", cards("older"))
				: html,
	},
	configureServer(server) {
		server.middlewares.use("/games.json", (req, res) => {
			res.setHeader("Content-Type", "application/json");
			res.setHeader("Access-Control-Allow-Origin", "*");
			res.end(gamesJson(`http://${req.headers.host}/`));
		});
	},
	generateBundle() {
		this.emitFile({ type: "asset", fileName: "games.json", source: gamesJson(SITE) });
	},
});

export default defineConfig({
	// Relative, so the build works wherever it ends up hosted.
	base: "./",
	plugins: [gameList()],
	build: {
		rollupOptions: {
			input: { lobby: resolve(__dirname, "index.html"), ...games },
		},
	},
});
