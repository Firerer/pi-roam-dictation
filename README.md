# Pi Roam Dictation

**Speak a prompt. Edit it in the composer. Send it when you're ready.**

Adds a microphone beside **Send** in Pi Roam. The button shows your input level while you speak, then turns into a spinner while your Pi server transcribes the recording. The controls stay in place.

![Dictation demo: the microphone becomes a live level meter, then a spinner. The draft reads “[Dictated] Create a new branch and run the tests.”](assets/dictation.gif)

*Demo uses the plugin's microphone component and local recognizer with synthesized speech in a simplified composer.*

> **Before installing:** This version reuses [T3 Code](https://github.com/pingdotgg/t3code)'s speech runtime and Qwen3 ASR model. Both must already be installed on the **Pi server**, not just on the device running your browser. No speech API key is required.

## Install

Tested with Pi Roam 1.10.0 on Linux. You'll need a Pi owner account and a browser that can access the microphone over HTTPS or localhost.

1. On the Pi server, set up **Qwen3 ASR 0.6B Q8_0** in T3 Code under the same OS account that runs Pi Roam. Verify dictation works there first.
2. Review the [plugin source](https://github.com/Firerer/pi-roam-dictation). Pi Roam plugins run code on your server. Install from GitHub:

   ```sh
   pi-roam plugin install git:github.com/Firerer/pi-roam-dictation
   ```

3. Refresh Pi Roam. Click the microphone next to **Send** and allow microphone access.

Prefer the UI? Paste `git:github.com/Firerer/pi-roam-dictation` into **Plugins → Add plugin**.

## Dictate a message

| To… | Do this |
| --- | --- |
| Start | Click the microphone. The five bars inside the red stop button follow audio volume, including background noise. |
| Finish | Click the red button. Text appears at the cursor after transcription. Recording stops automatically at five minutes. |
| Discard | Press **Esc** or right-click the red button while recording. |
| Continue | Record another thought in the same draft. The plugin adds `[Dictated]` only if the marker isn't already present. |
| Send | Check names, commands and file paths, then use **Send** as usual. |

The marker tells the agent that the wording may contain recognition errors. It's plain text, so you can edit or remove it.

## Where does the audio go?

The browser captures mono audio. After you stop, it sends audio over the existing Pi connection to the Pi server. **If Pi runs on another machine, audio leaves your browser device.** The plugin runs `transcribe-cpp` on the server. It doesn't write audio files or call a cloud speech service.

The transcript becomes a normal Pi draft. When you send it, the text goes to your configured agent. Discard a recording **before** stopping if you don't want the audio sent to the Pi server.

## Troubleshooting

**No microphone or a disabled button?** Sign in as a Pi owner, check that the plugin is enabled, and refresh. On a remote machine, use HTTPS rather than a plain HTTP address.

**Bars stay flat?** Check the site's microphone permission and the input device selected by your browser. The meter shows sound level, not whether words are recognized.

**Recording works but transcription fails?** Hover over the error icon for details. Check these paths relative to the Pi server account's home directory:

| Required by the plugin | Expected location |
| --- | --- |
| T3 speech runtime | `~/.t3/runtime/versions/<version>/node_modules/transcribe-cpp` |
| Model weights | `~/.t3/userdata/speech/models/Qwen3-ASR-0.6B-Q8_0.gguf` |

The plugin picks the newest numbered T3 runtime containing `transcribe-cpp`. It doesn't download models, support custom T3 data directories, or use T3's cleanup and custom dictionary. Only one recognition request runs at a time. Long recordings are split near quiet points; if a later request fails, review the partial draft before sending.

## Development

Use Node.js 26.15.1 or newer and the Pi Roam CLI. From a checkout:

```sh
npm install --ignore-scripts
npm run check
npm test
```

Audio segmentation, input level and draft-marker tests run without a microphone. Recognition tests also need the T3 setup above, FFmpeg and the Linux ALSA `Front_Center.wav` sample. They skip when the model or sample is absent.

For local development, install the checkout with `pi-roam plugin install .` **instead of** installing the Git source.

[Changelog](CHANGELOG.md) · [Report an issue](https://github.com/Firerer/pi-roam-dictation/issues)
