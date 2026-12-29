# Setting up DeskPet

Written for DeskPet 0.14.0. Project page: https://github.com/zipslap/deskpet

## Contents
Install · Connect an AI · Voices and speech · Settings · What works where · Problems

## Install (optional)

Only needed to run the pet. Designing and checking looks works without it.

This skill covers one exact release, **v0.14.0**: https://github.com/zipslap/deskpet/releases/tag/v0.14.0

Tell the user which file is theirs. They download it from that page themselves and check it before opening it.

| System | File | SHA-256 |
|---|---|---|
| macOS, Apple Silicon | `DeskPet-0.14.0-arm64.dmg` | `84b82221ea2b6a52b77bdd321b9cd9b879299fc8e70626de8a4a54c03d3f5d0e` |
| macOS, Apple Silicon (zip) | `DeskPet-0.14.0-arm64-mac.zip` | `596063773d1501515eac5899aa64c32cd8203447cd7a79c6f1c8c7cd1f95d789` |
| Windows, 64-bit (installer) | `DeskPet.Setup.0.14.0.exe` | `853a6c4646abfae54d4979a272f3d649e109a10f80601dda58b69ec9a9b1837f` |
| Windows, 64-bit (zip) | `DeskPet-0.14.0-win.zip` | `6571597fa639ed9f273f531eb41cafa2680fd945b348bf3864758ad3e48d721a` |
| Linux, 64-bit | `DeskPet-0.14.0.AppImage` | `a05d06971ead253abf630f62ea3f989148084e67e87f58c066ec0adf2a94fb79` |

There is no ready-made build for Macs with an Intel chip.

To check a file, run the command for the system and compare the whole result with the table:

- macOS: `shasum -a 256 <file>`
- Windows (PowerShell): `Get-FileHash <file> -Algorithm SHA256` (capital letters are fine)
- Linux: `sha256sum <file>`

**If it does not match, stop.** The user should delete the file and not open it. For any other version these hashes do not apply: say so, and do not treat it as checked.

The builds are not signed with an Apple or Microsoft certificate, so the system warns on first launch. Say this plainly and let the user decide. Do not switch off or bypass system protection for them. On Linux the AppImage needs permission to run and a desktop session with a compositor.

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

If none of these fits, suggest reporting it on the project's issues page. The user should check that nothing private is in what they paste.
