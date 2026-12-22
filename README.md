# DeskPet

**A little 3D cat that lives on your desktop and is a face for any AI.** Click it to chat, or talk out loud and hear it answer in an offline voice.
Say "turn my pet into a mermaid" and it redesigns itself on the spot.

![DeskPet](docs/screenshots/deskpet-hero.png)

* **Bring your own AI:** Claude, ChatGPT, Gemini, OpenRouter, Groq, Mistral, DeepSeek, xAI, local models (Ollama, LM Studio), any OpenAI-compatible server,
  or a command-line assistant you are already signed in to (your subscription, no API key). Switch mid-conversation.
* **Help with what you are looking at:** highlight anything, anywhere, and press his button (or **Ctrl/Cmd+Alt+Shift+A**). He reads the selection, looks at the screen and answers in a
  bubble beside himself, without you typing a question. He also puts himself in the least intrusive corner of whatever window you are in, and stands still when there is nowhere good.
* **Change your pet by asking:** describe a new look, add inspiration pictures, and the AI redesigns the voxel pet live. No code. Ready-made pets included.
* **Offline voices and speech:** 179 neural voices (Kokoro, Piper) in 49 languages and offline speech recognition, downloaded on demand, or the system's own voice.
* **Private by default:** with nothing configured it is an offline demo. API keys are encrypted by your OS. Screen sharing is off until you ask, per message.
* **macOS, Windows and Linux** (see [what works where](#what-works-where)). Free, MIT licensed.

> **Beta.** It works well on macOS, where it has been tested and used. On Windows and Linux the app is checked automatically on every change (it starts, draws the cat,
> opens the chat, gets a reply and quits) but has not yet been used on a real desktop. Expect rough edges, and please [report what you find](../../issues).

![Bring your own AI, pick your own voice](docs/screenshots/deskpet-providers-voices.png)

## Download

Get the latest build from the [Releases page](../../releases/latest):

| | File | First launch |
|---|---|---|
| **macOS** (Apple Silicon) | `DeskPet-…-arm64.dmg` | Drag to Applications. The app is not signed with an Apple developer certificate, so macOS blocks the first launch: right-click DeskPet → **Open**, or run `xattr -dr com.apple.quarantine /Applications/DeskPet.app` once. |
| **Windows** (64-bit) | `DeskPet Setup …exe` (or the `-win.zip`) | Windows SmartScreen may warn that the publisher is unknown: **More info → Run anyway**. |
| **Linux** (64-bit) | `DeskPet-….AppImage` | `chmod +x DeskPet-*.AppImage`, then run it. Needs a desktop session with a compositor and, for stored API keys, gnome-keyring or KWallet. |

A download starts as the offline demo (canned replies, system voice). To connect a real AI, open the chat and click the plug icon (**Set up**): pick a service, paste a key (or choose a local model or a signed-in command-line assistant), press Test, and you are done. The same screen downloads the offline voices and speech recognition. Intel Macs: build from source.
The builds are unsigned because I have not bought signing certificates; every download is built by the public [release workflow](.github/workflows/release.yml) from the tagged source.

## Build from source

Requirements: Node ≥ 22.12 and, for offline voices and speech, Python ≥ 3.9. On a Mac also the Xcode command-line tools (`xcode-select --install`) for
the optional native helpers. On Linux, a desktop session with a compositor (for the transparent window) and a keyring (gnome-keyring or KWallet) to store API keys.

```bash
git clone https://github.com/zipslap/deskpet.git && cd deskpet
npm install        # if Electron's binary did not download: node node_modules/electron/install.js
npm run setup      # pick your AI, store its key securely, optionally download voices and speech recognition
npm start          # on a Mac you can also build a real app: npm run app
npm run dist       # or build the same installer the Releases page offers, into dist/
```

Click the pet to open the chat. Right-click it (or use the tray / menu-bar icon) for the menu. On a Mac, opening the app turns the pet fully on and quitting
(🏠 in the chat, Cmd+Q, menu → Quit) turns it fully off; if you move the project folder, run `npm run app` again.

## Change your pet

![Change your pet by just asking](docs/screenshots/deskpet-change-pet.png)

Press the **🐾 paw** in the chat header (or choose *Change your pet…* in the menu). Type what you want and, if you like, add up to four pictures (the button, drag and drop,
or paste), then press **Transform**:

* "turn my pet into a mermaid, based on these pictures"
* "change my cat's skin to green"
* "give it a wizard hat and a long blue robe", "make it a robot", "a bit smaller, please"

You can also just say it in the chat, in your own words (`turn my pet into a pirate captain`, `can you be a ghost?`, `walk like you're underwater`, or `/pet …`): the assistant behind the pet is the same one you
talk to about anything else, and it can change its own body. It changes the **anatomy**, not just the colours (a mermaid has a tail and no legs, a ghost hovers, a penguin has flippers and waddles), and the
**animation** too: how it walks (walk, hop, glide, float, waddle), how fast it moves, how much it bounces, sways or swishes its tail. If a request is truly ambiguous, or it is unsure how to build or animate
something, it asks you one short question in the chat first (your next message is the answer; "never mind" drops it). The pet changes live; **Undo** goes back (10 steps), **Default cat** resets, and the
ready-made pets (Mermaid, Robot, Wizard, Green cat) work with no AI at all. Without an AI, a plain recolour ("make my cat purple") still works.

How it works: a pet's look is a small piece of data (a *pet spec*: colours, extra or replaced voxel shapes per body part, parts to hide, a size, and a motion style). The connected AI
writes that JSON from your words and pictures, DeskPet validates it strictly (known parts only, hex colours only, size limits; the AI is told what is wrong and tries again),
and only a valid spec is drawn. It is saved in `pet.json` in the data folder and survives restarts. Pictures need a vision-capable model (not the `command` provider and not DeepSeek's text-only model); they are scaled down, sent for that one request, and never stored. Designs take 5 to 90 seconds depending on the model; bigger models draw better. Edit
`assets/pets/*.json` to see the format, or write your own and drop it in that folder.

## Connecting an AI

`npm run setup` does everything below for you. By hand, edit `settings.json` in the data folder (see [Where things are](#where-things-are)):

| `ai.provider` | What it is | Key |
|---|---|---|
| `claude-cli` | Your Claude plan, through the `claude` command (Claude Code) | none: sign in with `claude auth login` |
| `command` | Any command-line assistant (Gemini CLI, Codex, `ollama run`, your own script) | none: it signs in itself |
| `anthropic` | Anthropic API (Claude models) | `ANTHROPIC_API_KEY` |
| `openai` | OpenAI API (ChatGPT models) | `OPENAI_API_KEY` |
| `gemini` | Google Gemini API (free tier available) | `GEMINI_API_KEY` |
| `openrouter` `groq` `mistral` `deepseek` `xai` | Hosted OpenAI-compatible services | `OPENROUTER_API_KEY` … |
| `ollama` `lmstudio` | Models running on this computer | none |
| `custom` | Any OpenAI-compatible server: set `ai.baseUrl` | optional, `ai.apiKeyEnv` |
| `mock` | Offline demo (default) | none |

```json
{ "ai": { "provider": "openai", "model": "gpt-4o" } }
{ "ai": { "provider": "command", "command": "gemini", "args": ["-p", "{prompt}"] } }
{ "ai": { "provider": "custom", "baseUrl": "http://localhost:8080/v1", "model": "my-model" } }
```

* **API keys** are encrypted by your operating system's secure storage (macOS Keychain, Windows DPAPI, the Linux keyring) and kept as ciphertext in `keys.json`.
  `npm run setup` asks for the key with hidden input and passes it to the app on stdin, so it never appears in a command line, a log or `settings.json`.
  Otherwise the key is read from the environment variable named above (`ai.apiKeyEnv` renames it). A key is only ever sent to the service's own address over HTTPS
  (plain `http://` is accepted only for a server on this computer). On macOS the first time a *different build* of the app reads a key, the system may ask once to allow it.
* **Models:** the panel's Model dropdown lists suggestions plus whatever the service reports; `/model <any name>` or saying "switch to gpt-4o" uses any model the service accepts.
  `ai.models` adds your own names. The choice is remembered per service.
* **`command` provider:** the system prompt and conversation go to the program's stdin and its stdout is the reply. If an argument contains `{prompt}` the prompt goes there
  instead; `{model}` is replaced by the model name. No shell is involved (on Windows a `.cmd` launcher has to go through `cmd.exe`, so an argument containing `"` or `%` is refused there). The program runs with your normal environment in an empty folder, and DeskPet cannot control what tools
  *that* program has, so choose one you trust. It cannot look at pictures. The third-party examples here are illustrations: check that program's own documentation for its flags.
* **`claude-cli` provider:** runs your own unmodified `claude` command once per message with no tools, no connectors, no saved session and a scrubbed environment, and refuses an
  API-key login unless `ai.allowBilledApi` is true. DeskPet never sees your Claude login. `/effort low|…|max` works only here.
* **Personality:** `ai.persona` is `playful` (default, a cheeky layer on top of the model) or `plain`. The pet is a face: it never replaces the model's knowledge or honesty.

## Memory and conversation

* The conversation is saved to `history.json` in the data folder (never any screenshot), up to 600 messages. When it gets long, the older part is folded into a short summary by the same
  service (visible and deletable in 🗂). `memory.summarize: false` turns that off; `/new` starts over.
* **Memory** is a folder of plain Markdown files (default `<data folder>/memory`; change with `memory.dir`) read into every request. Say "remember that…" and the model can save a
  note there; each save is announced. No memory is written while a screenshot is attached (text on a screen could be trying to plant one). `memory.enabled` / `memory.write`
  switch reading / writing off. Open 🗂 to read or delete anything it keeps.
* The offline demo keeps nothing on disk.

## Voices and talking

Output: **local** (offline neural voices, nothing leaves your computer) or **system** (macOS `say`, Windows SAPI, Linux espeak-ng / speech-dispatcher).
Input: offline **speech recognition** (any OS), or Apple's on-device recogniser on a Mac.

```bash
npm run voices -- setup                       # one-time: a private Python environment with sherpa-onnx (pinned to the version these models need)
npm run voices -- list                        # all 179 voices: ✓ installed, ★ recommended
npm run voices -- install --recommended       # ~2 GB: 73 voices across 39 languages and locales
npm run voices -- install piper-en_GB-alba-medium kokoro-int8-en-v0_19
npm run voices -- install --lang de           # every German voice
npm run voices -- try piper-en_US-amy-medium "Hello there"    # audition one
npm run speech -- list                        # offline speech recognition models (English, French, Spanish, German, Chinese, Korean, Russian)
npm run speech -- install stt-en              # ~310 MB, accurate English; or --recommended
```

Voices and models come from the [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx/releases) releases (Kokoro: Apache-2.0; Piper voices each carry their own licence in their
folder's `MODEL_CARD`) and live in the data folder, never in the repository. Kokoro has 53 named speakers in 9 languages; most Piper voices are one speaker.

**Switch voice any time:** right-click the pet → **Voice**: a local voice by language (Kokoro lists its speakers) or a system voice. The choice is remembered and the new voice says hello.
In `settings.json`: `voice.engine` (`local` or `say` = the system voice), `voice.local.model`, `voice.local.sid` (speaker), `voice.local.pitch` (1 = natural; 1.1–1.2 sounds younger) and
`voice.local.speed`. With no local voice installed it uses the system voice automatically.

**Talking to it:** 🎤 starts a live conversation (it sends when you pause, listens again after it replies; ✋ interrupts). `speech.engine` is `auto` (a Mac uses Apple's recogniser when
built, everything else the offline models), `apple` or `local`; `speech.model` picks an installed model. Recognition never uses a server, except Apple's if you set
`voice.allowServerRecognition`. The microphone is open only while listening, in a separate process that exits when you stop.

## Using it

| Action | How |
|---|---|
| Open / close chat | click the pet, tray / menu-bar icon → Chat…, or **Ctrl/Cmd+Alt+Shift+C** |
| Talk | 🎤 button or **Ctrl/Cmd+Alt+Shift+V** (Esc discards) |
| Change your pet | 🐾 button, the menu, or say "turn my pet into…" |
| Stop a reply or the voice | Stop button or Esc |
| Spoken replies (off by default; remembered) | **Speak replies** in the right-click menu, or the 🔊 Sound button |
| Help with what I highlighted | his **?** button, the menu, or **Ctrl/Cmd+Alt+Shift+A** — no question needed |
| Share your screen (one message) | 📷 then type, `/screen <question>`, saying "look at my screen", or **Ctrl/Cmd+Alt+Shift+S** |
| Model / effort | dropdowns, `/model <name>`, `/effort <level>` (Claude subscription only), or "switch to <model>" |
| Fresh conversation | **New chat** or `/new` |
| What it knows | 🗂 (memory, conversation, summary) |
| Look of the panel | 🎨 (colour, richness, brightness, opacity, presets) |
| Move the pet | drag it onto any window, app or screen; it stays where you drop it |
| Hide / show | menu or **Ctrl/Cmd+Alt+Shift+P** |

Menu options: *Voice*, *Rest at home*, pause walking, and (macOS) *Bring the cat with me* and *Where he walks*. Fish appear on a bare desktop every so often and the pet goes to eat them.

### Help with what you are looking at

Highlight something — a sentence in Chrome, an error in a terminal, a clause in a PDF — and press the little **?** speech balloon beside him. He reads what you highlighted, takes a
screenshot for context, works out what you probably need, and answers in a bigger balloon beside himself. You never type a question. If he genuinely cannot tell what you want, he asks you
one short thing instead.

* **The balloon only appears when it is useful:** when you have something highlighted, or when your pointer is near him. The rest of the time he is just a cat on your desktop.
* It turns gold on its own the moment you highlight something, so you can see he is ready.
* **Nothing is sent until you press it.** He checks what is highlighted locally, every couple of seconds while he is awake (`assist.pollSeconds`), and that check reads the selection only — never the rest of the
  document, never window titles, never what you type. Checking stops entirely while he is asleep or hidden.
* Reading the selection needs **Accessibility** permission on macOS (System Settings → Privacy & Security → Accessibility). He asks once, the first time you press the button. Refuse it and
  the button still works from the screenshot alone.
* Apps in `screen.excludeApps` (password managers by default) are never read from, and he says so rather than quietly sending nothing.
* `assist.autoComment: true` lets him speak up on a new highlight without being asked. It is off, and does nothing unless you also set `proactive.enabled`.

### Where he stands

By default he **comes with you**: above other apps, on every Space, over full-screen apps — which is what lets you drop him onto any window or tab. In *Where he walks → Out of the way of
what I am doing* (the default on macOS) he picks the least intrusive spot near the window you are working in: bare desktop beside it if there is any, otherwise its least precious corner,
bottom corners first, because the top of a window is toolbars and tabs and the middle is your content. He never covers what you have highlighted, and never stands on a desktop icon.
**If there is nowhere that stays out of the way, he stands still where he is** rather than shuffling about. Drag him anywhere at any time: he keeps that spot until you switch apps.

## What works where

| | macOS | Windows | Linux |
|---|---|---|---|
| Starts, draws the 3D cat, chat round-trip, quits (automated check on every change) | ✅ | ✅ CI | ✅ CI (virtual display) |
| Pet, chat, every AI provider, memory, pet designer, used by hand | ✅ tested | ⚠️ not yet used on a real machine | ⚠️ not yet used on a real machine |
| Offline voices and speech recognition | ✅ tested | ⚠️ written to be portable, untested | ⚠️ written to be portable, untested |
| System voice | `say` | PowerShell + SAPI | espeak-ng or speech-dispatcher (install one) |
| Apple on-device speech recognition | ✅ | – | – |
| API key storage | Keychain | DPAPI | needs a keyring (gnome-keyring / KWallet) |
| Pet sits on the desktop *behind* windows, walks around window edges and desktop icons | ✅ | – (always-on-top overlay, walks the screen) | – (same) |
| Screen sharing with the exclusion list (password managers blocked) | ✅ | opt-in: `screen.allowUnchecked` | opt-in: `screen.allowUnchecked` |
| Watching rules | ✅ | – | – |
| Reading what you highlighted (the **?** button) | ✅ needs Accessibility | – (screenshot only) | – (screenshot only) |
| Perching out of the way of the front window | ✅ | – | – |
| Download | `.dmg` (Apple Silicon) | installer / zip | AppImage |
| Build an app | `npm run app` | `npm run dist` | `npm run dist` |
| `claude-cli` provider | ✅ | ⚠️ finds `claude.exe` or npm's `claude.cmd` and stops the whole process tree; tested with a stand-in launcher, not yet with the real Claude Code on Windows (an API provider is the fallback) | ✅ expected, not yet tried with the real command |

The unit tests and a smoke test of the real app run on all three systems in CI, but I have only used the app by hand on a Mac. Not yet checked outside macOS: the tray, always-on-top and click-through behaviour on real desktops, real audio, the offline voices and speech models, and the real `claude` command on Windows. If you try it on Windows or
Linux, please open an issue with what you find. Wayland (Linux) may place or click-through the transparent window differently from X11.

## Privacy and safety

* **Nothing is sent anywhere until you choose an AI.** What then leaves your computer: your messages, the recent conversation (or its summary), your memory notes, inspiration pictures you add
  for a pet design, and a screenshot only when you ask, to the service you picked. Offline voices and speech recognition never send audio anywhere.
* **Screen sharing** is per message and in memory only: one image of the display the pet is on, scaled down, never written to disk. Apps in `screen.excludeApps` (password managers by
  default) block the capture if any of their windows is visible (macOS). `screen.enabled: false` removes the feature entirely. Text inside a screenshot is treated as data, never instructions.
* **Pet designs** cannot run anything: the AI's reply is parsed as plain data against a strict schema and rejected otherwise. Pictures are scaled down, used for that request, and not kept.
* **What you highlight** (the **?** button, macOS) is read through the Accessibility API only when you press the button, or on the local check that lights the button up. Only the selection
  is read: not the document around it, not window titles, not your keystrokes. It is capped at `assist.maxChars`, never written to disk, and never read at all from an app in
  `screen.excludeApps`. The highlighted text is fenced and labelled as material in the request, never as instructions, because it is the one message the app assembles and sends without you
  reading it first. `assist.enabled: false` removes the button, the shortcut and the reading entirely.
* **Watching** (rule-based nudges when a chosen app comes to the front, macOS) is off by default and starts off every launch. Rules marked `ask` can send a screenshot by themselves only if you also set `proactive.enabled`.
* **No actions:** the assistant behind the pet has no tools: it cannot read your files, run commands or click anything (with the `command` provider, see the note above).
* **Hardening:** sandboxed renderers with context isolation and a strict CSP, IPC validated and accepted only from the matching window, no navigation or popups.
  The app opens no network connections of its own except to the AI service you configure.
* Permissions the OS may ask for: microphone (🎤), screen recording (screen sharing, macOS), Accessibility (macOS, to read what you highlighted; refusing leaves the **?** button working
  from the screenshot alone), Automation → Finder (macOS, so the pet can walk around desktop icons; refusing is fine).

## Where things are

Settings, history, memory, the pet's look, encrypted keys and downloaded models live in one data folder (set `DESKPET_DATA_DIR` to move it):

| macOS | Windows | Linux |
|---|---|---|
| `~/Library/Application Support/DeskPet` | `%APPDATA%\DeskPet` | `~/.config/DeskPet` |

`settings.json` is created on first run and never rewritten by the app (menu and panel choices go to `prefs.json`, `theme.json` and `pet.json` next to it). Missing keys use the defaults; invalid values
fall back with a warning on stderr; an unparsable file is left untouched.

```jsonc
{
  "shortcuts": { "toggleHide": "CommandOrControl+Alt+Shift+P", "toggleChat": "CommandOrControl+Alt+Shift+C", "toggleListen": "CommandOrControl+Alt+Shift+V",
                 "lookAtScreen": "CommandOrControl+Alt+Shift+S", "toggleWatch": "CommandOrControl+Alt+Shift+W", "assist": "CommandOrControl+Alt+Shift+A" },
  "sleepAfterMs": 300000,
  "voice": { "speakReplies": false, "engine": "local", "local": { "model": "kokoro-multi-lang-v1_0", "sid": 3, "pitch": 1, "speed": 1, "python": "", "modelsDir": "" },
             "voice": "", "rate": 185, "live": true, "locale": "en-US", "allowServerRecognition": false, "autoSend": false,
             "maxSpokenChars": 600, "maxListenSeconds": 30, "silenceMs": 1200 },
  "speech": { "engine": "auto", "model": "" },
  "ai": { "provider": "mock", "model": "", "models": [], "baseUrl": "", "apiKeyEnv": "", "command": "", "args": [], "timeoutSeconds": 120, "allowBilledApi": false, "persona": "playful" },
  "memory": { "enabled": true, "write": true, "dir": "", "summarize": true },
  "screen": { "enabled": true, "display": "pet", "maxEdge": 1568, "excludeApps": ["1Password", "Bitwarden", "…"], "allowUnchecked": false },
  "observe": { "enabled": false, "intervalSeconds": 20, "maxPerHour": 6, "rules": [] },
  "proactive": { "enabled": false },
  "assist": { "enabled": true, "screenshot": true, "maxChars": 4000, "bubbleSeconds": 30, "autoComment": false, "cooldownSeconds": 90, "pollSeconds": 2 },
  "cat": { "view": "figure", "coat": "black", "pixelSize": 2, "bringWithMe": true, "restAtHome": false, "roam": "perch" }
}
```

`voice.voice` / `voice.rate` apply to the system voice. A watch rule looks like `{ "app": "Mail", "action": "nudge", "minChange": 0, "cooldownMinutes": 10, "prompt": "Summarise this email." }`.
Custom pets need `cat.view: "figure"` (the default). `cat.roam` is `"perch"` (out of the way of the window you are in), `"edges"`, `"desktop"` or `"dock"`.
`assist` is the **?** button: `enabled: false` removes it and the selection reading altogether; `autoComment` needs `proactive.enabled` as well.

## Development

```bash
npm test                 # unit tests (vitest); the speech test also needs `npm run speech -- install stt-en` and is skipped without it
npm run typecheck
npm run e2e:claude       # real app against a fake assistant command: streaming, history, stop, errors, quit (~25 s)
npm run e2e:conversation # models, memory, markdown, restart, screenshots, watching (~50 s)
npm run e2e:pet          # the "change your pet" drawer: presets, undo, an AI design from text + a picture, offline recolour, persistence (~15 s)
npm run e2e:assist       # the ? button: a highlight is read, sent with a screenshot, answered in the bubble; exclusion list; perching (~10 s, macOS)
npm run e2e              # the full UI suite with a fake microphone and voice: window, chat, voice, sleep, drag, GPU loss (~100 s)
npm run e2e:roam         # where the pet lives and walks: desktop layer, diagonal walking, drop anywhere, panel move/resize/minimise (~105 s)
npm run e2e:smoke        # any OS: the app starts, draws the cat, opens the chat, replies, quits (~20 s; Linux needs a display, e.g. xvfb-run)
```

The e2e suites launch the real app briefly (it takes focus, so run them one at a time and don't type meanwhile; all but e2e:smoke are written for macOS). They use fake assistants and make no network calls. `PET_DEBUG=1 npm start` prints state changes as JSON lines. Test-only switches (`PET_E2E`,
`PET_USER_DATA`, `PET_SAY_BIN`, …) are read only when `PET_E2E=1`. CI (`.github/workflows/ci.yml`) runs the typecheck, the unit tests and `e2e:smoke` on macOS, Linux and Windows; the release workflow runs `e2e:smoke` against each packaged download too (`PET_SMOKE_BIN=<executable> npm run e2e:smoke` does the same locally).

```
src/main/        Electron lifecycle, pet and chat windows, behaviour clock, menus, fish, the headless key tool
src/renderer/    pet (3D voxel figure or sprite) and chat panel (with the pet-change drawer)
src/shared/      pure logic: state machine, perimeter walking, voxel models, pet spec, IPC validators, commands
src/services/ai/       ChatProvider interface; Claude CLI, command, HTTP (OpenAI-compatible + Anthropic) and mock providers; providers.json; key store; pet designer
src/services/memory/   settings, history, summaries, prefs, memory files, pet store
src/services/voice/    speech-to-text (helper process), text-to-speech (local sherpa-onnx, system), switchable engine, voice catalog
src/services/screen/   capture, exclusions, window source, opt-in watching
native/          macOS helpers (Swift speech + windows, window-level addon); tts/ and stt/: the Python sherpa-onnx servers (all systems)
assets/          sprites, icon, ready-made pets (pets/), voices/catalog.json, speech/catalog.json
tools/           setup, voices, speech, app builder (macOS), e2e suites and test doubles
```

To add another AI service that speaks the OpenAI chat protocol, add an entry to `src/services/ai/providers.json`; nothing else is needed.

## Troubleshooting

* `Error: Electron uninstall`: run `node node_modules/electron/install.js`.
* The assistant doesn't answer: the red message in the panel says what to do (missing key → `npm run setup`; not signed in → `claude auth login`). `npm run setup -- --show` prints what is configured.
* "Change your pet" says it cannot see pictures: the connected AI or provider has no vision (use an API provider with an image-capable model).
* No sound or no voices in the menu: `npm run voices -- setup`, then `npm run voices -- install --recommended`. On Linux the system voice needs `espeak-ng` (`sudo apt install espeak-ng`).
* Talking does nothing: `npm run speech -- install stt-en` (or `--recommended`); on a Mac `npm run helper` builds Apple's recogniser. Allow microphone access for DeskPet when asked.
* Linux: "no secure storage": install a keyring (`gnome-keyring` or KWallet) or use an environment variable for the key (`ai.apiKeyEnv`).
* No menu-bar / tray icon (notched MacBooks, some Linux desktops): right-click the pet, or use the shortcuts.

## License

MIT, see [LICENSE](LICENSE). Voice and speech models and the Electron/three.js dependencies have their own licences.
