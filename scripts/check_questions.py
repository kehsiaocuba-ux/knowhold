#!/usr/bin/env python3
"""
Count the questions of Knowhold: how many each language has for each grade and difficulty.

Run it from the project folder (Python 3.8 or newer, nothing to install):

    python scripts/check_questions.py              the table for every language
    python scripts/check_questions.py --lang fr    only French
    python scripts/check_questions.py --subjects   also the count for each subject
    python scripts/check_questions.py --missing    what is not translated yet, compared with English

A number is the questions a game of that grade can use. A question written for a range of grades (for example
grades 1 and 2) counts in each grade of its range, so the rows add up to more than the questions in the files.
The line "All" under each language counts every question once.

A level can be played when at least 4 subjects have 5 questions or more. A number marked with "!" cannot be played
yet; "-" means no questions at all.
"""

import argparse
import json
import sys
from collections import defaultdict
from pathlib import Path

QUESTIONS_DIR = Path(__file__).resolve().parent.parent / "data" / "questions"
GRADES_FILE = Path(__file__).resolve().parent.parent / "data" / "grades.json"

LANGUAGES = {"en": "English", "es": "Spanish", "fr": "French"}
DIFFICULTIES = ["easy", "normal", "hard", "genius"]
SUBJECTS = ["art", "history", "sports", "math", "geography", "biology", "physics", "chemistry", "ethics", "religions"]
GRADES = list(range(1, 13)) + ["college"]

# Grades added with the Knowhold Database Administrator (data/grades.json), like "College IT, 1st year".
ADDED = {}
if GRADES_FILE.exists():
    with open(GRADES_FILE, encoding="utf-8") as f:
        ADDED = {g["id"]: g for g in json.load(f)}
    GRADES = sorted(GRADES + list(ADDED), key=lambda g: ADDED[g]["order"] if g in ADDED else (13 if g == "college" else g))

# The game needs this many subjects with this many questions to offer a grade and difficulty.
MIN_SUBJECTS = 4
MIN_PER_SUBJECT = 5


def grade_number(grade):
    if grade in ADDED:
        return ADDED[grade]["order"]
    return 13 if grade == "college" else int(grade)


def grade_name(grade):
    if grade in ADDED:
        return ADDED[grade]["names"]["en"]
    if grade == "college":
        return "College"
    n = int(grade)
    suffix = "th" if 10 <= n % 100 <= 20 else {1: "st", 2: "nd", 3: "rd"}.get(n % 10, "th")
    return f"{n}{suffix}"


def load_questions(folder):
    questions = []
    for path in sorted(folder.glob("*/*.json")):
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
        items = data.get("questions", []) if isinstance(data, dict) else data
        for q in items:
            q["_file"] = f"{path.parent.name}/{path.name}"
            questions.append(q)
    return questions


def suits(question, grade):
    low = grade_number(question["grade"])
    high = grade_number(question.get("maxGrade", question["grade"]))
    return low <= grade_number(grade) <= high


def count(questions):
    """counts[language][grade][difficulty][subject] = questions a game at that grade can use."""
    counts = defaultdict(lambda: defaultdict(lambda: defaultdict(lambda: defaultdict(int))))
    for q in questions:
        for grade in GRADES:
            if suits(q, grade):
                counts[q["language"]][grade][q["difficulty"]][q["subject"]] += 1
    return counts


def playable(by_subject):
    return sum(1 for n in by_subject.values() if n >= MIN_PER_SUBJECT) >= MIN_SUBJECTS


def cell(by_subject):
    total = sum(by_subject.values())
    if total == 0:
        return "-"
    return f"{total}" if playable(by_subject) else f"{total}!"


def print_table(header, rows, right_from=2):
    widths = [max(len(str(row[i])) for row in [header] + [r for r in rows if r]) for i in range(len(header))]
    line = "+" + "+".join("-" * (w + 2) for w in widths) + "+"

    def fmt(row):
        cells = []
        for i, value in enumerate(row):
            text = str(value)
            cells.append(" " + (text.rjust(widths[i]) if i >= right_from else text.ljust(widths[i])) + " ")
        return "|" + "|".join(cells) + "|"

    print(line)
    print(fmt(header))
    print(line)
    for row in rows:
        if row is None:
            print(line)
        else:
            print(fmt(row))
    print(line)


def main():
    parser = argparse.ArgumentParser(description="Count the Knowhold questions by language, grade and difficulty.")
    parser.add_argument("--lang", help="only this language, for example en, es or fr")
    parser.add_argument("--subjects", action="store_true", help="also show the count for each subject")
    parser.add_argument("--missing", action="store_true", help="show what is not translated yet, compared with English")
    args = parser.parse_args()

    if not QUESTIONS_DIR.is_dir():
        sys.exit(f"Cannot find the questions folder: {QUESTIONS_DIR}")
    questions = load_questions(QUESTIONS_DIR)
    counts = count(questions)
    languages = [lang for lang in LANGUAGES if lang in counts] + sorted(lang for lang in counts if lang not in LANGUAGES)
    if args.lang:
        if args.lang not in counts:
            sys.exit(f"No questions in language {args.lang!r}. Languages: {', '.join(languages)}")
        languages = [args.lang]
    # Show easy (or college) only when some questions use it.
    difficulties = [d for d in DIFFICULTIES if d != "easy" or any(q["difficulty"] == "easy" for q in questions)]
    grades = [g for g in GRADES if isinstance(g, int) or any(q["grade"] == g for q in questions)]

    header = ["Language", "Grade"] + [d.capitalize() for d in difficulties] + ["Total"]
    rows = []
    for lang in languages:
        if rows:
            rows.append(None)
        for i, grade in enumerate(grades):
            by_diff = counts[lang][grade]
            total = sum(sum(by_diff[d].values()) for d in difficulties)
            rows.append([LANGUAGES.get(lang, lang) if i == 0 else "", grade_name(grade)]
                        + [cell(by_diff[d]) for d in difficulties] + [total])
        unique = [q for q in questions if q["language"] == lang]
        rows.append(["", "All"] + [sum(1 for q in unique if q["difficulty"] == d) for d in difficulties] + [len(unique)])
    print("Knowhold questions: how many a game of each grade can use")
    print_table(header, rows)
    print('"!" = fewer than 4 subjects with 5 questions, so the game does not offer it yet.  "-" = no questions.')

    if args.subjects:
        header = ["Language", "Grade", "Difficulty"] + [s.capitalize()[:9] for s in SUBJECTS]
        rows = []
        for lang in languages:
            if rows:
                rows.append(None)
            first = True
            for grade in grades:
                for d in difficulties:
                    by_subject = counts[lang][grade][d]
                    if not sum(by_subject.values()):
                        continue
                    rows.append([LANGUAGES.get(lang, lang) if first else "", grade_name(grade), d]
                                + [by_subject.get(s, 0) or "-" for s in SUBJECTS])
                    first = False
        print()
        print("For each subject")
        print_table(header, rows, right_from=3)

    if args.missing:
        english = {q["id"] for q in questions if q["language"] == "en"}
        print()
        print("Not translated yet (English questions with no translation)")
        header = ["Language", "File", "Missing", "Of"]
        rows = []
        for lang in languages:
            if lang == "en":
                continue
            done = {q.get("translationOf") for q in questions if q["language"] == lang}
            by_file = defaultdict(lambda: [0, 0])
            for q in questions:
                if q["language"] == "en":
                    by_file[q["_file"].split("/", 1)[1]][1] += 1
                    if q["id"] not in done:
                        by_file[q["_file"].split("/", 1)[1]][0] += 1
            first = True
            for name, (missing, of) in sorted(by_file.items()):
                if missing:
                    rows.append([LANGUAGES.get(lang, lang) if first else "", name, missing, of])
                    first = False
            if first:
                rows.append([LANGUAGES.get(lang, lang), "(everything is translated)", 0, len(english)])
        if rows:
            print_table(header, rows)


if __name__ == "__main__":
    main()
