# Perchance MNO — 10-Turn Context Cap (Keep Images & Memories)

Perchance's MNO RPG engine caps input context at ~7,000 tokens. On complex worlds with lots of trackers and rules, long sessions (15+ turns) can cause context overflow and rule drift.

This lightweight userscript trims raw chat history older than 10 turns from the background AI prompt while keeping:
* **100% of your on-screen text and generated images** (nothing is deleted from your scrollback)
* **All world rules, trackers, and MNO auto-memories** intact
* **Zero lag** on image generation

---

### How to Install

#### Step 1: Get a Userscript Manager
* **Desktop (Chrome / Edge / Firefox / Brave):** Install the free [Tampermonkey](https://tampermonkey.net) extension.
* **Android:** Chrome on Android does not support extensions. Download [Firefox for Android](https://google.com), tap **⋮ (Menu) → Extensions**, and install **Tampermonkey**.

#### Step 2: Install the Script
* **1-Click Install:** If you created `mno-context-cap.user.js` in this repo, click its **Raw** link here: `[👉 Install Userscript](https://raw.githubusercontent.com/Bubblebra/Perchance-MNO-engine-10-turn-context-cap/refs/heads/main/mno-context-cap.user.js)`
* **Manual Install:** Open Tampermonkey → **Create a new script** (`+`), paste the code below, and press **Save**.
