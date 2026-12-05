# Quiz & Quiz Builder Developer Guide

## Architecture & Folder Boundaries

Quizzes follow the same one-way layering as the rest of the app (`data → engine → audio → store →
components`). Quiz files are data, validation is pure engine code, and every page goes through
`src/store/`:

```mermaid
flowchart LR
  Data["src/data/quizzes/*.json + sound-sets/*.json"] --> Engine["src/engine/schema/quiz.ts + quizValidation.ts - Schema & rules"]
  Engine --> Stores["src/store/ - quizStore, history, uploads, builder"]
  Stores -->|"setSoundSet + setBpm + play"| Audio["src/audio/player.ts - CardiacAudioPlayer"]
  Stores --> Storage["localStorage - uploads, history, draft"]
  Stores --> Quiz["src/components/quiz/ - Quiz page"]
  Stores --> Builder["src/components/quiz-builder/ - Quiz Builder"]
```

- **`src/data/quizzes/`**: Built-in quiz files, parsed with `QuizSchema` at import time into
  `PRESET_QUIZZES` and `quizzesRecord` (`src/data/index.ts`). `SOUND_SET_IDS` lists the sound set
  ids a question may reference.
- **`src/engine/`**: `schema/quiz.ts` (Zod schemas, `QuizAnswer`) and `quizValidation.ts`
  (`validateQuiz`). Pure TypeScript: the known sound set ids are passed in, not imported.
- **`src/store/`**: `quizStore.ts` runs a quiz and owns its own `CardiacAudioPlayer`;
  `parseQuizFile.ts` applies the upload rules; `quizHistoryStore.ts`, `uploadedQuizStore.ts` and
  `quizBuilderStore.ts` persist to `localStorage`; `quizDraft.ts` converts builder drafts to quiz
  files.
- **`src/components/quiz/`** and **`src/components/quiz-builder/`**: React pages that read state
  and call actions from `src/store/` only, never `src/engine/` or `src/audio/`.

## Quiz Flow

A quiz can come from three places, and all three pass through the same validator before a learner
can take it:

```mermaid
flowchart LR
  Build["Quiz Builder /builder - draft autosaves"] -->|"Download (validateDraft passes)"| File[".json quiz file"]
  File -->|"email, LMS, drive"| Upload["Quiz page /quiz - Upload quiz (.json)"]
  Upload -->|"parseQuizFile -> validateQuiz"| Uploaded["useUploadedQuizStore (localStorage)"]
  BuiltIn["src/data/quizzes/*.json (built-in)"] --> Picker["Quiz picker"]
  Uploaded --> Picker
  Picker -->|"startQuiz(id)"| Take["QuizQuestion - playSound, answer, nextQuestion"]
  Take -->|"finish"| History["useQuizHistoryStore (newest 20)"]
  History --> Review["QuizAttemptReview"]
  Picker -->|"Edit"| Build
```

- **One rule set.** `validateQuiz` checks built-in files in tests, uploads on the Quiz page, files
  opened in the builder, and the builder's own draft (`validateDraft` runs the draft's exported
  JSON through `parseQuizFile`). A quiz the builder lets you download will always upload.
- **Built-in ids are reserved.** Uploads and builder downloads may not reuse them, so shared files
  can never replace official content.
- **Answers lock.** `quizStore.answer()` keeps the first valid answer and ignores answers of the
  wrong kind (a choice id for a yes/no question, or a choice that does not exist).

## Key Files

| Area               | File                                                                                                                                       | Role                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| **Schemas**        | [`src/engine/schema/quiz.ts`](../src/engine/schema/quiz.ts)                                                                                | `QuizSchema`, `YesNoQuestionSchema`, `MultipleChoiceQuestionSchema`, `QuizAnswer`.           |
| **Validator**      | [`src/engine/quizValidation.ts`](../src/engine/quizValidation.ts)                                                                          | `validateQuiz()`: schema, unknown sound sets, duplicate ids, answer-in-choices, warnings.    |
| **Built-in data**  | [`src/data/quizzes/`](../src/data/quizzes/), [`src/data/index.ts`](../src/data/index.ts)                                                   | Built-in quiz files, `PRESET_QUIZZES`, `quizzesRecord`, `SOUND_SET_IDS`.                     |
| **Upload rules**   | [`src/store/parseQuizFile.ts`](../src/store/parseQuizFile.ts)                                                                              | `parseQuizFile()`: JSON errors, `validateQuiz`, built-in id rule, `MAX_QUIZ_FILE_BYTES`.     |
| **Quiz runtime**   | [`src/store/quizStore.ts`](../src/store/quizStore.ts)                                                                                      | `useQuizStore`, `isAnswerCorrect`, `formatAnswer`, engine playback, `setQuizPlayerInstance`. |
| **History**        | [`src/store/quizHistoryStore.ts`](../src/store/quizHistoryStore.ts)                                                                        | `QuizAttemptSchema`, `useQuizHistoryStore` (newest 20 attempts).                             |
| **Uploads**        | [`src/store/uploadedQuizStore.ts`](../src/store/uploadedQuizStore.ts)                                                                      | `useUploadedQuizStore`: add/replace, remove, re-validate on load.                            |
| **Draft model**    | [`src/store/quizDraft.ts`](../src/store/quizDraft.ts)                                                                                      | `QuizDraftSchema`, `draftToQuiz`, `draftToJson`, `quizToDraft`, `validateDraft`, `slugify`.  |
| **Builder store**  | [`src/store/quizBuilderStore.ts`](../src/store/quizBuilderStore.ts)                                                                        | `useQuizBuilderStore`: every form edit, `loadQuiz`, `reset`, autosave.                       |
| **Quiz UI**        | [`src/components/quiz/QuizPage.tsx`](../src/components/quiz/QuizPage.tsx)                                                                  | Picker, question, results, attempt saving, history, uploads, Edit hand-off.                  |
| **Question UI**    | [`src/components/quiz/QuizQuestion.tsx`](../src/components/quiz/QuizQuestion.tsx)                                                          | Play/stop, Yes/No or choice buttons, feedback and explanation.                               |
| **Builder UI**     | [`src/components/quiz-builder/QuizBuilderPage.tsx`](../src/components/quiz-builder/QuizBuilderPage.tsx)                                    | Form, problems list, Open, Download, Start over, `?edit=` handling.                          |
| **Builder checks** | [`choiceIssues.ts`](../src/components/quiz-builder/choiceIssues.ts), [`describeIssue.ts`](../src/components/quiz-builder/describeIssue.ts) | Duplicate/blank choice labels; plain-language wording for issue paths.                       |
| **Edit hand-off**  | [`src/components/quiz-builder/openInBuilder.ts`](../src/components/quiz-builder/openInBuilder.ts)                                          | `isDraftEmpty`, `findQuiz`, `openInBuilder` (adds `(copy)` to built-in titles).              |
| **Download**       | [`src/lib/downloadFile.ts`](../src/lib/downloadFile.ts)                                                                                    | `downloadTextFile()` used by quiz cards and the builder.                                     |

## How It Connects to the UI

- **Quiz page (`/quiz`)**: [`QuizPage.tsx`](../src/components/quiz/QuizPage.tsx) lists built-in
  quizzes (`QuizCard` with Start, Download and Edit), uploaded quizzes
  ([`UploadedQuizzes.tsx`](../src/components/quiz/UploadedQuizzes.tsx)) and previous attempts
  ([`QuizHistory.tsx`](../src/components/quiz/QuizHistory.tsx)). Starting a quiz renders
  [`QuizQuestion.tsx`](../src/components/quiz/QuizQuestion.tsx), which calls `playSound`, `answer`
  and `nextQuestion`. The page keeps the learner's answers and saves the attempt when the last
  question is finished. Leaving the page calls `exitQuiz`, which stops the sound.
- **Quiz Builder (`/builder`)**: [`QuizBuilderPage.tsx`](../src/components/quiz-builder/QuizBuilderPage.tsx)
  edits `useQuizBuilderStore`, shows `validateDraft` + `findChoiceIssues` problems through
  `describeIssue`, and downloads `draftToJson(draft)` as `<quiz-id>.json`.
- **Edit hand-off**: **Edit** on a quiz card opens the quiz in the builder directly when the draft
  is empty; otherwise it navigates to `/builder?edit=<id>` and the builder asks before replacing
  the draft.

## Adding an Official Quiz

Built-in quizzes ship with the app for every student:

1. Write the quiz in the Quiz Builder and download it, or copy
   [`docs/quiz-schema-example.md`](quiz-schema-example.md) §3. Give it a **new** id
   (lowercase kebab-case) that no other built-in quiz uses.
2. Save it as `src/data/quizzes/<id>.json`. The file is picked up automatically by
   `import.meta.glob`; no code change is needed.
3. Make sure every `sound.soundSet` exists in `src/data/sound-sets/`, and that the quiz mixes yes
   and no answers if it has yes/no questions (built-in quizzes may not have warnings).
4. Run `npm test`. [`src/data/data.test.ts`](../src/data/data.test.ts) runs `validateQuiz` on every
   built-in quiz and fails with the exact path and message of any problem.
5. Open a pull request (the GitHub web **Add file** button works without a terminal). After it
   merges, CI deploys it to GitHub Pages.
6. Have the SME review the prompts, answers and explanations: quiz content is clinical teaching
   material.

## Adding a New Question Type

Multiple choice was added this way (#50); follow the same checklist for a new type:

1. **Schema**: add a `<Type>QuestionSchema` with `type: z.literal('<type>')` to
   `QuizQuestionSchema` in `src/engine/schema/quiz.ts`. Widen `QuizAnswer` if the answer is not a
   boolean or a string.
2. **Validator**: add the type's cross-reference rules to `validateQuiz`, with dot paths, and
   decide whether it counts toward the same-answer warning.
3. **Store**: accept the new answer kind in `isValidAnswer` and display it in `formatAnswer`
   (`src/store/quizStore.ts`).
4. **Question UI**: render the answer controls in `QuizQuestion.tsx`.
5. **Results and review**: make sure `QuizResults`, `AnswerReview` and `QuizAttemptReview` show
   the answer as text.
6. **History**: widen `QuizAttemptSchema` in `quizHistoryStore.ts` so attempts already saved still
   load, and copy anything the review needs (as `choices` is copied for multiple choice).
7. **Builder**: add the draft variant to `DraftQuestionSchema`, map it in `draftToQuiz` and
   `quizToDraft`, add actions to `quizBuilderStore.ts`, an editor in
   `src/components/quiz-builder/`, and wording for its paths in `describeIssue.ts`.
8. **Tests**: schema, validator, store, history restore, quiz page and builder tests for the new
   type, plus at least one question in a built-in quiz so `data.test.ts` covers it.

## Verification

```sh
npm run typecheck && npm run lint && npm run format:check && npm test && npm run build
```
