# Cardiac Auscultation Trainer — User Guide

The **Cardiac Auscultation Trainer** is a browser-based clinical simulation tool for learning stethoscope placement, normal and abnormal heart sounds, physiological timing across heart rates, and self-assessment.

## Getting Started

Open the app and use the header to move between **Home**, **Listen** (the 3D torso) and **Quiz**. Instructors open **Instructor tools** in the header to reach the **Quiz builder** and **Audio tuner**. On a phone, the same sections are in the tab bar at the bottom of the screen.

Use the sun, moon and screen buttons in the header to choose a light theme, a dark theme, or to match your device. Your choice is remembered in this browser.

![Home Screen](images/home.png)

> [!TIP]
> Browsers require a click before playing audio, and headphones are recommended for hearing low-frequency sounds such as S3 and S4 gallops.

---

## 1. 3D Torso Explorer (`Listen`)

Practice stethoscope placement on an interactive 3D anatomical torso with real-time spatial acoustics.

![3D Torso Explorer](images/3d-torso.png)

- **Start listening:** Click **Auscultate** (or press `Space` / `S`) in the top bar. Choose a **Condition** (e.g., _Normal S1-S2_, _Aortic Stenosis_, _Mitral Regurgitation_, _S3/S4 Gallop_) and adjust **BPM** and **VOL**.
- **Select valve landmarks:** Click any glowing marker on the chest, use the bottom dock buttons, or press `1`–`4` (`A`, `P`, `T`, `M`) to jump to:
  - **Aortic** (2nd ICS, right sternal border)
  - **Pulmonic** (2nd ICS, left sternal border)
  - **Tricuspid** (4th–5th ICS, left lower sternal border)
  - **Mitral** (5th ICS, left midclavicular line / apex)
- **Clinical info & signal HUD:** Selecting a landmark opens a clinical reference card in the bottom-right corner (intercostal space and expected findings), while the top-left **Stethoscope HUD** shows real-time signal strength (`%`) at the probe's current position.
- **Listen anywhere (Pin Drop):** Toggle **Pin Drop** (`D`) and click anywhere on the torso to place the stethoscope probe and hear distance-based volume attenuation and tissue filtering. Press `C` to clear the pin, `R` to reset the camera, or `W` for wireframe view. Drag to orbit and scroll to zoom.

---

## 2. Quiz & Quiz Builder

### Taking a Quiz (`Quiz`)

Test your ability to recognize heart sounds and review your progress.

![Quiz Page](images/quiz.png)

1. Pick a built-in quiz (**Identify Heart Sounds** or **Name That Sound**) or select one from **Uploaded quizzes**.
2. Click **Start quiz**, press **Play sound** to listen to the looping heart sound, and select your answer. The feedback explains the answer and draws one heartbeat of the sound, showing where S1, S2 and any extra sound or murmur fall.

![Example Quiz Question](images/quiz-question.png)

3. After finishing, review your score and question-by-question explanations. Past attempts appear in **Previous attempts** below the quiz list (click any attempt to review your answers), and the home page shows your most recent one.

### Uploading, Backing Up & Sharing Quizzes

- **Upload a quiz:** On the **Quiz** page, click **Upload quiz (.json)** and select a quiz file (up to `1 MB`). Validated quizzes appear under **Uploaded quizzes** and can be started, downloaded, or edited right away.
- **Back up & share:** Built-in and uploaded quizzes can be exported anytime using **Download** on a quiz card.
- **Browser-only storage:** Uploaded quizzes, quiz history, and Quiz Builder drafts are saved locally in your browser (`localStorage`). Clearing browser site data or switching devices/browsers erases them—always **Download** custom `.json` quizzes to back them up or share them with students and colleagues.

### Creating Custom Quizzes (`Instructor tools` › `Quiz builder`)

Build, edit, and export Yes/No or Multiple-Choice auscultation quizzes.

![Quiz Builder](images/quiz-builder.png)

1. Enter a **Quiz title** and optional **Description**.
2. For each question, choose **Yes / No** or **Multiple choice**, write a **Prompt**, pick a **Sound** and **Heart rate (BPM)**, mark the **Correct answer**, and add an optional **Explanation**.
3. Use **Open quiz (.json)** to load and edit an existing file, or click **Download** once all validation checks pass to save your `.json` file for sharing or uploading on the **Quiz** page. Your draft auto-saves in this browser as you type.

---

## 3. Audio Filter & Sound Tuner (`Instructor tools` › `Audio tuner`)

Calibrate heart sound playback for different speakers, headphones, and listening environments, or inspect and customize synthesis parameters with live Web Audio preview.

![Audio Tuner](images/audio-tuner.png)

- **Audio Source & Playback:** Select a **Sound Set Preset**, **Rhythm** (e.g., _Normal Sinus_, _Atrial Fibrillation_, _Blocked / Irregular_), **Auscultation Site**, **BPM** (`30–220`), and **Master Volume**, then click **Play Cardiac Cycle** (toggle **Full Cycle** vs. **Isolated**).
- **Sound Set & Murmurs tab:** Add, delete, or edit transient (`S1`, `S2`, `S3`, `S4`, clicks) and murmur events, adjust **Highpass / Lowpass** biquad filter cutoffs, and export your configuration as JSON.
- **Spatial Auscultation & 3D Acoustics tab:** Fine-tune radiation spread, falloff half-distance, tissue lowpass rolloff, and stereo pan.

### Tuning for Different Speakers & Environments

Use **Filter Equalization** and **Master Volume** to adapt playback to your hardware and room:

- **Headphones / Quiet Study:** Keep **Highpass Cutoff** low (`40–80 Hz`) so low-frequency S3/S4 gallops and S1/S2 warmth remain audible, and set **Lowpass Cutoff** around `1200–2500 Hz` for natural stethoscope timbre.
- **Laptop / Classroom Speakers:** Small speakers cannot reproduce sub-bass well and may rattle. Raise **Highpass Cutoff** to `150 Hz` to cut rumble, and increase **Master Volume** or component gain slightly to keep murmurs clear across a room.
- **Noisy Environments:** Narrow the band (e.g., `150 Hz` highpass, `1200–2500 Hz` lowpass) to emphasize mid-frequency clicks and murmurs over background noise, and use **Export JSON** to save calibrated presets.

---

## Quick Reference & FAQ / Troubleshooting

| Area                    | Details                                                                                                                      |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **3D Explorer Keys**    | `Space`/`S` Play/Stop · `1–4` or `A/P/T/M` Landmarks · `D` Pin Drop · `C` Clear Pin · `R` Reset Camera · `W` Wireframe       |
| **Built-in Sound Sets** | Normal S1–S2, Aortic Stenosis, Mitral Regurgitation, Mid-Systolic Click, MVP with Late Systolic Murmur, S3 Gallop, S4 Gallop |

- **No sound plays when I start a module:** Browsers block Web Audio until a user click. Click **Auscultate** (Listen), **Play sound** (Quiz), or **Play Cardiac Cycle** (Audio tuner), and confirm your browser tab and system volume are unmuted.
- **I can't hear S3 or S4 gallops clearly:** Gallops sit at very low frequencies (`~40–100 Hz`) that most laptop speakers roll off. Switch to headphones or raise **Master Volume** in the Audio Tuner.
- **My uploaded quizzes or quiz history disappeared:** Data is stored locally per browser. Switching browsers, using incognito/private mode, or clearing site data removes it—keep `.json` backups via **Download**.
- **My `.json` quiz upload failed:** Ensure the file is valid JSON exported from **Quiz Builder** (or matching the quiz schema) and is under `1 MB`.
