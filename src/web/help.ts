/**
 * The Help screen and the downloadable guide (PDF): the same sections, written out in each language.
 * Short texts on the other screens go through t() (src/shared/i18n.ts); these long texts are kept here whole,
 * so each language can say things in its own way.
 *
 * A section has a title, an icon, paragraphs, lists and tips. `shot` names a picture of the game taken by
 * `npm run guide` (scripts/guide.ts) for the PDF. `squares` shows the pictures of board squares next to the text.
 */

import type { Square } from "../engine/board";
import type { Language } from "../shared/i18n";

export type HelpBlock =
  | string
  | { list: string[] }
  | { steps: string[] }
  | { tip: string }
  | { squares: Square[] };

export interface HelpSection {
  id: string;
  icon: string;
  title: string;
  blocks: HelpBlock[];
  /** A screenshot for the guide (see scripts/guide.ts). */
  shot?: string;
}

export interface HelpText {
  title: string;
  intro: string;
  contents: string;
  download: string;
  downloadHint: string;
  backToTop: string;
  /** The cover of the downloadable guide. */
  guide: { title: string; subtitle: string; footer: string; contentsHint: string };
  sections: HelpSection[];
}

export interface AboutText {
  title: string;
  lines: string[];
  repository: string;
  dedication: string;
  license: string;
}

const EN: HelpText = {
  title: "Help",
  intro: "Everything you need to play Knowhold, step by step. Choose a topic, or read it all from the top.",
  contents: "Contents",
  download: "Download the guide (PDF)",
  downloadHint: "The same help with pictures of the game, to read or print without a connection.",
  backToTop: "Back to the contents",
  guide: { title: "Player's guide", subtitle: "How to play Knowhold, step by step, with pictures of the game.", footer: "Knowhold · Player's guide", contentsHint: "Click a title to go to its page. At the end of every part, a link brings you back here." },
  sections: [
    {
      id: "start",
      icon: "🏁",
      title: "What is Knowhold?",
      shot: "home",
      blocks: [
        "Knowhold is a board game of knowledge, like a car race. Each player drives a race car around the track. When you stop on a subject square, you answer questions. Answer well and the square becomes yours. Other players then pay you when they stop there.",
        "The player with the most points wins. You can play with 2 to 8 players or teams on one computer or tablet, taking turns.",
        "Everything starts on the Home screen. You can always come back to it with the 🏠 Home button at the top. A game waits for you while you look at other screens.",
      ],
    },
    {
      id: "new-game",
      icon: "🎲",
      title: "Starting a game",
      shot: "setup",
      blocks: [
        "On the Home screen, press New game. Then:",
        {
          steps: [
            "Choose 👤 Individuals (everyone plays for themselves) or 👥 Teams.",
            "Type a nickname for each player. Use nicknames, not full names: the winner goes on the Hall of Fame.",
            "Choose the grade (1st to 12th) and the difficulty (normal, hard or genius). The subjects for that grade are shown.",
            "Choose the board: 40, 80 or 120 squares, or another size from 20 to 160.",
            "Choose how long the game lasts: the number of turns for each player (40, 80, 120 or another number).",
            "Press Start the game.",
          ],
        },
        { tip: "Teams: each team needs at least two members. The members take turns to answer, and the whole team can help." },
      ],
    },
    {
      id: "turn",
      icon: "🚗",
      title: "Your turn",
      shot: "board",
      blocks: [
        "Everyone starts with 500 points on the Start square. On your turn:",
        {
          steps: [
            "Press 🎲 Roll the dice (or the Enter key). Your car drives forward, one square at a time.",
            "The card on the board tells you what the square means.",
            "Press the big button on the card to go on: start the questions, take the points, and so on.",
            "At the end, press End the turn. The next player goes.",
          ],
        },
        "Each time you pass Start you get a lap bonus of 50 points.",
        "The grade and the difficulty of the game are always shown at the top of the side panel and on every question.",
        { tip: "Before you roll, you can also make a deal with another player (see Deals)." },
        { tip: "To see a square up close, move the mouse over it (on a tablet, tap it): a card shows what it is, who owns it and at which level, and what a visitor pays there for 0 to 5 right answers." },
      ],
    },
    {
      id: "subjects",
      icon: "📚",
      title: "Subject squares",
      shot: "question",
      blocks: [
        "Most squares are subjects: Art, History, Sports, Math, Geography, Biology, Physics, Chemistry, Ethics and Religions. Younger grades have fewer subjects.",
        { squares: ["art", "history", "sports", "math", "geography", "biology", "physics", "chemistry", "ethics", "religions"] },
        "When you stop on one, you answer 5 questions in that subject. Pick an answer with the mouse, or with the keys A, B, C and D. The right answer is shown after each question.",
        {
          list: [
            "A free square: every right answer earns points. With 4 or 5 right, the square becomes yours at level 1.",
            "Your own square: with all 5 right you choose: the points for its level, or a level up. A higher level makes others pay more. Squares go up to level 20.",
            "Someone else's square: you pay the owner a cost. Every right answer makes the cost smaller. With 5 right you pay nothing, and the square loses a level.",
            "If the owner has several squares of the same subject, the cost is multiplied.",
          ],
        },
      ],
    },
    {
      id: "learn-more",
      icon: "📖",
      title: "Learn more",
      shot: "learn-more",
      blocks: [
        "After you answer a question, right or wrong, press 📖 Learn more (or the L key). A window tells you more about the answer: who, when, where and why.",
        "The game waits while the window is open. Close it with the Close button, Enter or Escape.",
        { tip: "Learn more is the best way to remember the answer next time. It works in games and in practice." },
      ],
    },
    {
      id: "special",
      icon: "✨",
      title: "Special squares",
      shot: "any",
      blocks: [
        { squares: ["any", "forward", "back", "addPoints", "subtractPoints", "distributePoints", "quick", "start"] },
        {
          list: [
            "Any subject: choose the subject you know best and answer 5 questions. 0 right: −400 points, 1: −200, 2: 0, 3: +100, 4: +200, 5 right: +400.",
            "Go Forward and Go Back: your car drives to the next (or the previous) Any subject square, and you take its test.",
            "+ Points: you win the number you rolled to get there, times 20 points.",
            "− Points: you lose the number you rolled, times 20 points.",
            "Share: you give the number you rolled, times 10 points, to each other player.",
            "Quick: a quick game against the clock (see Quick games).",
          ],
        },
      ],
    },
    {
      id: "quick",
      icon: "⚡",
      title: "Quick games",
      shot: "quick",
      blocks: [
        "Each Quick square has its own game: Quick Math, Quick Countries or Quick Capitals. The game is written on the square.",
        {
          steps: [
            "Press Get ready, then Start the clock.",
            "Answer 10 questions as fast as you can. They get harder as you go.",
            "A right answer adds 5 seconds to the clock. A wrong answer takes 5 seconds away.",
            "If the time runs out, you score 0. Answer all 10 in time for the most points.",
          ],
        },
      ],
    },
    {
      id: "deals",
      icon: "🤝",
      title: "Deals",
      shot: "deal",
      blocks: [
        "At the start of your turn, before you roll, press 🤝 Make a deal first. Choose a player, then:",
        {
          list: [
            "Swap squares: click your squares to give and theirs to take. The total levels must be the same on both sides.",
            "Buy a square: click one of their squares. The price is three times its top cost (300 points a level).",
          ],
        },
        "The other player says yes or no. Either way, you then roll the dice.",
      ],
    },
    {
      id: "below-zero",
      icon: "💰",
      title: "Below zero, and the end of the game",
      shot: "sell",
      blocks: [
        "If your points go below zero, you must sell squares to the other players, at a fixed price of 150 points a level, until you are back at zero or above. The buyer must agree.",
        "If nobody buys enough, you are out of the game, and your squares are free again.",
        "The game ends when only one player is left, or when everyone has played all their turns. Then the most points wins. Players who are out come last, and the first one out is last of all.",
      ],
    },
    {
      id: "practice",
      icon: "🎯",
      title: "Practice",
      shot: "practice",
      blocks: [
        "Practice is for learning, with no points at stake. On the Home screen, press New practice.",
        {
          steps: [
            "Type your nickname and choose the grade and the difficulty.",
            "Choose how many questions in a round: 10, 20, 50 or another number.",
            "Choose a subject, All subjects, or a Quick game.",
          ],
        },
        "The top line shows your name, the question number, how many questions are left, and a clock. The clock stops while the right answer is shown, so you can read it calmly.",
        "A round with every answer right goes on the Practice Hall of Fame, if it is fast enough.",
        { tip: "Questions you have already seen come back only after you have seen all the others of that subject." },
      ],
    },
    {
      id: "hall-of-fame",
      icon: "🏆",
      title: "Hall of Fame",
      shot: "hof",
      blocks: [
        "The Hall of Fame keeps the best results on this computer.",
        {
          list: [
            "Games: the winners, with one list for each number of players, number of turns and difficulty (and board size).",
            "Practice: the fastest rounds with every answer right, with one list for each subject, grade, difficulty and number of questions.",
          ],
        },
        "Each list keeps its best 10. Only nicknames are kept.",
        "Press 📄 Download as PDF to save the Hall of Fame as a file you can keep or print.",
      ],
    },
    {
      id: "saves",
      icon: "💾",
      title: "Saved games, options and languages",
      shot: "options",
      blocks: [
        "The game is saved after every step, so closing the page loses nothing: Home offers to continue it.",
        "At the start of a turn you can also save a game under a name (💾 Save the game), load it later, or keep it as a file to move it to another computer.",
        "Options: choose the language (English, Español or Français), turn the sound and the moving pictures on the board on or off, and allow or hide the Ethics and Religions subjects. The speaker button at the top also turns the sound on and off.",
        { tip: "A game keeps the language of its questions. Grades and difficulties appear in a language once their questions have been translated." },
      ],
    },
    {
      id: "phone",
      icon: "📱",
      title: "On a phone or a tablet",
      blocks: [
        "Knowhold plays in the browser of a phone or a tablet too. Turn it sideways for a bigger board, and pass it round: every player answers on the same screen.",
        {
          list: [
            "Android phone or tablet, or a Chromebook: open the menu of Chrome (the three dots) and choose \u201cInstall app\u201d or \u201cAdd to Home screen\u201d.",
            "iPhone or iPad: in Safari, tap the Share button (a square with an arrow going up), then \u201cAdd to Home Screen\u201d.",
            "Android also has a Knowhold app to install from a file (an .apk), for playing with nothing to download at all.",
          ],
        },
        { tip: "Once it is installed, Knowhold starts from its own icon and plays without the internet. Everything stays on that phone or tablet: the saved games, the Hall of Fame and the options." },
      ],
    },
    {
      id: "keys",
      icon: "⌨️",
      title: "Keys",
      blocks: [
        {
          list: [
            "Enter: roll the dice and go on.",
            "A, B, C, D: answer a question.",
            "L: Learn more. Escape closes it.",
            "P or U: points or a level up on your own square.",
            "1 to 9 and 0: choose a subject on an Any subject square.",
          ],
        },
      ],
    },
    {
      id: "grown-ups",
      icon: "👪",
      title: "For parents and teachers",
      blocks: [
        "The questions follow what each school grade learns. Every question has a Learn more text, so the game teaches while it tests.",
        "The questions are drafts written for this game. They have not all been checked by a person yet. If you find a mistake, please tell us on the project page (see About).",
        "Knowhold keeps everything in the browser of this computer. There are no accounts, and only nicknames are stored.",
      ],
    },
  ],
};

const ES: HelpText = {
  title: "Ayuda",
  intro: "Todo lo que necesitas para jugar a Knowhold, paso a paso. Elige un tema o léelo todo desde el principio.",
  contents: "Contenido",
  download: "Descargar la guía (PDF)",
  downloadHint: "La misma ayuda con imágenes del juego, para leerla o imprimirla sin conexión.",
  backToTop: "Volver al contenido",
  guide: { title: "Guía del jugador", subtitle: "Cómo jugar a Knowhold, paso a paso, con imágenes del juego.", footer: "Knowhold · Guía del jugador", contentsHint: "Haz clic en un título para ir a su página. Al final de cada parte, un enlace te trae de vuelta aquí." },
  sections: [
    {
      id: "start",
      icon: "🏁",
      title: "¿Qué es Knowhold?",
      shot: "home",
      blocks: [
        "Knowhold es un juego de mesa de conocimientos, como una carrera de autos. Cada jugador conduce un auto de carreras por la pista. Cuando te detienes en una casilla de materia, respondes preguntas. Si respondes bien, la casilla es tuya. Después, los demás jugadores te pagan cuando se detienen allí.",
        "Gana el jugador con más puntos. Pueden jugar de 2 a 8 jugadores o equipos en una computadora o tableta, por turnos.",
        "Todo empieza en la pantalla de Inicio. Siempre puedes volver a ella con el botón 🏠 Inicio de arriba. La partida te espera mientras miras otras pantallas.",
      ],
    },
    {
      id: "new-game",
      icon: "🎲",
      title: "Empezar una partida",
      shot: "setup",
      blocks: [
        "En la pantalla de Inicio, pulsa Nueva partida. Después:",
        {
          steps: [
            "Elige 👤 Individual (cada uno juega por su cuenta) o 👥 Equipos.",
            "Escribe un apodo para cada jugador. Usa apodos, no nombres completos: el ganador aparece en el Salón de la Fama.",
            "Elige el grado (de 1.º a 12.º) y la dificultad (normal, difícil o genio). Se muestran las materias de ese grado.",
            "Elige el tablero: 40, 80 o 120 casillas, u otro tamaño de 20 a 160.",
            "Elige cuánto dura la partida: el número de turnos de cada jugador (40, 80, 120 u otro número).",
            "Pulsa Empezar la partida.",
          ],
        },
        { tip: "Equipos: cada equipo necesita al menos dos miembros. Los miembros responden por turnos y todo el equipo puede ayudar." },
      ],
    },
    {
      id: "turn",
      icon: "🚗",
      title: "Tu turno",
      shot: "board",
      blocks: [
        "Todos empiezan con 500 puntos en la casilla de Salida. En tu turno:",
        {
          steps: [
            "Pulsa 🎲 Tirar el dado (o la tecla Enter). Tu auto avanza casilla por casilla.",
            "La tarjeta sobre el tablero te dice qué significa la casilla.",
            "Pulsa el botón grande de la tarjeta para seguir: empezar las preguntas, tomar los puntos, etc.",
            "Al final, pulsa Terminar el turno. Juega el siguiente jugador.",
          ],
        },
        "Cada vez que pasas por la Salida recibes un premio de vuelta de 50 puntos.",
        "El grado y la dificultad de la partida se ven siempre arriba del panel lateral y en cada pregunta.",
        { tip: "Antes de tirar el dado también puedes hacer un trato con otro jugador (mira Tratos)." },
        { tip: "Para ver una casilla de cerca, pasa el ratón sobre ella (en una tableta, tócala): una tarjeta muestra qué es, de quién es y en qué nivel, y cuánto paga un visitante allí con 0 a 5 respuestas correctas." },
      ],
    },
    {
      id: "subjects",
      icon: "📚",
      title: "Casillas de materia",
      shot: "question",
      blocks: [
        "La mayoría de las casillas son materias: Arte, Historia, Deportes, Matemáticas, Geografía, Biología, Física, Química, Ética y Religiones. Los grados más pequeños tienen menos materias.",
        { squares: ["art", "history", "sports", "math", "geography", "biology", "physics", "chemistry", "ethics", "religions"] },
        "Cuando te detienes en una, respondes 5 preguntas de esa materia. Elige una respuesta con el ratón o con las teclas A, B, C y D. Después de cada pregunta se muestra la respuesta correcta.",
        {
          list: [
            "Una casilla libre: cada respuesta correcta da puntos. Con 4 o 5 correctas, la casilla es tuya en el nivel 1.",
            "Tu propia casilla: con las 5 correctas eliges: los puntos de su nivel o subir un nivel. Un nivel más alto hace que los demás paguen más. Las casillas llegan hasta el nivel 20.",
            "La casilla de otro jugador: pagas un costo al dueño. Cada respuesta correcta baja el costo. Con 5 correctas no pagas nada y la casilla baja un nivel.",
            "Si el dueño tiene varias casillas de la misma materia, el costo se multiplica.",
          ],
        },
      ],
    },
    {
      id: "learn-more",
      icon: "📖",
      title: "Aprende más",
      shot: "learn-more",
      blocks: [
        "Después de responder una pregunta, bien o mal, pulsa 📖 Aprende más (o la tecla L). Una ventana te cuenta más sobre la respuesta: quién, cuándo, dónde y por qué.",
        "El juego espera mientras la ventana está abierta. Ciérrala con el botón Cerrar, con Enter o con Escape.",
        { tip: "Aprende más es la mejor forma de recordar la respuesta la próxima vez. Funciona en las partidas y en la práctica." },
      ],
    },
    {
      id: "special",
      icon: "✨",
      title: "Casillas especiales",
      shot: "any",
      blocks: [
        { squares: ["any", "forward", "back", "addPoints", "subtractPoints", "distributePoints", "quick", "start"] },
        {
          list: [
            "Cualquier materia: elige la materia que mejor conoces y responde 5 preguntas. 0 correctas: −400 puntos, 1: −200, 2: 0, 3: +100, 4: +200, 5 correctas: +400.",
            "Avanzar y Retroceder: tu auto va a la siguiente (o a la anterior) casilla de Cualquier materia y haces su prueba.",
            "+ Puntos: ganas el número que sacaste para llegar allí, por 20 puntos.",
            "− Puntos: pierdes el número que sacaste, por 20 puntos.",
            "Compartir: das el número que sacaste, por 10 puntos, a cada uno de los demás jugadores.",
            "Rápido: un juego rápido contra el reloj (mira Juegos rápidos).",
          ],
        },
      ],
    },
    {
      id: "quick",
      icon: "⚡",
      title: "Juegos rápidos",
      shot: "quick",
      blocks: [
        "Cada casilla Rápido tiene su propio juego: Matemáticas rápidas, Países rápidos o Capitales rápidas. El juego está escrito en la casilla.",
        {
          steps: [
            "Pulsa Prepárate y después Iniciar el reloj.",
            "Responde 10 preguntas lo más rápido que puedas. Se vuelven más difíciles a medida que avanzas.",
            "Una respuesta correcta suma 5 segundos al reloj. Una incorrecta resta 5 segundos.",
            "Si se acaba el tiempo, obtienes 0. Responde las 10 a tiempo para ganar más puntos.",
          ],
        },
      ],
    },
    {
      id: "deals",
      icon: "🤝",
      title: "Tratos",
      shot: "deal",
      blocks: [
        "Al empezar tu turno, antes de tirar el dado, pulsa 🤝 Hacer un trato primero. Elige un jugador y después:",
        {
          list: [
            "Intercambiar casillas: haz clic en tus casillas para dar y en las suyas para recibir. La suma de niveles debe ser igual en los dos lados.",
            "Comprar una casilla: haz clic en una de sus casillas. El precio es tres veces su costo máximo (300 puntos por nivel).",
          ],
        },
        "El otro jugador dice sí o no. En los dos casos, después tiras el dado.",
      ],
    },
    {
      id: "below-zero",
      icon: "💰",
      title: "Bajo cero y el final de la partida",
      shot: "sell",
      blocks: [
        "Si tus puntos bajan de cero, debes vender casillas a los demás jugadores, a un precio fijo de 150 puntos por nivel, hasta volver a cero o más. El comprador debe aceptar.",
        "Si nadie compra lo suficiente, quedas fuera de la partida y tus casillas vuelven a estar libres.",
        "La partida termina cuando solo queda un jugador o cuando todos han jugado todos sus turnos. Entonces gana quien tenga más puntos. Los jugadores que quedaron fuera van al final, y el primero que salió es el último de todos.",
      ],
    },
    {
      id: "practice",
      icon: "🎯",
      title: "Práctica",
      shot: "practice",
      blocks: [
        "La práctica es para aprender, sin puntos en juego. En la pantalla de Inicio, pulsa Nueva práctica.",
        {
          steps: [
            "Escribe tu apodo y elige el grado y la dificultad.",
            "Elige cuántas preguntas tiene una ronda: 10, 20, 50 u otro número.",
            "Elige una materia, Todas las materias o un juego rápido.",
          ],
        },
        "La línea de arriba muestra tu nombre, el número de la pregunta, cuántas preguntas quedan y un reloj. El reloj se detiene mientras se muestra la respuesta correcta, para que puedas leerla con calma.",
        "Una ronda con todas las respuestas correctas entra en el Salón de la Fama de práctica, si es lo bastante rápida.",
        { tip: "Las preguntas que ya viste vuelven solo después de que hayas visto todas las demás de esa materia." },
      ],
    },
    {
      id: "hall-of-fame",
      icon: "🏆",
      title: "Salón de la Fama",
      shot: "hof",
      blocks: [
        "El Salón de la Fama guarda los mejores resultados en esta computadora.",
        {
          list: [
            "Partidas: los ganadores, con una lista por cada número de jugadores, número de turnos y dificultad (y tamaño del tablero).",
            "Práctica: las rondas más rápidas con todas las respuestas correctas, con una lista por cada materia, grado, dificultad y número de preguntas.",
          ],
        },
        "Cada lista guarda sus 10 mejores. Solo se guardan apodos.",
        "Pulsa 📄 Descargar en PDF para guardar el Salón de la Fama en un archivo que puedes conservar o imprimir.",
      ],
    },
    {
      id: "saves",
      icon: "💾",
      title: "Partidas guardadas, opciones e idiomas",
      shot: "options",
      blocks: [
        "La partida se guarda después de cada paso, así que cerrar la página no pierde nada: Inicio te ofrece continuarla.",
        "Al empezar un turno también puedes guardar la partida con un nombre (💾 Guardar la partida), cargarla más tarde o guardarla como archivo para llevarla a otra computadora.",
        "Opciones: elige el idioma (English, Español o Français), activa o desactiva el sonido y las imágenes en movimiento del tablero, y permite u oculta las materias de Ética y Religiones. El botón del altavoz de arriba también activa y desactiva el sonido.",
        { tip: "Una partida conserva el idioma de sus preguntas. Los grados y dificultades aparecen en un idioma cuando sus preguntas ya están traducidas." },
      ],
    },
    {
      id: "phone",
      icon: "📱",
      title: "En un celular o una tableta",
      blocks: [
        "Knowhold también se juega en el navegador de un celular o una tableta. Ponlo de lado para ver el tablero más grande y pásalo de mano en mano: todos responden en la misma pantalla.",
        {
          list: [
            "Celular o tableta Android, o una Chromebook: abre el menú de Chrome (los tres puntos) y elige \u00abInstalar aplicación\u00bb o \u00abAgregar a la pantalla principal\u00bb.",
            "iPhone o iPad: en Safari, toca el botón Compartir (un cuadrado con una flecha hacia arriba) y luego \u00abAñadir a pantalla de inicio\u00bb.",
            "Android también tiene una aplicación de Knowhold que se instala desde un archivo (.apk), para jugar sin descargar nada más.",
          ],
        },
        { tip: "Una vez instalado, Knowhold se abre desde su propio ícono y se juega sin internet. Todo se queda en ese celular o tableta: las partidas guardadas, el Salón de la Fama y las opciones." },
      ],
    },
    {
      id: "keys",
      icon: "⌨️",
      title: "Teclas",
      blocks: [
        {
          list: [
            "Enter: tirar el dado y seguir.",
            "A, B, C, D: responder una pregunta.",
            "L: Aprende más. Escape lo cierra.",
            "P o U: puntos o subir de nivel en tu propia casilla.",
            "1 a 9 y 0: elegir una materia en una casilla de Cualquier materia.",
          ],
        },
      ],
    },
    {
      id: "grown-ups",
      icon: "👪",
      title: "Para madres, padres y docentes",
      blocks: [
        "Las preguntas siguen lo que se aprende en cada grado escolar. Cada pregunta tiene un texto de Aprende más, así que el juego enseña mientras pregunta.",
        "Las preguntas son borradores escritos para este juego. Todavía no las ha revisado todas una persona. Si encuentras un error, avísanos en la página del proyecto (mira Acerca de).",
        "Knowhold guarda todo en el navegador de esta computadora. No hay cuentas y solo se guardan apodos.",
      ],
    },
  ],
};

const FR: HelpText = {
  title: "Aide",
  intro: "Tout ce qu'il faut pour jouer à Knowhold, pas à pas. Choisis un sujet, ou lis tout depuis le début.",
  contents: "Sommaire",
  download: "Télécharger le guide (PDF)",
  downloadHint: "La même aide avec des images du jeu, à lire ou à imprimer sans connexion.",
  backToTop: "Retour au sommaire",
  guide: { title: "Guide du joueur", subtitle: "Comment jouer à Knowhold, pas à pas, avec des images du jeu.", footer: "Knowhold · Guide du joueur", contentsHint: "Clique sur un titre pour aller à sa page. À la fin de chaque partie, un lien te ramène ici." },
  sections: [
    {
      id: "start",
      icon: "🏁",
      title: "Qu'est-ce que Knowhold ?",
      shot: "home",
      blocks: [
        "Knowhold est un jeu de plateau sur les connaissances, comme une course automobile. Chaque joueur conduit une voiture de course sur la piste. Quand tu t'arrêtes sur une case de matière, tu réponds à des questions. Si tu réponds bien, la case est à toi. Ensuite, les autres joueurs te paient quand ils s'y arrêtent.",
        "Le joueur qui a le plus de points gagne. On peut jouer de 2 à 8 joueurs ou équipes sur un ordinateur ou une tablette, chacun son tour.",
        "Tout commence sur l'écran d'accueil. Tu peux toujours y revenir avec le bouton 🏠 Accueil en haut. La partie t'attend pendant que tu regardes d'autres écrans.",
      ],
    },
    {
      id: "new-game",
      icon: "🎲",
      title: "Commencer une partie",
      shot: "setup",
      blocks: [
        "Sur l'écran d'accueil, appuie sur Nouvelle partie. Ensuite :",
        {
          steps: [
            "Choisis 👤 Individuel (chacun joue pour soi) ou 👥 Équipes.",
            "Écris un pseudo pour chaque joueur. Utilise des pseudos, pas des noms complets : le gagnant entre au Panthéon.",
            "Choisis l'année scolaire (de la 1re à la 12e) et la difficulté (normal, difficile ou génie). Les matières de cette année s'affichent.",
            "Choisis le plateau : 40, 80 ou 120 cases, ou une autre taille de 20 à 160.",
            "Choisis la durée de la partie : le nombre de tours de chaque joueur (40, 80, 120 ou un autre nombre).",
            "Appuie sur Commencer la partie.",
          ],
        },
        { tip: "Équipes : chaque équipe a besoin d'au moins deux membres. Les membres répondent chacun leur tour, et toute l'équipe peut aider." },
      ],
    },
    {
      id: "turn",
      icon: "🚗",
      title: "Ton tour",
      shot: "board",
      blocks: [
        "Tout le monde commence avec 500 points sur la case Départ. À ton tour :",
        {
          steps: [
            "Appuie sur 🎲 Lancer le dé (ou la touche Entrée). Ta voiture avance, case par case.",
            "La carte sur le plateau te dit ce que veut dire la case.",
            "Appuie sur le grand bouton de la carte pour continuer : commencer les questions, prendre les points, etc.",
            "À la fin, appuie sur Finir le tour. C'est au joueur suivant.",
          ],
        },
        "Chaque fois que tu passes par le Départ, tu gagnes une prime de tour de 50 points.",
        "L'année et la difficulté de la partie sont toujours affichées en haut du panneau de côté et sur chaque question.",
        { tip: "Avant de lancer le dé, tu peux aussi conclure un marché avec un autre joueur (voir Marchés)." },
        { tip: "Pour voir une case de près, passe la souris dessus (sur une tablette, touche-la) : une carte montre ce que c'est, à qui elle est et à quel niveau, et ce que paie un visiteur pour 0 à 5 bonnes réponses." },
      ],
    },
    {
      id: "subjects",
      icon: "📚",
      title: "Les cases de matière",
      shot: "question",
      blocks: [
        "La plupart des cases sont des matières : Art, Histoire, Sport, Maths, Géographie, Biologie, Physique, Chimie, Éthique et Religions. Les plus petites classes ont moins de matières.",
        { squares: ["art", "history", "sports", "math", "geography", "biology", "physics", "chemistry", "ethics", "religions"] },
        "Quand tu t'arrêtes sur l'une d'elles, tu réponds à 5 questions de cette matière. Choisis une réponse avec la souris, ou avec les touches A, B, C et D. La bonne réponse s'affiche après chaque question.",
        {
          list: [
            "Une case libre : chaque bonne réponse rapporte des points. Avec 4 ou 5 bonnes réponses, la case est à toi au niveau 1.",
            "Ta propre case : avec 5 bonnes réponses, tu choisis : les points de son niveau, ou un niveau de plus. Un niveau plus haut fait payer plus les autres. Les cases montent jusqu'au niveau 20.",
            "La case d'un autre joueur : tu paies un coût au propriétaire. Chaque bonne réponse fait baisser le coût. Avec 5 bonnes réponses, tu ne paies rien, et la case perd un niveau.",
            "Si le propriétaire a plusieurs cases de la même matière, le coût est multiplié.",
          ],
        },
      ],
    },
    {
      id: "learn-more",
      icon: "📖",
      title: "En savoir plus",
      shot: "learn-more",
      blocks: [
        "Après avoir répondu à une question, juste ou faux, appuie sur 📖 En savoir plus (ou la touche L). Une fenêtre t'en dit plus sur la réponse : qui, quand, où et pourquoi.",
        "Le jeu attend pendant que la fenêtre est ouverte. Ferme-la avec le bouton Fermer, Entrée ou Échap.",
        { tip: "En savoir plus est le meilleur moyen de retenir la réponse pour la prochaine fois. Ça marche dans les parties et à l'entraînement." },
      ],
    },
    {
      id: "special",
      icon: "✨",
      title: "Les cases spéciales",
      shot: "any",
      blocks: [
        { squares: ["any", "forward", "back", "addPoints", "subtractPoints", "distributePoints", "quick", "start"] },
        {
          list: [
            "Matière au choix : choisis la matière que tu connais le mieux et réponds à 5 questions. 0 bonne réponse : −400 points, 1 : −200, 2 : 0, 3 : +100, 4 : +200, 5 bonnes réponses : +400.",
            "Avancer et Reculer : ta voiture roule jusqu'à la case Matière au choix suivante (ou précédente), et tu passes son test.",
            "+ Points : tu gagnes le nombre obtenu au dé pour arriver là, fois 20 points.",
            "− Points : tu perds le nombre obtenu au dé, fois 20 points.",
            "Partage : tu donnes le nombre obtenu au dé, fois 10 points, à chacun des autres joueurs.",
            "Rapide : un jeu rapide contre la montre (voir Jeux rapides).",
          ],
        },
      ],
    },
    {
      id: "quick",
      icon: "⚡",
      title: "Jeux rapides",
      shot: "quick",
      blocks: [
        "Chaque case Rapide a son propre jeu : Calcul rapide, Pays rapides ou Capitales rapides. Le jeu est écrit sur la case.",
        {
          steps: [
            "Appuie sur Prêt ?, puis sur Lancer le chrono.",
            "Réponds à 10 questions le plus vite possible. Elles deviennent plus difficiles au fur et à mesure.",
            "Une bonne réponse ajoute 5 secondes au chrono. Une mauvaise réponse enlève 5 secondes.",
            "Si le temps est écoulé, tu marques 0. Réponds aux 10 à temps pour gagner le plus de points.",
          ],
        },
      ],
    },
    {
      id: "deals",
      icon: "🤝",
      title: "Marchés",
      shot: "deal",
      blocks: [
        "Au début de ton tour, avant de lancer le dé, appuie sur 🤝 Faire d'abord un marché. Choisis un joueur, puis :",
        {
          list: [
            "Échanger des cases : clique sur tes cases à donner et sur les siennes à prendre. Le total des niveaux doit être le même des deux côtés.",
            "Acheter une case : clique sur une de ses cases. Le prix est de trois fois son coût maximal (300 points par niveau).",
          ],
        },
        "L'autre joueur dit oui ou non. Dans les deux cas, tu lances ensuite le dé.",
      ],
    },
    {
      id: "below-zero",
      icon: "💰",
      title: "Sous zéro, et la fin de la partie",
      shot: "sell",
      blocks: [
        "Si tes points passent sous zéro, tu dois vendre des cases aux autres joueurs, à un prix fixe de 150 points par niveau, jusqu'à revenir à zéro ou plus. L'acheteur doit être d'accord.",
        "Si personne n'achète assez, tu es éliminé de la partie, et tes cases redeviennent libres.",
        "La partie se termine quand il ne reste qu'un joueur, ou quand tout le monde a joué tous ses tours. Alors celui qui a le plus de points gagne. Les joueurs éliminés sont classés derniers, et le premier éliminé est le tout dernier.",
      ],
    },
    {
      id: "practice",
      icon: "🎯",
      title: "Entraînement",
      shot: "practice",
      blocks: [
        "L'entraînement sert à apprendre, sans points en jeu. Sur l'écran d'accueil, appuie sur Nouvel entraînement.",
        {
          steps: [
            "Écris ton pseudo et choisis l'année et la difficulté.",
            "Choisis le nombre de questions d'une manche : 10, 20, 50 ou un autre nombre.",
            "Choisis une matière, Toutes les matières, ou un jeu rapide.",
          ],
        },
        "La ligne du haut montre ton nom, le numéro de la question, le nombre de questions restantes et un chrono. Le chrono s'arrête pendant que la bonne réponse est affichée, pour que tu puisses la lire tranquillement.",
        "Une manche avec toutes les bonnes réponses entre au Panthéon de l'entraînement, si elle est assez rapide.",
        { tip: "Les questions déjà vues ne reviennent qu'après que tu as vu toutes les autres de cette matière." },
      ],
    },
    {
      id: "hall-of-fame",
      icon: "🏆",
      title: "Panthéon",
      shot: "hof",
      blocks: [
        "Le Panthéon garde les meilleurs résultats sur cet ordinateur.",
        {
          list: [
            "Parties : les gagnants, avec une liste pour chaque nombre de joueurs, nombre de tours et difficulté (et taille du plateau).",
            "Entraînement : les manches les plus rapides avec toutes les bonnes réponses, avec une liste pour chaque matière, année, difficulté et nombre de questions.",
          ],
        },
        "Chaque liste garde ses 10 meilleurs. Seuls les pseudos sont gardés.",
        "Appuie sur 📄 Télécharger en PDF pour enregistrer le Panthéon dans un fichier à garder ou à imprimer.",
      ],
    },
    {
      id: "saves",
      icon: "💾",
      title: "Parties enregistrées, options et langues",
      shot: "options",
      blocks: [
        "La partie est enregistrée après chaque étape, donc fermer la page ne fait rien perdre : l'accueil propose de la continuer.",
        "Au début d'un tour, tu peux aussi enregistrer la partie sous un nom (💾 Enregistrer la partie), la charger plus tard, ou la garder dans un fichier pour l'emporter sur un autre ordinateur.",
        "Options : choisis la langue (English, Español ou Français), active ou coupe le son et les images animées du plateau, et autorise ou cache les matières Éthique et Religions. Le bouton haut-parleur en haut active et coupe aussi le son.",
        { tip: "Une partie garde la langue de ses questions. Les années et les difficultés apparaissent dans une langue quand leurs questions sont traduites." },
      ],
    },
    {
      id: "phone",
      icon: "📱",
      title: "Sur un téléphone ou une tablette",
      blocks: [
        "Knowhold se joue aussi dans le navigateur d'un téléphone ou d'une tablette. Mets-le en largeur pour un plateau plus grand, et fais-le passer : tout le monde répond sur le même écran.",
        {
          list: [
            "Téléphone ou tablette Android, ou un Chromebook : ouvre le menu de Chrome (les trois points) et choisis « Installer l'application » ou « Ajouter à l'écran d'accueil ».",
            "iPhone ou iPad : dans Safari, touche le bouton Partager (un carré avec une flèche vers le haut), puis « Sur l'écran d'accueil ».",
            "Android a aussi une application Knowhold qui s'installe depuis un fichier (.apk), pour jouer sans rien télécharger d'autre.",
          ],
        },
        { tip: "Une fois installé, Knowhold s'ouvre depuis sa propre icône et se joue sans internet. Tout reste sur ce téléphone ou cette tablette : les parties enregistrées, le panthéon et les options." },
      ],
    },
    {
      id: "keys",
      icon: "⌨️",
      title: "Touches",
      blocks: [
        {
          list: [
            "Entrée : lancer le dé et continuer.",
            "A, B, C, D : répondre à une question.",
            "L : En savoir plus. Échap le ferme.",
            "P ou U : les points ou un niveau de plus sur ta propre case.",
            "1 à 9 et 0 : choisir une matière sur une case Matière au choix.",
          ],
        },
      ],
    },
    {
      id: "grown-ups",
      icon: "👪",
      title: "Pour les parents et les enseignants",
      blocks: [
        "Les questions suivent ce que l'on apprend à chaque année scolaire. Chaque question a un texte En savoir plus : le jeu enseigne pendant qu'il interroge.",
        "Les questions sont des brouillons écrits pour ce jeu. Elles n'ont pas encore toutes été vérifiées par une personne. Si tu trouves une erreur, dis-le-nous sur la page du projet (voir À propos).",
        "Knowhold garde tout dans le navigateur de cet ordinateur. Il n'y a pas de compte, et seuls les pseudos sont enregistrés.",
      ],
    },
  ],
};

const HELP: Record<Language, HelpText> = { en: EN, es: ES, fr: FR };

/** French puts a no-break space before ? ! : ; and inside « »; the texts above are written with normal spaces. */
function frenchSpaces(text: string): string {
  return text.replace(/ ([?!:;»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");
}

function withFrenchSpaces(help: HelpText): HelpText {
  const fix = frenchSpaces;
  const block = (b: HelpBlock): HelpBlock =>
    typeof b === "string"
      ? fix(b)
      : "list" in b
        ? { list: b.list.map(fix) }
        : "steps" in b
          ? { steps: b.steps.map(fix) }
          : "tip" in b
            ? { tip: fix(b.tip) }
            : b;
  return {
    ...help,
    intro: fix(help.intro),
    downloadHint: fix(help.downloadHint),
    sections: help.sections.map((s) => ({ ...s, title: fix(s.title), blocks: s.blocks.map(block) })),
  };
}

const FRENCH_HELP = withFrenchSpaces(FR);

export function helpText(lang: Language): HelpText {
  return lang === "fr" ? FRENCH_HELP : HELP[lang];
}

export const REPOSITORY_URL = "https://github.com/kehsiaocuba-ux/knowhold";

const ABOUT: Record<Language, AboutText> = {
  en: {
    title: "About Knowhold",
    lines: ["This is an open source game, MIT licensed, created by Alejandro Castaneda."],
    repository: "The game, its code and its questions:",
    dedication: "To my beautiful daughter, with all my love",
    license: "MIT License: anyone may use, copy, change and share this game, keeping the copyright notice.",
  },
  es: {
    title: "Acerca de Knowhold",
    lines: ["Este es un juego de código abierto, con licencia MIT, creado por Alejandro Castaneda."],
    repository: "El juego, su código y sus preguntas:",
    dedication: "A mi hermosa hija, con todo mi amor",
    license: "Licencia MIT: cualquiera puede usar, copiar, cambiar y compartir este juego, conservando el aviso de copyright.",
  },
  fr: {
    title: "À propos de Knowhold",
    lines: ["Ceci est un jeu libre (open source), sous licence MIT, créé par Alejandro Castaneda."],
    repository: "Le jeu, son code et ses questions :",
    dedication: "À ma merveilleuse fille, avec tout mon amour",
    license: "Licence MIT : chacun peut utiliser, copier, modifier et partager ce jeu, en gardant la mention du copyright.",
  },
};

export function aboutText(lang: Language): AboutText {
  const about = ABOUT[lang];
  return lang === "fr" ? { ...about, repository: frenchSpaces(about.repository), license: frenchSpaces(about.license) } : about;
}

/** The file name of the downloadable guide for a language (made by npm run guide, in public/guide/). */
export function guideFile(lang: Language): string {
  return `guide/knowhold-guide-${lang}.pdf`;
}
