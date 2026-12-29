# Research

What makes rendered music sound programmed, and what tunesmith does about it. Most settings below come from a published measurement or a documented practice, and each one names its source. A few are choices with no source: they are listed at the end. Where studies disagree, this page says so.

## What matters most

No study separates timbre, timing, loudness and repetition in one design. What exists points the same way: flat loudness and exposed fake instruments give the game away sooner than notes that sit exactly on the grid.

- In a comparison of piano performances, the spread of loudness had the clearest link with audience scores ([RenCon 2025](https://arxiv.org/pdf/2605.02059)).
- Asked which clip sounded like a real violinist, listeners picked a General MIDI soundfont over a real recording in 4 of 64 comparisons ([Wu et al. 2021](https://arxiv.org/pdf/2112.09312)).
- Drum patterns played exactly on the grid were rated as high as the original performances, and exaggerated timing lower ([Senn et al. 2016](https://pmc.ncbi.nlm.nih.gov/articles/PMC5050221/)). Across 248 patterns, timing deviations had no effect on groove ([Senn et al. 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC6025871/)).

So tunesmith puts recorded instruments and moving loudness first, and keeps timing tight.

## Loudness that moves

| What | Value | Source |
|---|---|---|
| A phrase starts softer and ends softer | 0.5 dB down at the start, 1 dB at the end | [Friberg 1995](https://www.speech.kth.se/qpsr/1995/1995_36_2-3_063-070.pdf) |
| High notes are louder | 3 dB an octave | [Friberg 1991](https://www.continuum-hypothesis.com/music/Friberg-GenerativeRulesMusic-1991.pdf) |
| Drum loudness repeats with the bar | a fixed accent pattern, little chance | [Räsänen et al. 2015](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0127902) |
| A soft note plays a softly played recording | 2 or 3 layers on most instruments, 5 on the drum kit. One only on flute, sax, plucked strings and double bass | [Versilian Studios](https://versilian-studios.com/sampling-behind-the-scenes/) |

## Timing

| What | Value | Source |
|---|---|---|
| Players drift, they do not jitter | long-range correlated, 12 to 21 ms in skilled players | [Hennig et al. 2011](https://doi.org/10.1371/journal.pone.0026457) |
| How much of it to use | about half: 5 ms | [Senn et al. 2016](https://pmc.ncbi.nlm.nih.gov/articles/PMC5050221/) found the best ratings near 40 to 50% |
| `swing jazz` | 2.4 to 1 at 120 bpm, 2.0 at 200, 1.5 at 300 | [Friberg and Sundström](https://www.speech.kth.se/music/performance/Texts/ensemble_swing.htm), listener preference |
| `swing shuffle` | 1.7 to 1 | [Haas 2007](https://mcg.uva.nl/mcg-2023/papers/Haas-MSc-Thesis(2007).pdf) measured 1.65 in funk |
| `swing hiphop` | 1.2 to 1 on sixteenths | Frane 2017, median of 30 sampled breaks |
| Notes that follow each other overlap | about 17 ms at five notes a second, half of what was measured, on pianos, basses, leads and recorded instruments | [Bresin](https://www.speech.kth.se/publications/pdfs/bresin_r.pdf), measured on pianists |
| A staccato note (`C5.`) | sounds for 40% of its length | [Bresin](https://www.speech.kth.se/publications/pdfs/bresin_r.pdf), measured on pianists |
| `ritard` | tempo falls to 43% along a cube-root curve | [Friberg and Sundberg 1999](https://continuum-hypothesis.com/music/Does_music_performance_allude_to_locomotion_A_mode.pdf) |

Disputed: whether swing ratio falls in a straight line with tempo. [Honing and de Haas 2008](https://mcg.uva.nl/mcg-2023/papers/honing-haas-2008.pdf) found it settles near 2.2 to 1 at slower tempos.

## Recorded instruments

| What | Value | Source |
|---|---|---|
| Distance between recorded notes | 3 semitones, so nothing moves more than about 2 | [Sound on Sound](https://www.soundonsound.com/techniques/lost-art-sampling-part-2) |
| Never the same take twice running | 4 takes per hit on the drum kit, 2 on most other drums and short notes. The cymbal and the tambourine have one | [SFZ tutorial](https://sfzformat.com/tutorials/drum_basics) |
| Loop points | found by correlation, so the wave and the vibrato line up | [The Art of Looping](https://www.muzines.co.uk/articles/the-art-of-looping/2228) |
| Slow attacks start early | by the measured rise time, up to 90 ms | [Guettler and Askenfelt](https://knutsacoustics.com/files/acceptance-limits-jas002903.pdf) accept 50 to 90 ms on a violin |

## Room and mix

| What | Value | Source |
|---|---|---|
| `space hall` | 2 seconds | [Beranek 2008](https://www.slideshare.net/slideshow/beranek-l-2008-concert-halls-acoustics/11095423): Vienna 2.0 s, Boston 1.9 s |
| Reverb design | 8 delay lines through a matrix without zeros: 70 to 160 ms each in the hall, shorter in smaller rooms | [Jot and Chaigne 1991](https://freeverb3-vst.sourceforge.io/doc/10.1.1.48.8176.pdf) |
| Input diffusers | 4.8, 3.6, 12.7 and 9.3 ms, gains 0.75 and 0.625 | [Dattorro 1997](https://ccrma.stanford.edu/~dattorro/EffectDesignPart1.pdf) |
| `glue` | 2 to 1, 30 ms attack, 2 to 4 dB | [Waves](https://www.waves.com/how-to-use-ssl-bus-compressor-classic-mix-glue) |
| Loudness | -14 LUFS, true peaks under -1 dB, or -2 dB for louder masters | [Spotify](https://support.spotify.com/us/artists/article/loudness-normalization/) |

## Electronic production

| What | Value | Source |
|---|---|---|
| `reese` | two saws, each 30 cents from the note, low-pass near 650 Hz, over a mono sine | [Native Instruments](https://www.native-instruments.com/blogs/blog/reese-bass) |
| The kick pushes other tracks down | mostly under 200 Hz: 4 to 6 dB at the default settings, about 12 dB with `duck=.75`, and a third of that above 200 Hz. The source gives 6 to 12 dB for techno | [gearnews](https://www.gearnews.com/sidechain-compression-in-techno-workshop/) |
| `punch` | drums compressed 10 to 1, 10 ms attack, 200 ms release, mixed under the dry drums | [MusicRadar](https://www.musicradar.com/how-to/parallel-compression) |
| Bass stays in the middle | nothing on the sides under 100 Hz, 24 dB an octave | [iZotope](https://www.izotope.com/en/learn/mid-side-deep-dive.html) |
| Distortion without harsh aliasing | the antiderivative method, on `drive` and on `reese`. The 808 and the mix bus still use a plain curve | [Vicanek](https://www.vicanek.de/articles/AADistortion.pdf) |
| Soft clip before the limiter | the top 2.5 dB | [gearnews](https://www.gearnews.com/how-to-use-clipping-studio/) |
| Reverb and echo returns | cut under 200 and 300 Hz | [Sound on Sound](https://www.soundonsound.com/techniques/how-optimise-your-reverb-treatments) |
| `wobble=2` | a filter sweep on eighth notes | [Sound on Sound](https://www.soundonsound.com/techniques/dubstep-secrets) |

Disputed: how far the two saws of a reese should sit from the note. Sources give 15, 30 and 55 cents each way. The default is 30, and `detune=` changes it.

## Choices with no source

These were set by reasoning, not from a measurement. They are the first things to question.

- How the timing drift is split: 4 ms shared by the whole band, 3 ms for each player.
- How strong the drum accents are: off-beat sixteenths 22% softer.
- How chords are rolled: 11 ms between notes on recorded instruments, 17 ms on guitar.
- The level of each drum in the kit, matched to the synthesized drums by measurement, not by ear.
- The five moods of `tunesmith score`: their chords, tunes and instruments.

## Not done yet

- The soloist playing behind the beat in jazz, about 30 ms at 150 bpm (Nelias et al. 2022).
- A lowpass that follows how hard a note is played, on top of the recorded layers.
- Release recordings for the piano.
- Chopped drum breaks. The famous ones are not free: the Amen break is still under copyright. The recorded kit plays break patterns instead.
- Voices. tunesmith does not sing.

No number on this page was tuned by ear: the author of most of this code is an AI assistant, and it cannot hear. If something sounds wrong to you, [say so](https://github.com/7h30th3r0n3/tunesmith/issues).
