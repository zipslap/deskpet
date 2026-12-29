# Setting up DeskPet

Written for DeskPet 0.14.0. Project page, downloads and full README: https://github.com/zipslap/deskpet

## Contents
Install · Connect an AI · Voices and speech · Settings · What works where · Problems

## Install

Send the user to the latest release, https://github.com/zipslap/deskpet/releases/latest, and tell them which file is theirs.

| System | File | First launch |
|---|---|---|
| macOS, Apple Silicon | the `.dmg` ending in `arm64` | Drag to Applications. macOS blocks the first launch because the app is not signed with an Apple certificate. |
| Windows, 64-bit | the `.exe` installer, or the `win.zip` | SmartScreen may say the publisher is unknown. |
| Linux, 64-bit | the `.AppImage` | Make it executable, then run it. Needs a desktop session with a compositor. |
| Mac with an Intel chip | none | Build from source (below). |

About the warnings: explain that the builds are unsigned and made by the project's public release workflow, and let the user decide. If they want to go ahead, they do it themselves: on macOS, try to open the app, then System Settings → Privacy & Security → **Open Anyway** (older versions: right-click → **Open**); on Windows, **More info → Run anyway**. Do not switch off or bypass system protection for them.

From source (Node 22.12 or newer; on a Mac also the Xcode command-line tools):

```bash
git clone https://github.com/zipslap/deskpet.git
cd deskpet
npm install
npm start
```

A new install is an offline demo with canned replies. Click the pet to chat, right-click it for the menu.

## Connect an AI

Open the chat, click the plug icon (**Set up**), pick a service, add a key if it needs one, press **Test**. The user enters the key themselves.

| They have | Pick | Key |
|---|---|---|
| A Claude plan and Claude Code | Claude subscription | none; sign in with `claude auth login` |
| Another signed-in command-line assistant | Command | none |
| Ollama or LM Studio | that service | none; stays on their computer |
| An API account (Anthropic, OpenAI, Gemini, OpenRouter, Groq, Mistral, DeepSeek, xAI) | that service | theirs; the service may charge for use |
| Another OpenAI-compatible server | Custom | optional |

Once an AI is chosen, messages, recent conversation and memory notes go to that service. A screenshot goes only when the user asks for one or presses the **?** button.

## Voices and speech

The **Set up** screen also downloads offline voices and speech recognition. They run on the user's computer and need Python 3.9 or newer. The recommended voice set is about 2 GB, so mention the size first. Spoken replies are off by default: right-click → **Speak replies**. Choose a voice under right-click → **Voice**.

## Settings

Most choices are in the menus. The rest are in `settings.json` in the data folder:

| macOS | Windows | Linux |
|---|---|---|
| `~/Library/Application Support/DeskPet` | `%APPDATA%\DeskPet` | `~/.config/DeskPet` |

`DESKPET_DATA_DIR` moves the folder. The file is plain JSON without comments. Change only the keys needed, keep the rest, and restart DeskPet.

| Wish | Setting |
|---|---|
| Plain answers, less cheek | `ai.persona`: `"plain"` |
| Longer before it naps | `sleepAfterMs`, for example `900000` for 15 minutes |
| Where it goes | `cat.roam`: `"perch"` (out of the way), `"edges"` (window edges), `"desktop"`, `"dock"` |
| No **?** button and no reading of highlighted text | `assist.enabled`: `false` |
| No screen features at all | `screen.enabled`: `false` |
| No saved memories | `memory.write`: `false` |

Leave `screen.allowUnchecked` and `ai.allowBilledApi` alone unless the user asks for them and understands them: the first allows screen sharing without the password-manager check, the second allows billed API use through the Claude command.

## What works where

Everything is available on macOS. On Windows and Linux the pet, chat, AI services and look designer are included but have not been used on a real desktop. Walking on window edges, perching beside the front window, reading highlighted text and Apple speech recognition are macOS only. On Windows and Linux the **?** button works from a screenshot.

## Problems

| Symptom | Try |
|---|---|
| Replies are canned | No AI is connected yet: **Set up** |
| No answer | The red message in the chat names the cause: usually a missing key, or `claude auth login` is needed |
| "Cannot see pictures" | The connected model has no vision. Pick one that does |
| No voices in the menu | Download them in **Set up**. For the Linux system voice, install `espeak-ng` |
| It does not hear the user | Allow the microphone for DeskPet, and download speech recognition in **Set up** |
| **?** ignores highlighted text on a Mac | System Settings → Privacy & Security → Accessibility → allow DeskPet |
| Linux says "no secure storage" | Install gnome-keyring or KWallet |
| No tray or menu-bar icon | Right-click the pet, or Ctrl/Cmd+Alt+Shift+C for the chat and Ctrl/Cmd+Alt+Shift+P to hide or show |
| From source: `Error: Electron uninstall` | `node node_modules/electron/install.js` |

If none of these fits, suggest reporting it on the project's issues page. The user should check that nothing private is in what they paste.
