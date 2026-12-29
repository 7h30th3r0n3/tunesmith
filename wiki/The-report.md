# The report

An agent cannot hear what it made. So every render measures the audio and says what stands out:

```
Night Drive: 61.28s, 98 bpm, A minor
loudness -14 LUFS, peak -1.2 dB, low/mid/high 55.4/41.9/2.7%
sections intro@0s verse@9.8s chorus@29.39s outro@48.98s
  pad     88 notes   -7.5 dB F3-B4
  kick    56 notes      0 dB
check: nothing stands out
```

- **loudness** is measured the way streaming services do it (ITU-R BS.1770). -14 LUFS is a common level online.
- **low/mid/high** is where the energy is: under 200 Hz, between, and over 3 kHz.
- **the dB of each track** is compared with the loudest one.

## What "check" can say

| It says | It means | Try |
|---|---|---|
| notes are outside the key | maybe a wrong note, maybe on purpose | listen, or fix the note |
| probably inaudible | a track is 30 dB or more under the loudest | raise its `gain` |
| energy is under 200 Hz | boomy, and silent on a phone | lower `bass`, `sub` or `kick` |
| almost nothing under 200 Hz | thin | add `bass` |
| sounds dull | no highs | raise `hat`, or a `cutoff` |
| may sound harsh | too many highs | lower `hat`, or a `cutoff` |
| the limiter is cutting | drums are too loud for the target | lower them, or `loudness -16` |
| left and right cancel out | parts vanish on a phone speaker | use less `pan` |
| the same section plays the whole time | it never changes | add a second section |

These are measurements, not taste. A clean report means nothing is broken. It does not mean the song is good, so play it to a human.

## As data

`--json` prints the same report for a script. An agent can loop on it: render, read `check`, edit, render.
