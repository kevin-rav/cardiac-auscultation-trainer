# Quiz Schema Examples

Examples of quiz files validated by `QuizSchema` (`src/engine/schema/quiz.ts`) and
`validateQuiz()` (`src/engine/quizValidation.ts`), the data the quiz stores save in
`localStorage`, and how a Quiz Builder draft becomes a quiz file.

Notes:

- Every example and message below was produced by running the validator and stores on `main`
  (`2ef504f`), not written by hand.
- `sound.soundSet` must be the id of a sound set in `src/data/sound-sets/` (`normal-s1-s2`,
  `s3-gallop`, `s4-gallop`, `mid-systolic-click`, `mvp-late-systolic-murmur`, `aortic-stenosis`,
  `mitral-regurgitation`). `sound.bpm` is optional and defaults to `72` (range `30–220`).
- Ids (quiz, question and choice) are lowercase kebab-case: `^[a-z0-9-]+$`.
- Uploaded quizzes may not reuse a built-in quiz id (`identify-heart-sounds`, `name-that-sound`).

## 1. Minimal Yes/No Quiz

Two questions with different answers. `bpm` is left out and becomes `72`; `explanation` is
optional.

```json
{
  "id": "gallop-basics",
  "label": "Gallop Basics",
  "questions": [
    {
      "id": "q1",
      "type": "yes-no",
      "prompt": "Is this an S3 gallop?",
      "sound": { "soundSet": "s3-gallop" },
      "answer": true
    },
    {
      "id": "q2",
      "type": "yes-no",
      "prompt": "Is this an S3 gallop?",
      "sound": { "soundSet": "s4-gallop" },
      "answer": false,
      "explanation": "The extra sound comes just before S1. This is an S4 gallop."
    }
  ]
}
```

Result: valid, no warnings.

## 2. Multiple-Choice Question

2–6 `choices`, each with an `id` and a `label`. `answer` is the **id** of the correct choice.

```json
{
  "id": "name-the-gallop",
  "type": "multiple-choice",
  "prompt": "Which sound is this?",
  "sound": { "soundSet": "s4-gallop", "bpm": 60 },
  "choices": [
    { "id": "s3-gallop", "label": "S3 gallop" },
    { "id": "s4-gallop", "label": "S4 gallop" },
    { "id": "normal", "label": "Normal S1–S2" }
  ],
  "answer": "s4-gallop",
  "explanation": "The extra sound comes in late diastole, just before S1 ('Ten-nes-see')."
}
```

## 3. Full Mixed Quiz File

Yes/no and multiple-choice questions in one quiz, with a description and per-question heart
rates. This file uploads as-is, and can be copied into `src/data/quizzes/` as a built-in quiz.

```json
{
  "id": "extra-sounds-review",
  "label": "Extra Sounds Review",
  "description": "Gallops and clicks at resting and fast heart rates.",
  "questions": [
    {
      "id": "normal-or-not",
      "type": "yes-no",
      "prompt": "Is this a normal heart sound?",
      "sound": { "soundSet": "normal-s1-s2", "bpm": 72 },
      "answer": true,
      "explanation": "Only S1 and S2 are present."
    },
    {
      "id": "click-or-not",
      "type": "yes-no",
      "prompt": "Is this a normal heart sound?",
      "sound": { "soundSet": "mid-systolic-click", "bpm": 90 },
      "answer": false,
      "explanation": "A sharp click falls between S1 and S2."
    },
    {
      "id": "name-the-gallop",
      "type": "multiple-choice",
      "prompt": "Which sound is this?",
      "sound": { "soundSet": "s4-gallop", "bpm": 60 },
      "choices": [
        { "id": "s3-gallop", "label": "S3 gallop" },
        { "id": "s4-gallop", "label": "S4 gallop" },
        { "id": "normal", "label": "Normal S1–S2" }
      ],
      "answer": "s4-gallop",
      "explanation": "The extra sound comes in late diastole, just before S1 ('Ten-nes-see')."
    },
    {
      "id": "name-the-murmur",
      "type": "multiple-choice",
      "prompt": "Which murmur is this?",
      "sound": { "soundSet": "mitral-regurgitation" },
      "choices": [
        { "id": "aortic-stenosis", "label": "Aortic stenosis" },
        { "id": "mitral-regurgitation", "label": "Mitral regurgitation" }
      ],
      "answer": "mitral-regurgitation"
    }
  ]
}
```

Result: valid, no warnings. After parsing, the last question's `sound` is
`{ "soundSet": "mitral-regurgitation", "bpm": 72 }`.

## 4. Common Validation Errors

Each row changes one thing in the §3 file. **Error** is the `path: message` that `validateQuiz`
(and so upload) reports; **Builder shows** is the wording `describeIssue` gives authors in the
Quiz Builder.

| Change to §3                                         | Error                                                                                   | Builder shows                                                                   |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Question 1 `prompt` set to `""`                      | `questions.0.prompt: Too small: expected string to have >=1 characters`                 | Question 1: write the question                                                  |
| Question 1 `soundSet` set to `"s5-gallop"`           | `questions.0.sound.soundSet: Unknown sound set "s5-gallop"`                             | Question 1: choose a sound                                                      |
| Question 1 `bpm` set to `250`                        | `questions.0.sound.bpm: Too big: expected number to be <=220`                           | Question 1: heart rate must be between 30 and 220 BPM                           |
| Question 2 `id` set to `"normal-or-not"`             | `questions.1.id: Duplicate question id "normal-or-not"`                                 | Question 2: Duplicate question id "normal-or-not"                               |
| Question 3 `answer` set to `"summation-gallop"`      | `questions.2.answer: Answer "summation-gallop" is not one of the choices`               | Question 3: Answer "summation-gallop" is not one of the choices                 |
| Question 4 both choices given id `"aortic-stenosis"` | `questions.3.choices.1.id: Duplicate choice id "aortic-stenosis"`                       | Question 4: Duplicate choice id "aortic-stenosis"                               |
| Question 4 given only one choice                     | `questions.3.choices: Too small: expected array to have >=2 items`                      | Question 4: give it between 2 and 6 choices                                     |
| Question 1 `type` set to `"true-false"`              | `questions.0.type: Invalid discriminator value. Expected 'yes-no' \| 'multiple-choice'` | Question 1: Invalid discriminator value. Expected 'yes-no' \| 'multiple-choice' |
| Quiz `id` set to `"Extra Sounds"`                    | `id: Invalid string: must match pattern /^[a-z0-9-]+$/`                                 | (not reachable: the builder generates the id)                                   |
| `questions` set to `[]`                              | `questions: Too small: expected array to have >=1 items`                                | Add at least one question                                                       |

Schema errors stop validation, so cross-reference errors (unknown sound set, duplicate ids, answer
not a choice) only appear once the file matches the schema. All cross-reference errors are then
reported together.

Upload-only errors from `parseQuizFile`:

| Input                                             | Error                                                                                 |
| ------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Text that is not JSON, e.g. `{ "id": "oops", `    | `The file is not valid JSON` (path `""`)                                              |
| A valid quiz with `"id": "identify-heart-sounds"` | `id: "identify-heart-sounds" is used by a built-in quiz. Change the id to upload it.` |
| A file over 1 MB                                  | `The file is larger than 1 MB` (checked by the page before reading)                   |

Warning (the quiz still uploads): §1 with both answers set to `true` gives
`questions: Every answer is "yes", so the quiz can be passed without listening`.

Builder-only choice checks (`findChoiceIssues`), for a multiple-choice question with choices
`"Murmur"`, `"  murmur "` and `"   "`:

| Path                              | Message                      | Builder shows                                      |
| --------------------------------- | ---------------------------- | -------------------------------------------------- |
| `questions.0.choices.1.duplicate` | Same label as another choice | Question 1: choice 2 is the same as another choice |
| `questions.0.choices.2.label`     | Blank label                  | Question 1: choice 3 needs a label                 |

## 5. Saved Data in `localStorage`

Each store saves through Zustand `persist`, which wraps the data as `{ "state": …, "version": 1 }`.
Saved data is validated when the page loads; invalid data is dropped (see the design doc §7).

### 5.1 Uploaded quizzes (`cardiac-trainer-uploaded-quizzes`)

After uploading the §1 file. Note `bpm: 72` was filled in by the schema default:

```json
{
  "state": {
    "quizzes": [
      {
        "id": "gallop-basics",
        "label": "Gallop Basics",
        "questions": [
          {
            "id": "q1",
            "type": "yes-no",
            "prompt": "Is this an S3 gallop?",
            "sound": { "soundSet": "s3-gallop", "bpm": 72 },
            "answer": true
          },
          {
            "id": "q2",
            "type": "yes-no",
            "prompt": "Is this an S3 gallop?",
            "sound": { "soundSet": "s4-gallop", "bpm": 72 },
            "answer": false,
            "explanation": "The extra sound comes just before S1. This is an S4 gallop."
          }
        ]
      }
    ]
  },
  "version": 1
}
```

### 5.2 Quiz history (`cardiac-trainer-quiz-history`)

One attempt, newest first. The multiple-choice answer copies its `choices` so the review can still
show labels after the quiz changes; the yes/no answer stores `true`/`false`:

```json
{
  "state": {
    "attempts": [
      {
        "quizId": "name-that-sound",
        "quizLabel": "Name That Sound",
        "finishedAt": 1764950400000,
        "score": 1,
        "total": 2,
        "answers": [
          {
            "questionId": "gallop-s3",
            "prompt": "Which sound is this?",
            "selected": "s4-gallop",
            "correctAnswer": "s3-gallop",
            "explanation": "The extra sound comes in early diastole, just after S2.",
            "choices": [
              { "id": "s3-gallop", "label": "S3 gallop" },
              { "id": "s4-gallop", "label": "S4 gallop" },
              { "id": "normal", "label": "Normal S1–S2" }
            ]
          },
          {
            "questionId": "normal-is-normal",
            "prompt": "Is this a normal heart sound?",
            "selected": true,
            "correctAnswer": true
          }
        ]
      }
    ]
  },
  "version": 1
}
```

### 5.3 Builder draft (`cardiac-trainer-quiz-draft`)

A new draft after typing a title. Questions and choices carry a random `key` (a UUID) instead of
an id; the first question starts with no sound chosen:

```json
{
  "state": {
    "draft": {
      "label": "Gallops",
      "description": "",
      "questions": [
        {
          "key": "57733e16-7aa2-4669-9ada-4106584afdc1",
          "prompt": "",
          "soundSet": "",
          "bpm": 72,
          "explanation": "",
          "type": "yes-no",
          "answer": true
        }
      ]
    }
  },
  "version": 1
}
```

## 6. Builder Draft → Quiz File

`draftToQuiz()` / `draftToJson()` (`src/store/quizDraft.ts`) generate every id. This draft has an
empty title, a blank description, a repeated choice label and a blank choice label:

```json
{
  "label": "",
  "description": "  ",
  "questions": [
    {
      "key": "k1",
      "type": "yes-no",
      "prompt": "Is this an S3 gallop?",
      "soundSet": "s3-gallop",
      "bpm": 72,
      "explanation": "",
      "answer": true
    },
    {
      "key": "k2",
      "type": "multiple-choice",
      "prompt": "Which sound is this?",
      "soundSet": "s4-gallop",
      "bpm": 60,
      "explanation": "Just before S1.",
      "choices": [
        { "key": "a", "label": "S4 gallop" },
        { "key": "b", "label": "s4  GALLOP" },
        { "key": "c", "label": "" },
        { "key": "d", "label": "Normal S1–S2" }
      ],
      "answerKey": "a"
    }
  ]
}
```

Exported file:

```json
{
  "id": "untitled-quiz",
  "label": "",
  "questions": [
    {
      "id": "q1",
      "prompt": "Is this an S3 gallop?",
      "sound": { "soundSet": "s3-gallop", "bpm": 72 },
      "type": "yes-no",
      "answer": true
    },
    {
      "id": "q2",
      "prompt": "Which sound is this?",
      "sound": { "soundSet": "s4-gallop", "bpm": 60 },
      "explanation": "Just before S1.",
      "type": "multiple-choice",
      "choices": [
        { "id": "s4-gallop", "label": "S4 gallop" },
        { "id": "choice-2", "label": "s4  GALLOP" },
        { "id": "choice-3", "label": "" },
        { "id": "normal-s1-s2", "label": "Normal S1–S2" }
      ],
      "answer": "s4-gallop"
    }
  ]
}
```

What happened:

- **Quiz id**: the empty title has no usable characters, so the id is `untitled-quiz`. With the
  title `Gallops & Clicks: Week 3!` the id would be `gallops-clicks-week-3`.
- **Question ids**: `q1`, `q2` by position.
- **Choice ids**: from each label's slug. `s4  GALLOP` slugs to `s4-gallop`, already used, so it
  becomes `choice-2`; the blank label becomes `choice-3`.
- **Answer**: `answerKey: "a"` maps to the generated id `s4-gallop`.
- **Blank text**: the whitespace-only `description` and empty `explanation` are left out.

This draft cannot be downloaded as is: the empty title (`label`) and the blank choice fail
`validateDraft`, and the builder's `findChoiceIssues` reports choice 2 as the same as choice 1.
