# Family trivia night

A trivia party game for the family. One big screen hosts; everyone else plays on their phone with a 4-letter game code. No accounts needed.

## How to play

1. Open the site on the TV or laptop and pick **Host on this screen**.
2. Everyone else scans the QR code (or opens the link and types the code) and enters their name.
3. Tap **Start the game**. For each question, phones lock in answers, then the host taps **Reveal** and **Give points**.

## Questions

Questions load live from the Google Sheet "Boeshapirolowenferraro Game" every time the host opens Setup or taps **Reload from sheet**. The sheet must be shared as **Anyone with the link can view**.

Columns (matched by header name):

| Column | Meaning |
| --- | --- |
| Question | The question text |
| Type | `Consensus` for a ranking everyone must agree on; blank for a normal question |
| Acceptable Answer(s) | Comma-separated; any one counts as right. For multi-part questions, one answer per part, in order |
| Choices | Consensus: items to rank (blank = player names). Normal question: `Label: a, b, c` makes one answer box per part; a plain list makes it multiple choice |

**Put-in-order questions:** list the items in the correct order in Acceptable Answer(s) and leave Choices blank. Set Type to `Rank` (or start the question with Sort/Rank/Order). Phones get the items shuffled and drag them into order; each item in the right spot earns its share of the points.

## Timer and scoring

- The host sets **Seconds per question** in Setup (default 60; 0 turns the timer off). Answers lock when time runs out; anything typed but not locked in is submitted at the buzzer. The host can add 15 seconds mid-question.
- Normal question: a right answer is worth 100 points plus a speed bonus of up to 50 (full bonus at the start, none at the buzzer). Multi-part questions give a share of that per right part. The host can tap to change who's right.
- Written answers don't need to be exact: small typos and sound-alike spellings count (for example "joogel" for "Jujel"). Numbers must match exactly. The host screen marks these with ≈.
- Consensus: everyone gets 100 points if all rankings match exactly.

## Live connection (Firebase)

Phones talk to the host through a free Firebase Realtime Database. Without it, the game runs in one-screen mode.

1. Go to https://console.firebase.google.com and click **Create a project** (any name, Analytics off).
2. In the left menu open **Build → Realtime Database → Create database**. Pick a location, choose **Start in locked mode**.
3. On the **Rules** tab paste the rules below and click **Publish**.
4. Click the gear icon → **Project settings** → under **Your apps** click the **</>** (Web) icon, register an app (any nickname, no hosting).
5. Copy the `firebaseConfig` object it shows into `config.js` as `window.FIREBASE_CONFIG = { ... };`

```json
{
  "rules": {
    "games": {
      "$code": { ".read": true, ".write": true }
    }
  }
}
```

The config values are not secret; Firebase web configs are meant to live in the page.
