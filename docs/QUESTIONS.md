# Question format

Questions are stored as JSON lists in `data/questions/<language>/`. The code that checks and loads them is in
[`src/engine/questions.ts`](../src/engine/questions.ts), and every file is checked by the tests.

## One question

```json
{
  "id": "en-g7-normal-biology-001",
  "subject": "biology",
  "grade": 7,
  "difficulty": "normal",
  "language": "en",
  "text": "Which part of a cell produces most of the cell's energy?",
  "choices": ["Nucleus", "Mitochondria", "Ribosome", "Cell wall"],
  "answer": 1,
  "source": "original",
  "reviewed": false,
  "learnMore": "Mitochondria are the \"powerhouses\" of the cell: they use oxygen to release energy from food..."
}
```

| Field | Meaning |
|---|---|
| `id` | Unique. Lowercase letters, digits and dashes. Suggested pattern: `language-grade-difficulty-subject-number`, for example `en-g7-normal-art-001`, or `en-g1-2-normal-ethics-001` for a range of grades. |
| `subject` | One of: art, history, sports, math, geography, biology, physics, chemistry, ethics, religions. |
| `grade` | 1 to 12, `"college"`, or the id of a grade added in `data/grades.json` (for example `"college-it-1"`). For a range of grades, the lowest grade. |
| `maxGrade` | Optional. For a question that suits several grades, the highest one: `"grade": 3, "maxGrade": 5` is used in 3rd, 4th and 5th grade. |
| `difficulty` | easy, normal, hard or genius. |
| `language` | Language code: `en`, `es` or `fr`. |
| `text` | The question. |
| `choices` | 3 to 5 different answers. |
| `answer` | Position of the correct choice in `choices`, counting from 0. |
| `source` | `"original"` if written for this project, otherwise where it comes from and its license. |
| `reviewed` | `true` only after a person has checked the facts and that the question suits children. |
| `learnMore` | The text of the "Learn more" window: a few sentences about the answer. Up to 900 characters; a blank line starts a new paragraph. Optional, but every question should have one (the checks warn when it is missing). |
| `translationOf` | Only in a translated question: the `id` of the English question it was translated from. |

The game shuffles the choices before showing them, so the position of the right answer in the file does not matter.

## Added grades

Besides the school grades (1st to 12th grade, and college), more grades can be added, for example
"College IT, 1st year". They are kept in `data/grades.json`:

```json
[
  {
    "id": "college-it-1",
    "order": 14,
    "names": { "en": "College IT, 1st year", "es": "Universidad, Informática, 1.er año", "fr": "Université, informatique, 1re année" },
    "subjects": ["math", "physics", "history", "geography"],
    "quickMath": 13
  }
]
```

| Field | Meaning |
|---|---|
| `id` | Lowercase letters, digits and dashes, starting with a letter. Questions use it as their `grade`. |
| `order` | Its place in the lists: 1 to 12 are the school grades and 13 is college, so 14 comes after college (13.5 would come between college and 14). |
| `names` | The name in each language. English is needed; another language without a name shows the English one. |
| `subjects` | The subjects its games use. |
| `quickMath` | Optional. The level of the Quick Math problems, 1 to 13 (13 is college). |

You add one by editing this file by hand. The game, the checks and the
tests read the file, so an added grade appears in the game (new game, practice, Hall of Fame) once it has enough
questions (see below), after the game is built again.

## How a test picks questions

For a subject square the game asks for 5 questions matching the subject, grade, difficulty and language.
It never repeats a question inside one test, and avoids questions already asked in the game until the pool runs out.
If a group has fewer than 5 questions, the game reports which group is missing.

## Rules for writing questions

- Write original questions, or use sources whose license allows it and record the source and license.
  Do not copy questions from commercial games, quiz sites or textbooks.
- One clearly correct answer. The wrong answers should be believable, not silly.
- Match the grade. The kind of knowledge should fit the age, not only the difficulty.
- Avoid facts that change (current office holders, records, prices), so answers do not go out of date.
- No trick questions, and nothing unsuitable for children.
- **Ethics:** everyday good behavior and fairness, in a kind tone: manners (please, thank you, you're welcome, sorry),
  helping older people, giving your seat to someone who needs it, honesty, sharing, online safety, and, for older
  grades, the Six Pillars of Character and the great ideas of ethics. The wrong answers can be clearly unkind.
- **Religions:** knowledge, not belief. Start with "In Christianity, ...", "In Islam, ...", "In Hinduism, ..." and so
  on, and say what the religion teaches or celebrates, not whether it is true. Be positive and respectful, cover many
  religions, and never make fun of a faith or compare religions as better or worse. Stories told by several
  religions are named that way ("In a story told in the Torah, the Bible and the Quran, ...").
- A person checks every question before it is marked `reviewed: true`.
  The game can be set to use only reviewed questions.

## Writing "Learn more"

After answering a question, right or wrong, the player can press **Learn more** to read about the answer. The aim is
to teach where things come from, not only the answer. A good text:

- explains the answer: who, what, when, where and why, with dates and places (for example, who Leonardo da Vinci was,
  when he painted the Mona Lisa, and where it hangs today);
- adds one useful or surprising fact that makes it stick;
- fits the grade: two or three short sentences for 1st and 2nd grade, a little more for older grades;
- is written for the right answer, and makes sense even if the player picked a wrong one;
- follows the same rules as the questions: facts that do not go out of date, and for Religions, "In Christianity...,"
  "Muslims believe...", never whether a belief is true.

## Translations

Spanish and French questions are in `data/questions/es/` and `data/questions/fr/`. Each file has the same name as the
English file it comes from, and each question is a translation of one English question:

- the id starts with the language instead of `en` (`es-g7-normal-art-001` is the translation of `en-g7-normal-art-001`),
  and `translationOf` gives the English id;
- `subject`, `grade`, `maxGrade`, `difficulty` and `answer` are the same as in English, and the choices are in the same
  order, so the right answer has the same position;
- `source` is `"translated from English (original)"` and `reviewed` is `false` until a person who speaks the language
  checks it.

A translation may be up to a fifth longer than the English limits. A test checks every translation against its English
question. Numbers are written the way each language writes them (3,5 in Spanish and French); in French a
no-break space goes before ? ! : ; and inside « ».

The game offers a grade and difficulty in a language only when that language has enough questions for it (4 subjects
with at least 5 questions). `npm run questions` prints how many questions each language has and which levels can be
played. Today Spanish and French have **8,300 questions each**, the same as English: every grade from 1st to 12th
at normal (3,100), hard (2,600) and genius (2,600). `python scripts/check_questions.py` shows the counts as a table
(language, grade, difficulty).

No two questions in one language may have the same text. Sometimes two English questions from different grades
become the same sentence once translated (for example "What is a 'stereotype'?" and "What is 'stereotyping'?"). Then
one of them is reworded a little: in Spanish it starts with "¿Sabes…?", in French with "À ton avis, …".
`npm run questions` shows any that are left as warnings, and a test fails on them.

## Checking and reviewing

`npm run questions` checks every file under `data/questions/`, shows how many questions each grade and difficulty has
for each subject, and lists warnings: choices such as "All of the above" (they stop making sense because the game
shuffles the choices), a right answer that is given away in the question, the same question written twice, very long
text, ids that do not follow the pattern, and questions with no Learn more text. The tests run the same checks, so a broken file fails the tests.

To review questions:

1. Run `npm run questions -- --review review.md`. It writes a sheet with every question that is not reviewed yet,
   with the right answer in bold.
2. Read each question against the rules above.
3. Set `"reviewed": true` for the good ones, and fix or remove the others.

In the game, the setting "Only questions checked by a person" then plays with reviewed questions only (a game needs 5 per subject).

## Files

- `data/questions/en/grades1-2.json`: 1st and 2nd grade, normal, 50 questions for each of their 7 subjects (Art, Sports,
  Math, Geography, Biology, Ethics, Religions): 350.
- `data/questions/en/grades3-5.json`: 3rd to 5th grade, normal, 50 for each of their 9 subjects (adding History and Physics): 450.
- `data/questions/en/grade6.json`: 6th grade, normal, 50 for each of the 8 school subjects (400).
- `data/questions/en/grades9-12.json`: 9th to 12th grade, normal, 100 for each of the 10 subjects (1,000).
- `data/questions/en/grade7.json`, `grade7-hard.json`, `grade7-genius.json`: 7th grade, 50 questions for each of the
  8 school subjects at normal, hard and genius (1,200).
- `data/questions/en/grade8.json`, `grade8-hard.json`, `grade8-genius.json`: 8th grade, the same (1,200).
- `data/questions/en/ethics-religions-grades6-8.json`: Ethics and Religions for 6th to 8th grade: 50 normal, 50 hard
  and 50 genius for each (300).
- Hard and genius for the other groups of grades are in their own files, next to the normal ones:
  `grades1-2*.json` (7 subjects, 350 per file), `grades3-5*.json` (9 subjects, 450 per file), `grade6*.json`
  (8 school subjects, 400 per file) and `grades9-12*.json` (10 subjects, 500 per file).

There are **8,300 English questions** in all, each with a Learn more text, and **every grade from 1st to 12th has at
least 50 questions for every subject at normal, hard and genius** (9th to 12th grade have 100 at normal) (a question written for a group of grades, like 3rd to 5th, counts for
each of them). A unit test checks this. All are drafts and are not marked as reviewed yet. Which subjects each grade
uses is in [RULES.md](../RULES.md), section 3. Not yet covered: the easy difficulty (no questions yet) and college.

Every question file is checked with the same rules by `npm run questions`.

50 per subject, grade and difficulty means questions rarely repeat in a game
(with 50, one subject can be tested 10 times before any question comes back). Any new file in `data/questions/` is picked up by the game,
  the web page and the checks without changing any code.
- `data/quick/countries.en.json`: the countries used by Quick Countries and Quick Capitals. Each country has a capital,
  a continent and a tier (1 well known, 2 less known, 3 hardest); `"the": true` means the name reads with "the"
  ("the Netherlands"). Countries whose continent is unclear have `"continent": null` and are only used for capitals;
  countries whose capital is unclear or changing are left out. Not yet reviewed by a person.

Quick Math needs no file: its questions are made by code for each grade (`src/engine/quickMath.ts`).
