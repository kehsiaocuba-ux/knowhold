package main

import "strings"

// The launcher's few texts, in the languages of the game. The computer's language chooses them.
type launcherTexts struct {
	open, guide, quit, tip    string
	runningTitle, runningBody string
	cannotStart, noBrowser    string
}

var allTexts = map[string]launcherTexts{
	"en": {
		open:         "Open Knowhold",
		guide:        "Player's guide (PDF)",
		quit:         "Quit Knowhold",
		tip:          "Knowhold: the Grand Prix of Knowledge",
		runningTitle: "Knowhold is running",
		runningBody:  "The game opens in its own window. This icon stays here while it is open: right-click it to open the game again or to quit.",
		cannotStart:  "Knowhold could not start.",
		noBrowser:    "Knowhold could not open a window. Open this address in your web browser:",
	},
	"es": {
		open:         "Abrir Knowhold",
		guide:        "Guía del jugador (PDF)",
		quit:         "Salir de Knowhold",
		tip:          "Knowhold: el Gran Premio del Conocimiento",
		runningTitle: "Knowhold está abierto",
		runningBody:  "El juego se abre en su propia ventana. Este ícono se queda aquí mientras está abierto: haz clic derecho en él para abrir el juego otra vez o para salir.",
		cannotStart:  "Knowhold no pudo empezar.",
		noBrowser:    "Knowhold no pudo abrir una ventana. Abre esta dirección en tu navegador:",
	},
	"fr": {
		open:         "Ouvrir Knowhold",
		guide:        "Guide du joueur (PDF)",
		quit:         "Quitter Knowhold",
		tip:          "Knowhold : le Grand Prix du Savoir",
		runningTitle: "Knowhold est ouvert",
		runningBody:  "Le jeu s'ouvre dans sa propre fenêtre. Cette icône reste ici tant qu'il est ouvert : fais un clic droit dessus pour rouvrir le jeu ou pour quitter.",
		cannotStart:  "Knowhold n'a pas pu démarrer.",
		noBrowser:    "Knowhold n'a pas pu ouvrir de fenêtre. Ouvre cette adresse dans ton navigateur :",
	},
}

// texts in the computer's language (English when the game does not have it).
func texts() launcherTexts {
	return allTexts[systemLanguage()]
}

// languageFromLocale turns a locale like "es_MX.UTF-8" or "fr-CA" into "es", "fr" or "en".
func languageFromLocale(locale string) string {
	code := strings.ToLower(locale)
	if len(code) >= 2 {
		code = code[:2]
	}
	if _, ok := allTexts[code]; ok {
		return code
	}
	return "en"
}
