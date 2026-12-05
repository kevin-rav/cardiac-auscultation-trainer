# Quiz & Quiz Builder Design

Covers the data-driven listening quiz (yes/no and multiple-choice questions played through the
cardiac audio engine), quiz validation, uploading and saving quizzes in the browser, quiz
history, and the Quiz Builder that instructors use to write quiz files. Describes `main` as of
`2ef504f`.

## 1. Goals

- Define every quiz as **data, not code**: a JSON file validated by a Zod schema, so instructors
  and the SME can add or change questions without touching components.
- Play each question's sound through the existing engine (`CardiacAudioPlayer`) by referring to a
  preset **sound set** by id, so quizzes reuse the same timing, filters and samples as the rest of
  the app and a fix to a sound set fixes every question that uses it.
- Support two question types: **yes/no** ("Is this an S3 gallop?") and **multiple choice** ("Which
  sound is this?", 2–6 choices).
- Apply **one set of validation rules** everywhere a quiz can come from: built-in data files,
  uploaded files and the Quiz Builder.
- Let instructors share quizzes **without a backend**: build → download a `.json` file → share
  it → upload on the Quiz page. Everything works on static GitHub Pages hosting.
- Give learners immediate correct/incorrect feedback with an explanation, and let them review past
  attempts.

Non-goals in the current implementation: accounts, server-side storage or sharing between
devices, timed quizzes, question shuffling, partial credit, more than one correct answer, and
rhythm or auscultation-location settings per question (a question plays a sound set at a BPM with
a regular rhythm and no site filtering).

## 2. Vocabulary

| Term              | Meaning                                                                                                                      |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **Quiz**          | A titled list of questions (`Quiz` in `src/engine/schema/quiz.ts`). Built-in quizzes live in `src/data/quizzes/*.json`.      |
| **Question**      | One prompt about one sound. Either `yes-no` or `multiple-choice` (`QuizQuestion`, a discriminated union on `type`).          |
| **Quiz sound**    | `{ soundSet, bpm }`: which preset sound set the engine plays for a question, and at what heart rate (default `72`).          |
| **Answer**        | `QuizAnswer = boolean \| string`: `true`/`false` for yes/no, a choice id for multiple choice.                                |
| **Built-in quiz** | A quiz bundled with the app from `src/data/quizzes/`. Its id is reserved; uploads and builder downloads may not reuse it.    |
| **Uploaded quiz** | A quiz file a user uploaded on the Quiz page, saved in that browser's `localStorage`.                                        |
| **Attempt**       | One finished run through a quiz, saved to quiz history with the learner's answers and a copy of each prompt and explanation. |
| **Draft**         | A quiz while it is being written in the Quiz Builder (`QuizDraft`). Mirrors the file format but has no ids.                  |
| **Issue**         | A validation problem `{ path, message }`, where `path` is a dot path such as `questions.2.sound.soundSet`.                   |
| **Warning**       | An issue that does not block a quiz, e.g. every yes/no answer being the same.                                                |

## 3. Module layout

```
src/
├── data/
│   ├── quizzes/*.json            Built-in quizzes (identify-heart-sounds, name-that-sound)
│   └── index.ts                  PRESET_QUIZZES, quizzesRecord, SOUND_SET_IDS (parsed at import)
├── engine/
│   ├── schema/quiz.ts            QuizSchema, question schemas, QuizAnswer
│   └── quizValidation.ts         validateQuiz(): schema + cross-reference checks + warnings
├── store/
│   ├── parseQuizFile.ts          Upload parsing: JSON errors, validateQuiz, built-in id rule, 1 MB limit
│   ├── quizStore.ts              Running a quiz: progress, answers, engine playback
│   ├── quizHistoryStore.ts       Finished attempts (localStorage, newest 20)
│   ├── uploadedQuizStore.ts      Uploaded quizzes (localStorage, re-validated on load)
│   ├── quizDraft.ts              Draft model, id generation, draft <-> quiz conversion, validateDraft
│   └── quizBuilderStore.ts       Builder edits and draft autosave (localStorage)
├── lib/
│   └── downloadFile.ts           downloadTextFile(): saves a quiz as a .json file
└── components/
    ├── quiz/                     Quiz page: picker, question, results, history, uploads
    └── quiz-builder/             Quiz Builder page: question and choice editors, issue wording
```

`src/engine/` stays pure: `validateQuiz` is given the set of known sound set ids instead of
importing `src/data/`. Components read and change quiz state only through `src/store/`, and never
import `src/audio/`.

## 4. Data model

Defined in `src/engine/schema/quiz.ts`:

```ts
const IdSchema = z.string().regex(/^[a-z0-9-]+$/);

/** What the engine plays for a question: a preset sound set at a heart rate. */
export const QuizSoundSchema = z.object({
  soundSet: IdSchema,
  bpm: z.number().min(30).max(220).default(72),
});

/** "Is this X?" asked about one sound. The learner answers yes or no. */
export const YesNoQuestionSchema = z.object({
  id: IdSchema,
  type: z.literal('yes-no'),
  prompt: z.string().min(1),
  sound: QuizSoundSchema,
  answer: z.boolean(),
  /** Shown after the learner answers, whether they were right or wrong. */
  explanation: z.string().min(1).optional(),
});

export const QuizChoiceSchema = z.object({
  id: IdSchema,
  label: z.string().min(1),
});

/** "Which sound is this?" The learner picks one of the choices. */
export const MultipleChoiceQuestionSchema = z.object({
  id: IdSchema,
  type: z.literal('multiple-choice'),
  prompt: z.string().min(1),
  sound: QuizSoundSchema,
  choices: z.array(QuizChoiceSchema).min(2).max(6),
  /** Id of the correct choice. */
  answer: IdSchema,
  explanation: z.string().min(1).optional(),
});

export const QuizQuestionSchema = z.discriminatedUnion('type', [
  YesNoQuestionSchema,
  MultipleChoiceQuestionSchema,
]);

export const QuizSchema = z.object({
  id: IdSchema,
  label: z.string().min(1),
  description: z.string().optional(),
  questions: z.array(QuizQuestionSchema).min(1),
});

/** A learner's answer: true or false for yes-no, or a choice id for multiple choice. */
export type QuizAnswer = boolean | string;
```

Design decisions:

- **Sounds are referenced, not embedded.** `sound.soundSet` is an id from `src/data/sound-sets/`.
  The schema only checks the id's format; `validateQuiz` checks that it exists.
- **One answer type for both question types.** Because `answer` is `boolean | string`, correctness
  is always `selected === question.answer`, and existing yes/no data stayed valid when multiple
  choice was added.
- **Ids are kebab-case** (`^[a-z0-9-]+$`) so they are safe in file names, URLs (`?edit=<id>`) and
  `localStorage`.

## 5. Validation

### 5.1 `validateQuiz(input, knownSoundSetIds)` (`src/engine/quizValidation.ts`)

The single rule set for every source. Steps, in order:

1. Parse with `QuizSchema`. On failure, every Zod issue becomes an error and validation stops.
2. Cross-reference checks, all reported together:
   - every `sound.soundSet` is in `knownSoundSetIds` → `Unknown sound set "<id>"`
   - question ids are unique in the quiz → `Duplicate question id "<id>"` at the second occurrence
   - multiple choice: choice ids unique in the question → `Duplicate choice id "<id>"`
   - multiple choice: `answer` is one of the choice ids → `Answer "<id>" is not one of the choices`
3. Warnings, only for a quiz that passed: if a quiz has two or more yes/no questions and they all
   share one answer → `Every answer is "yes", so the quiz can be passed without listening`.
   Multiple-choice answers do not count toward this warning.

Results:

```ts
type QuizValidationResult =
  { success: true; quiz: Quiz; warnings: QuizIssue[] } | { success: false; errors: QuizIssue[] };

interface QuizIssue {
  /** Dot path to the field, e.g. "questions.2.sound.soundSet". Empty for the whole quiz. */
  path: string;
  message: string;
}
```

A successful result's `quiz` has schema defaults applied (`bpm: 72` where it was left out).

### 5.2 Uploads: `parseQuizFile(text)` (`src/store/parseQuizFile.ts`)

Used by the Quiz page's upload, the builder's **Open quiz (.json)**, and to re-check uploaded
quizzes loaded from storage:

- Text that is not JSON → one error `{ path: "", message: "The file is not valid JSON" }`.
- Runs `validateQuiz(json, SOUND_SET_IDS)`.
- A valid quiz whose `id` matches a built-in quiz →
  `"<id>" is used by a built-in quiz. Change the id to upload it.` at path `id`, so uploads can
  never hide or replace official content.
- `MAX_QUIZ_FILE_BYTES` (1 MB) is exported here; callers check `file.size` before reading.

### 5.3 Built-in quizzes

`src/data/index.ts` parses each `src/data/quizzes/*.json` file with `QuizSchema` at import time.
`src/data/data.test.ts` then requires every built-in quiz to pass `validateQuiz` with **no errors
and no warnings**, so a built-in quiz must mix yes and no answers.

### 5.4 Builder-only checks (`src/components/quiz-builder/choiceIssues.ts`)

`findChoiceIssues(draft)` catches choice problems the file format cannot see, because the builder
generates unique choice ids on export:

- two choices whose labels match after trimming, collapsing spaces and ignoring case →
  path `questions.N.choices.M.duplicate`, `Same label as another choice`
- a choice label made only of spaces → path `questions.N.choices.M.label`, `Blank label`

`describeIssue(issue)` (`describeIssue.ts`) rewords issues for authors, e.g.
`questions.0.sound.soundSet` → `Question 1: choose a sound`. Paths it does not recognize fall back
to `Question N: <message>` or the raw message.

## 6. Running a quiz

### 6.1 `useQuizStore` (`src/store/quizStore.ts`)

State: `quiz`, `questionIndex`, `selectedAnswer` (`null` until answered), `isFinished`,
`isPlaying`, `audioError`.

| Action          | Behavior                                                                                                   |
| --------------- | ---------------------------------------------------------------------------------------------------------- |
| `startQuiz(id)` | Looks up built-in quizzes, then uploaded ones. Returns `false` for an unknown id. Stops any playing sound. |
| `answer(value)` | Records the first valid answer only. Ignored once answered, or if the answer is the wrong kind.            |
| `nextQuestion`  | Requires an answer. Stops the sound, then advances or sets `isFinished` after the last question.           |
| `restart`       | Stops the sound and returns to the first question of the same quiz.                                        |
| `exitQuiz`      | Stops the sound and unloads the quiz.                                                                      |
| `playSound`     | Loads the question's sound set into the player, sets its BPM, loops it, and plays.                         |
| `stopSound`     | Stops the player.                                                                                          |

Answer guard (`isValidAnswer`): a yes/no question accepts only `true`/`false`; a multiple-choice
question accepts only one of its own choice ids.

Pure helpers used by components:

- `getCurrentQuestion(state)`: the current question or `null`.
- `isAnswerCorrect(state)`: `null` until answered, then `selectedAnswer === question.answer`.
- `formatAnswer(value, choices?)`: `Yes`/`No`, or the matching choice label (falls back to the id).

### 6.2 Audio

The store owns its own lazily created `CardiacAudioPlayer`, separate from the Audio Tuner's and
the 3D torso's, preloaded with the sample `manifest`. `playSound` stops the previous sound before
starting, plays on a loop until stopped, and reports an unknown sound set or a failed `play()` in
`audioError` instead of failing silently. Leaving the Quiz page calls `exitQuiz`, so no heartbeat
keeps playing in the background. Tests inject a mock player with `setQuizPlayerInstance()`.

### 6.3 Scoring and attempts

The store does not keep a score. `QuizPage` remembers each answer by question id and, when the
learner finishes, saves an attempt to `useQuizHistoryStore` with the score, total and a copy of
each answered question (see 7.2). `QuizResults` shows the score and a per-question review.

## 7. Browser storage

All three stores use Zustand `persist` with `localStorage`, `version: 1`, and a `merge` function
that validates saved data before using it. Data is per browser and per device.

| Store                  | `localStorage` key                 | Holds                         | On load                                                     |
| ---------------------- | ---------------------------------- | ----------------------------- | ----------------------------------------------------------- |
| `useUploadedQuizStore` | `cardiac-trainer-uploaded-quizzes` | `{ quizzes: Quiz[] }`         | Each quiz re-checked with `parseQuizFile`; failures dropped |
| `useQuizHistoryStore`  | `cardiac-trainer-quiz-history`     | `{ attempts: QuizAttempt[] }` | Whole history must match `QuizAttemptSchema`, else empty    |
| `useQuizBuilderStore`  | `cardiac-trainer-quiz-draft`       | `{ draft: QuizDraft }`        | Draft must match `QuizDraftSchema`, else a blank draft      |

### 7.1 Uploaded quizzes

`addQuiz(quiz)` returns `'added'`, or `'replaced'` when an uploaded quiz with the same id exists
(it is replaced in place, so an author can fix a quiz and upload it again). `removeQuiz(id)`
deletes one. Re-validating on load means a quiz that pointed at a sound set later renamed in a new
deploy is dropped rather than failing when started.

### 7.2 Quiz history

`QuizAttemptSchema` stores `quizId`, `quizLabel`, `finishedAt` (epoch ms), `score`, `total`, and
one entry per answered question with `questionId`, `prompt`, `selected`, `correctAnswer`,
`explanation?` and, for multiple choice, a copy of `choices`. The copies keep old attempts
readable after the quiz changes or is removed. `addAttempt` keeps the newest
`MAX_SAVED_ATTEMPTS` (20); `clearHistory` empties it.

## 8. Quiz Builder

### 8.1 Draft model (`src/store/quizDraft.ts`)

A draft mirrors the file format without ids. `key` identifies a question or choice inside the
builder only:

```ts
// Each question: key, type, prompt, soundSet, bpm, explanation, plus
//   yes-no: answer: boolean
//   multiple-choice: choices: { key, label }[], answerKey: string
type QuizDraft = { label: string; description: string; questions: DraftQuestion[] };
```

New questions start with `soundSet: ''` so the author must choose a sound, and `bpm: 72`.

### 8.2 Export and id generation

`draftToQuiz(draft)` builds the file object; `draftToJson(draft)` pretty-prints it with a
trailing newline:

- quiz `id` = `slugify(label)`, or `untitled-quiz` when nothing usable is left
- question ids = `q1`, `q2`, … by position
- choice ids = `slugify(label)`; a blank or repeated slug falls back to `choice-N` by position;
  `answer` maps `answerKey` to the generated id
- blank `description` and `explanation` are left out

`validateDraft(draft)` runs `parseQuizFile(draftToJson(draft))`, so the builder applies exactly
the rules an upload of its file will face, including the built-in id rule. `QuizBuilderPage`
adds `findChoiceIssues`, lists the problems in plain language, shows warnings as notes, and
enables **Download** only when there are none.

### 8.3 Builder store (`src/store/quizBuilderStore.ts`)

`useQuizBuilderStore` holds the draft and every edit the form needs: `setLabel`,
`setDescription`, `addQuestion(type)`, `updateQuestion`, `setQuestionType` (keeps prompt, sound
and explanation), `setYesNoAnswer`, `moveQuestion(key, ±1)`, `removeQuestion`, `addChoice`,
`updateChoice`, `removeChoice` (moves the answer to the first remaining choice if the correct one
is removed), `setCorrectChoice`, `loadQuiz` and `reset`. Every change autosaves.

### 8.4 Opening and editing quizzes

- **Edit** on a quiz card (`QuizPage`): if the draft is empty, the quiz opens in the builder
  directly; otherwise the app navigates to `/builder?edit=<id>` and the builder asks before
  replacing the draft. The `edit` parameter is removed from the address afterwards.
- **Open quiz (.json)** in the builder reads a file through `parseQuizFile` with the same errors
  as upload, and also confirms before replacing a non-empty draft.
- `openInBuilder(quiz)` appends ` (copy)` to a **built-in** quiz's title, because the builder will
  not download a quiz that reuses a built-in id.

## 9. Routes and UI

| Route      | Component         | Contents                                                                                     |
| ---------- | ----------------- | -------------------------------------------------------------------------------------------- |
| `/quiz`    | `QuizPage`        | Built-in quiz cards (Start, Download, Edit), Uploaded quizzes, Previous attempts             |
| `/builder` | `QuizBuilderPage` | Title, description, question cards, choice editor, problems list, Open, Download, Start over |

`src/components/quiz/`: `QuizCard`, `QuizQuestion` (play/stop, answer buttons, feedback),
`QuizResults`, `AnswerReview` (shared by results and attempt review), `QuizHistory`,
`QuizAttemptReview`, `UploadedQuizzes`, `formatIssue`, `formatDate`.

`src/components/quiz-builder/`: `QuestionEditor`, `ChoiceEditor` (2–6 choices), `describeIssue`,
`choiceIssues`, `openInBuilder`, `fieldStyles`.

## 10. Testing

Test counts are `it`/`it.each` blocks as of `2ef504f`.

| File                                                   | Tests | Covers                                                                                    |
| ------------------------------------------------------ | ----- | ----------------------------------------------------------------------------------------- |
| `src/engine/schema/quiz.test.ts`                       | 15    | BPM default and range, id format, answer types, choice limits, mixed quizzes              |
| `src/engine/quizValidation.test.ts`                    | 12    | Error paths, unknown sound sets, duplicate ids, answer-in-choices, same-answer warning    |
| `src/data/data.test.ts`                                | 9     | Every data file; built-in quizzes pass `validateQuiz` with no errors or warnings          |
| `src/store/quizStore.test.ts`                          | 26    | Navigation, answer locking and kind guard, playback through a mock player, `formatAnswer` |
| `src/store/quizHistoryStore.test.ts`                   | 7     | Newest first, 20-attempt cap, persistence, invalid saved data                             |
| `src/store/uploadedQuizStore.test.ts`                  | 7     | Add, replace, remove, persistence, dropping saved quizzes that fail validation            |
| `src/store/parseQuizFile.test.ts`                      | 6     | Non-JSON, schema errors, unknown sound sets, built-in id rule, warnings                   |
| `src/store/quizDraft.test.ts`                          | 9     | Slugs, id generation, positional choice ids, `validateDraft`, round trips of built-ins    |
| `src/store/quizBuilderStore.test.ts`                   | 17    | Every edit action, type switching, removing the correct choice, autosave restore/discard  |
| `src/components/quiz/QuizPage.test.tsx`                | 29    | Taking quizzes of both types, results, history, uploads, download, edit                   |
| `src/components/quiz-builder/QuizBuilderPage.test.tsx` | 22    | Form editing, problems list, download, open, confirm-before-replace, start over           |
| `src/components/quiz-builder/choiceIssues.test.ts`     | 4     | Duplicate and blank choice labels                                                         |
| `src/components/quiz-builder/describeIssue.test.ts`    | 7     | Plain-language wording for each path                                                      |
| `src/components/quiz-builder/openInBuilder.test.ts`    | 5     | Empty-draft check, finding quizzes, the `(copy)` rule                                     |
| `src/lib/downloadFile.test.ts`                         | 1     | Saving text through a temporary link                                                      |

## 11. Implementation notes & open items

- **Preview and Try it now** in the builder are still open in #55 (#59 delivered Open and Edit).
  Try it now needs `quizStore` to start a `Quiz` object directly; today `startQuiz` only looks up
  built-in and uploaded quizzes by id.
- **Example content needs SME review.** Both built-in quizzes were written from the sound set
  descriptions as placeholders.
- **Scores are shown.** The original scope was correct/incorrect feedback only; quiz history
  (#45) added a saved and displayed score per attempt.
- **Storage is per browser.** Uploaded quizzes, history and drafts do not follow a user between
  devices; whether to add a backend is open question #11. Users should keep downloaded `.json`
  files as backups.
- **Downloading a built-in quiz** saves it with its built-in id, so that file is rejected by
  upload and by **Open quiz (.json)** until its `id` is changed. Editing a built-in quiz through
  **Edit** avoids this with the `(copy)` title.
- `QuizPage` imports helpers from `components/quiz-builder/openInBuilder.ts`, so the two feature
  folders depend on each other.
