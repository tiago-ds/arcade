import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";

// Every folder in games/ is its own page, so adding a game needs no config.
const games = Object.fromEntries(
	readdirSync(resolve(__dirname, "games")).map((name) => [
		name,
		resolve(__dirname, "games", name, "index.html"),
	]),
);

export default defineConfig({
	// Relative, so the build works wherever it ends up hosted.
	base: "./",
	build: {
		rollupOptions: {
			input: { lobby: resolve(__dirname, "index.html"), ...games },
		},
	},
});
