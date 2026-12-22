# Pi Roam Dictation

Dictate into the Pi Roam chat composer. The microphone sits next to Send, shows live audio levels, and inserts editable text at the cursor. Nothing is sent as a chat message until you send it.

## Requirements

- Pi Roam (tested on 1.10.0) and a Pi owner account.
- On the **Pi server**, a trusted T3 Code installation with the `transcribe-cpp` runtime and the Qwen3 ASR 0.6B Q8_0 model downloaded through T3. Tested on Linux with T3's standard home-directory layout. This plugin doesn't install T3 or download weights.
- A browser with microphone access, using HTTPS or localhost.

## Install

Review the source before installing. Pi Roam plugins run code on your server.

```sh
pi-roam plugin install git:github.com/Firerer/pi-roam-dictation
```

Refresh the page. Click the microphone, allow access, speak, then click the red stop button. Escape or right-click discards a recording. The bars show microphone volume, not speech classification. A recording stops automatically at five minutes. Each draft gets one `[Dictated]` marker, even if you pause and resume with separate recordings.

## Privacy and limitations

Audio travels over your existing Pi connection to the Pi server. If Pi runs remotely, audio leaves your browser device. The plugin does not write recordings to disk or call a cloud speech service. Inserted text is a normal Pi draft, and sending it shares the text with your configured agent.

The server loads the newest numbered T3 runtime with `transcribe-cpp` under `~/.t3/runtime/versions` and uses `~/.t3/userdata/speech/models/Qwen3-ASR-0.6B-Q8_0.gguf`. It accepts one recognition request at a time. Longer recordings are split near quiet spots and processed sequentially. The plugin does not use T3's cleanup or custom dictionary.

## Development

Run `npm test` on Node 26. The recognition tests use FFmpeg and the Linux ALSA Front Center sample; they skip when the sample or model is absent. Run `pi-roam plugin check .` to validate the plugin. For a local checkout, use `pi-roam plugin install .` from the repository directory instead of installing the Git source.
