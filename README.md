# অঙ্কপথ (Ankapath) · ExamMath

A free offline Android app for chapter-wise maths practice for West Bengal and all-India competitive exams. It works without an internet connection, runs in Bengali and English, and every question comes with a worked solution.

**Download:** [Releases](https://github.com/nobi-indrajit/exammath/releases). The latest APK is on that page and needs no account.

## What is in this build (5.1)

- 3,824 practice questions across 30 chapters
- Five levels in every chapter: Beginner, Easy, Medium, Hard, Expert
- Four options per question, one correct answer, and a worked solution in Bengali and English for all 3,824 questions
- Bengali and English side by side, switchable at any time
- Practice, timed tests, revision, score history and backup all work offline

## Exams it is built for

The chapters and the question style follow the maths sections of:

- WBPSC Clerkship (West Bengal Public Service Commission)
- RRB NTPC (Railway Recruitment Board)
- SSC and other all-India staff selection exams
- West Bengal Police Constable and similar state level papers

Two exam profiles select the chapters that paper actually weights: **WBPSC Clerkship Part I (2024)** and **RRB NTPC Graduate CBT 1 (05/2024)**. These are practice profiles that filter the question bank, not full papers.

## Chapters

Number system · LCM & HCF · Fractions & decimals · Simplification · Surds & Indices · Squares, Cubes & Roots · Percentage · Ratio & proportion · Average · Profit & loss · Discount · Simple & compound interest · Age · Partnership · Time & work · Pipe & Cistern · Speed, time & distance · Boat & Stream · Sequence & Series · Number Series · Algebra · Geometry · Co-ordinate Geometry · Mensuration · Trigonometry · Data interpretation · Statistics · Permutation & Combination · Probability · Clock, Calendar & Miscellaneous

Mixtures is listed in the chapter catalogue but has no questions in this build's bank yet.

## Practice

Pick a chapter and a level and the app gives you every question in that level, numbered 1, 2, 3 and so on, ordered from easiest to hardest by an estimate of the reasoning and arithmetic each one needs. There is no round size limit. The app remembers where you stopped on that device.

Each question shows the Bengali text and, with English turned on, the English text under it. After you answer you get the correct option, the worked solution, and the option reasons for the wrong choices. Question tools include a hint, a scratch pad, a notes box and a formula sheet.

Other practice modes: mixed random practice across chapters, adaptive practice that moves the difficulty after each group of three answers, a daily speed drill, a 30 second challenge, and a search over the whole bank.

## Timed tests and mock exam

A test can be built from one chapter, several chapters or the whole bank. You choose the number of questions (1 to 200), the time limit (automatic pace, or your own limit from 1 to 360 minutes), marks per question, and an optional negative mark per wrong answer.

There is also an exam simulation: 100 generated maths questions in 90 minutes, scored with the WBPSC Clerkship rule of +1 for a correct answer and −0.25 for a wrong one. It is a maths-only simulation, and the app says so on screen, not the full mixed-subject paper.

## Revision and study tracking

- Spaced revision: a question you get wrong comes back after 1, 3, 7 and 21 days if you keep answering it correctly
- Bookmarks, and a mistake notebook you can print or save as PDF
- Repeated wrong choices: the exact wrong option you pick twice or more for the same question
- Study dashboard with questions answered, accuracy, active study time and a streak calendar
- Weekly weakness report that names the chapter worth practising next
- Today's study plan, built from your recent answers

## Languages, appearance and the home screen

Bengali and English switch instantly, including the question text and the solutions. Light and dark themes, three question text sizes, and a Daily Math home screen widget that opens the day's question.

## Your data

Everything stays on the device. There is no account and the app does not send your answers anywhere. Settings include a per feature switch, so any of the study features can be turned off without deleting saved data.

Backup has two routes: export a backup file through Android's file picker (Drive appears there if your phone offers it), or generate a backup code you can paste on another device. Restoring a backup replaces the study data on that device rather than merging it, and the app asks before it does.

## Install

1. Open [Releases](https://github.com/nobi-indrajit/exammath/releases) and download the APK from the latest release.
2. Open the file on Android 7.0 or later and follow Android's install prompt. You may need to allow installs from your browser or file manager.
3. To update, install over the existing app. Do not uninstall first if you want to keep your local study data.

The package name is `com.indrajit.exammath`. The app is Java with a React and TypeScript interface inside a WebView, so the UI is web code and the Android layer handles storage, the widget, reminders and backup.

## Build from source

Requirements: Node.js 18 or later, JDK 17, and the Android SDK with platform 34 (Android Studio is the easy route).

Build the interface bundle:

```bash
cd build-support
npm ci
node build-local.mjs .. ../out
```

`build-local.mjs` bundles `web/src/main.tsx` with esbuild into `out/main.js` and `out/main.css`, copies the question bank to `out/practice.json`, and then refuses to finish unless the bank's SHA-256 matches the hash pinned in the script. It also fails if a user-visible string has no Bengali translation.

Copy the three outputs into the Android assets:

```bash
cp out/main.js out/main.css out/practice.json ../android/app/src/main/assets/app/
```

Then build the APK:

```bash
cd ../android
gradle assembleRelease
```

The Gradle build runs `assert-ankapath-bank.mjs` before packaging and refuses to bundle a bank that does not match `approvedBankSha` in `android/app/build.gradle.kts`, or a bank that differs between the source copy, the inlined copy in `main.js`, and the native asset.

No Gradle wrapper, signing key or build artefact is included in this repository. Open `android/` in Android Studio, or use a system Gradle 8.x, and sign with your own key. Release builds are unsigned unless you pass `-PsignRelease=true`, which is meant for local testing only.

## The question bank

The bank is one JSON array, `web/src/practice.json`. The same file is stored three times in the tree and the build asserts all three are identical:

- `web/src/practice.json` (source)
- `android/app/approved-practice.json` (the copy the Gradle assert reads)
- `android/app/src/main/assets/app/practice.json` (what ships)

Each row looks like this:

```json
{
  "id": "fresh-pct-b1-pct-of-quantity",
  "chapter": "Percentage",
  "level": "Beginner",
  "q": "240-এর 15% কত?",
  "options": ["24", "30", "16", "36"],
  "answer": 3,
  "solution": "240-এর 15% = (15/100) × 240 = 36।",
  "en": ["Find 15% of 240.", "15% of 240 = (15/100) × 240 = 36."],
  "enOptions": ["24", "30", "16", "36"],
  "bilingual": true,
  "pattern": "pct-of-quantity",
  "exact": [36, 1],
  "origin": "original-checked-practice"
}
```

`answer` is a zero based index into `options`, so in that row the correct option is the fourth one, 36. `en` holds the English question and then the English solution. `pattern` groups questions of the same shape, and `exact` holds the exact value and its denominator for questions where the answer is a fraction.

The bank for 5.1 has 3,824 rows and its SHA-256 is:

```
c6174f6b66dd9940071fe3375a5ad3218d5a4f3f829dfb3e1784058586fb6d77
```

The build refuses any bank with a different hash, which is deliberate: it stops a half edited or half merged bank from being shipped. If you want to change questions, change the bank and the `approvedBankSha` constant in `android/app/build.gradle.kts` and in `build-support/build-local.mjs` together.

## Where the questions come from

The questions were written for this app rather than copied from a paid test series or a coaching mock. Each answer was checked by recomputing it from the question's own numbers before it went into the bank, and the row's `origin` field records which pass added it. Practice questions are never presented as previous-year questions: the Previous year section only ever shows verified past papers, and it is empty in this build rather than filled with generated questions.

Bundled fonts are Noto Sans Bengali and Noto Serif Bengali. Their licence is in `android/app/src/main/assets/app/fonts/LICENSE`.

## Licence

MIT. See [LICENSE](LICENSE). The app and the question bank are free to use, change and share.
