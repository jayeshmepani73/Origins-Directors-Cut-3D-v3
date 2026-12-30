# Origins

A journey from the hot early universe to Earth today. The film runs for 5 minutes and 46 seconds. It contains an opening and 28 scenes in seven acts.

## Audio quality

Extract the entire ZIP. Check that **Origins/dist/hq** contains 87 FLACs. Open the waveform menu beside Chapters, choose **Normal** or **High · FLAC**, then Play film. Normal is the default on every visit and retains the original MP3 banks. On a web server, High loads only enabled tracks, with one upcoming cue per track. Budget roughly 109 MB extra for one uninterrupted film with one dub. Changing languages or seeking can increase the total. A missed cue can temporarily play as MP3. A failed request or decode switches the player to Normal.

When opening **dist/index.html** directly from disk, selecting High asks you to choose the extracted **dist/hq** folder. The page reads the selected files locally. If your browser does not support folder selection, use the local server command below. Host all of **dist** including **hq** with .flac files served as audio/flac.

High uses 48 kHz, 24-bit stereo FLAC. Offline rendering applies left and right impulse responses to the front, surround and elevated sound sources in the eight-channel masters. The direct signal preserves stereo definition, bass stays centered, and the English and Hindi dialogue stays centered with spatial reflections. Headphones are recommended. This is a fixed binaural perspective, with no head tracking or discrete speaker outputs. The browser mix rate can differ from the file rate and the final device rate.

The original voice model generated 24 kHz mono. Resampling cannot add missing high frequencies. Each narration cue targets −16 LUFS in stereo. The score follows the scene dynamics of the original arrangement. The combined loudness varies with the interactive mix and effects. Float64 mixing precedes triangular dithering to 24-bit PCM. Interactive effects and music ducking remain live in Web Audio.

HRTF credit — Bill Gardner and Keith Martin, MIT Media Laboratory Machine Listening Group, KEMAR normal pinna measurements, copyright 1994 MIT Media Laboratory. Rendered with libmysofa. No measurement files or external libraries are needed for playback.

### Rebuilding the optional FLACs

On Linux, install libmysofa.so.1 with MIT_KEMAR_normal_pinna.sofa. Set KEMAR_SOFA to override the dataset path. The cinema.py commands write intermediate eight-channel FLACs to masters outside dist. To reuse existing multichannel files, skip to binaural.py and supply their folder as its first argument. Use the rendering dependencies, ORIGINS_STUDIO directory and model files described under Edit and publish. Run these from the project root. The first two commands populate cached takes while preserving the original MP3s. The remaining commands build and check the lossless assets. To render a subset, append a zero-based start and exclusive end to a cinema.py command.

    python score-tools/narrate.py --takes-only
    python score-tools/hindi.py
    python score-tools/cinema.py score
    python score-tools/cinema.py en
    python score-tools/cinema.py hi
    python score-tools/binaural.py
    python score-tools/verify_cinema.py
    node check.cjs
    python package.py

## Watch or explore

Extract the ZIP into a fresh folder. Open **dist/index.html** in a recent browser. Keep the files together. All images, audio, scripts, fonts and rendering tools needed by the site are included. No account, key, backend, installation or network connection is required for playback. Optional reading links open external sites.

Choose **Play film** for the original score and English narration. To change languages, open the waveform beside **Chapters**. Select **English** or **हिन्दी** under Narration. Under Subtitles, select **Off**, **English** or **हिन्दी** independently. The **CC** button toggles your last subtitle choice. The **Tt** button controls the scene titles and summaries separately. You can turn both text layers on, either one, or neither. By default, English narration and story text are on and subtitles are off.

Each recording has its own cue timings. In film mode subtitles work even with narration muted. When exploring with narration enabled, let the camera settle to hear a scene and follow its words. The Field notes show the transcript in your chosen audio language. The chapter names, summaries, reference text and menus remain in English.

The four WebVTT files under **dist/subtitles** are for linear playback. For example, **hi-audio.en.vtt** contains English text aligned with the Hindi dub. The website uses the same timing data in JavaScript so it also works directly from disk.

Open the waveform beside Chapters to select **Music**, **Narration**, both or neither. The slider sets the music and effects level. The mixer lowers them by about 13 dB during speech, then brings them back up. The narrator is a synthetic voice generated locally, with no impersonation of a particular person. The written scene summaries summarize the science. The scripts are in **score-tools/narrate.py** and **score-tools/hindi.py**.

Pausing freezes narration, music and effects together. Scrolling or dragging the scene during playback pauses the film. You can move the playhead or change audio while paused. Choose Play to resume from the selected position. With subtitles enabled, the chapter summary and Field notes return on pause. Manual exploration starts silently until you enable sound or play the film. When you scroll with narration enabled, pause on a scene to hear its line. Drag across the visible subject to change the view. On a phone, swipe sideways to rotate and vertically to scroll. **Explore 3D** opens an unobstructed camera view where you can drag on both axes, zoom with the buttons or mouse wheel and reset the framing. **Back to film** returns to your place. You can also use the arrow keys, +, −, R and Escape while exploring.

**Explore scene** appears in the prologue, in photographic scenes and on the simpler software rendering path. On WebGL 2 devices, try opening scene 8, turning the spiral galaxy edge-on and looking through the dust. Then try scenes 15, 18 and 20. The animated Cambrian swimmer is exclusive to the WebGL version. Tap or move the pointer to bring back hidden controls.

Use **Chapters** to jump directly to a scene. **Field notes** explain the science and identify source photographs. In scene 27, choose **Explore lens**. Drag to move the background galaxy across the line of sight and change the relative mass to see the light split into arcs. Set the mass to zero to see the original galaxy.

| Key or control | Action |
| --- | --- |
| Space | Play or pause with the page focused |
| Left and right arrows, Page Up and Page Down | Move to the previous or next scene |
| Home and End | Jump to the title or closing shot |
| M, C, T, F | Toggle all sound, subtitles, story text or fullscreen, where supported |
| Esc | Close a dialog or exit fullscreen |
| Timeline | Drag to scrub, or use arrow keys when focused |

The film follows the device’s reduced motion preference. You can change it from Chapters. Reduced motion uses discrete compositions and disables idle movement. A browser with Canvas 2D is required. For full 3D, use WebGL 2. The journey automatically switches to software projection and photographs when the graphics context is unavailable.

## Seven acts

| Time | Title | Camera and story |
| --- | --- | --- |
| 00:00 | Opening | Light bends around a black hole. Its shadow fills the frame before the story rewinds to the earliest light. |
| 00:06 | The first light | A rush of plasma cools into nuclei and the universe becomes transparent. |
| 00:54 | The age of stars | The camera follows gravity through filaments of matter and into a spiral galaxy. |
| 01:42 | A stellar inheritance | A star opens in cross section, collapses and scatters material into a stellar nursery. |
| 02:30 | Building a world | Dust settles into a disc. A young Sun illuminates collisions that shape Earth and the Moon. |
| 03:18 | The living sea | The camera dives through the rain toward a dividing cell, oxygen-producing microbes and the Cambrian sea. |
| 04:06 | Survival | A Jurassic forest gives way to the asteroid impact and a small mammal emerging from shelter. |
| 04:54 | Witnesses | A trail of footprints leads to a stargazer, a gravitational lens and the lights of Earth. |

The clock is film time. Events overlap in nature and the sequence compresses time, distance and scale. The earliest scenes are artistic reconstructions. The prologue nebula, ocean, reef, forest, dinosaurs, mammal, footprints and observer are original AI-generated illustrations. Astronomical observations have their own credits in PHOTO-CREDITS.md and SOURCES.md. Sources for the science are linked from each scene and listed in dist/film/story.js. The astronomical image providers do not sponsor this project.

## Edit and publish

The files in dist are ready for a static host. Copy the contents to the web root or a subdirectory. All runtime asset paths are relative. You may update the social preview image URL in index.html for your own domain.

To serve a preview locally, run the following command in the extracted Origins folder and open http://localhost:8000/.

    python -m http.server 8000 --directory dist --bind 127.0.0.1

- **dist/film/director.js** controls playback, native scrolling, audio cues, captions, timeline and dialogs. One timeline unit represents 12 seconds. The prologue begins at 0, scene centers are integers 1 to 28 and the closing frame is at 28.85.
- **dist/film/space.js** manages the Three.js camera, graphics context, quality and shader preparation. **dawn.js**, **stellar.js**, **orbits.js**, **tide.js** and **home.js** are the five WebGL sequences. They handle the early universe, star interior, planetary collisions, early life and final approach to Earth.
- **dist/film/lens.js** constructs the prologue from a procedural light field and orbiting particles. The shape approximates gravitational lensing for the title shot. It has no physical connection to the Big Bang. **volume.js** projects three-dimensional point clouds into the software view.
- **dist/film/scenes.js**, **cosmos.js** and **solar.js** combine perspective projections, procedural textures, lighting, particle simulations and photographic layers on a responsive canvas.
- **dist/film/story.js** contains the scene titles, captions, field notes and sources. **screen.css** defines the typography, motion and phone layouts.
- **dist/film/score.js** decodes adjacent movements from **score-bank.js** and mixes them with Web Audio cues. **foley.js** synthesizes movement, fracture, wind, water and a bowed tone that follows the orbit controls. These sounds interpret the scenes artistically. The original stereo score and mono voice recordings are already rendered. **dialogue.js** follows the film clock across camera cuts and schedules spoken phrases from **voice-bank.js** independently of the score. The voice, instruments and effects use one audio clock.
- **score-tools/compose.py** renders the music. For an optional rebuild use Python 3.12, NumPy, SciPy, soundfile and FFmpeg with libmp3lame. The first run downloads the individual CC0 recordings listed in **score-tools/samples.json**, checks their hashes and caches them in a samples directory. Set ORIGINS_STUDIO to use a different cache directory.
- **score-tools/narrate.py** renders the voice. For optional resynthesis install kokoro-onnx 0.6.1, onnxruntime, NumPy, SciPy, soundfile and pyloudnorm. From the [model releases](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0) save kokoro-v1.0.onnx as full.onnx and voices-v1.0.bin as voices.bin in your ORIGINS_STUDIO working directory. Run the script from that directory or set the environment variable. To regenerate an edited phrase remove the corresponding cached takeNN-0.wav or takeNN-1.wav first. Use --mix-only to master existing 24 kHz mono phrase recordings with FFmpeg.
- **dist/film/epochs.js** draws the impact and the changing gravitational lens. The lens is an interactive illustration of a point mass. Its angles and distances are scaled for visibility.
- **dist/assets**, **dist/film** and **dist/vendor** include images, local fonts and Three.js. Third-party license notices are in dist/vendor.

Optional score rendering, tests and export each run independently from the project root.

    python score-tools/compose.py
    python score-tools/narrate.py
    node check.cjs
    python package.py

The checks use Node.js without npm dependencies. They validate local references, music and narration headers, cue timing, playback, 3D geometry and lens controls. Export writes dist/Origins.zip. The ZIP embeds local copies of the six GPU maps in index.html for file URL compatibility without duplicating their data. To edit the textures as individual JPEG files, run `python package.py --extract-maps` from the extracted project folder.

## Direction and typography

The film opens with letters settling into alignment. The first spoken line asks you to breathe. The last image pulls away from Earth and the closing line returns to that breath. The black hole is the prologue image, separate from the first cosmological event.

Each act has a four-star drawing. The star with the ring marks the current scene, and its position repeats in the Field notes. These seven drawings are an index, not astronomical charts. At 03:24, look for the first star of Act V above the early oceans. At 04:24, the second star of Act VI sits above the Jurassic canopy.

### How the lettering moves

The clock in **dist/film/director.js** supplies a position to **dist/film/titles.js**. Each title has an entrance, a reading interval and a departure. The opening scene of each act gets a longer entrance. In a typical twelve-second shot, the star drawing starts first, the words follow, and the explanation settles after about two seconds. The image keeps moving while the type holds. In manual mode a short rest resolves partial titles so you can stop near a cut. Reduced motion presents a complete layout.

| Act | Direction |
| --- | --- |
| I · The first light | Words expand toward the viewer from a compressed starting point. |
| II · The age of stars | The title comes into focus as the star ignites. |
| III · A stellar inheritance | Words drift laterally like the material leaving a star. |
| IV · Building a world | Words converge from opposing directions. |
| V · The living sea | The baseline rises through a mask. |
| VI · Survival | Type lifts into place. The asteroid interrupts that pattern with a faster downward reveal. |
| VII · Witnesses | A change in focus resolves the last titles. The final star returns above the closing line. |

Cinzel identifies the film. Bodoni Moda carries scene titles and the spoken quotation in Field notes. Manrope carries explanations. IBM Plex Mono separates dates, acts and navigation from prose. Short landscape screens use inline titles to leave room for the image and transport. The main captions are summaries. Open Field notes for the spoken passage, the scientific explanation and attribution.

### Design references

- [Jeremy McDonald on Cosmos](https://jsm.social/cosmos/) explains how a science series can grow from a single visual premise. Origins uses the four-star index to connect its chapters.
- [Imaginary Forces on The Story of Us](https://imaginaryforces.com/project/national-geographics-the-story-of-us) links main titles to graphics within a documentary. Here the chapter mark carries into the notes and credits.
- [Art of the Title on We Are the Giant](https://www.artofthetitle.com/title/we-are-the-giant/) discusses keyframes, editing and music. In Origins the short impact reveal is keyed to a different beat from the long ocean entrance.
- [Sarofsky on Guardians of the Galaxy Vol. 2](https://www.sarofsky.com/work/guardians-of-the-galaxy-vol2) discusses the different design problems of opening and closing credits. Origins leaves time for the final image and gives the viewer control of the reading pace in Credits.
- [DCMP Captioning Key](https://dcmp.org/learn/597-captioning-key---text) and [Netflix subtitle timing guidance](https://partnerhelp.netflixstudios.com/hc/en-us/articles/360051554394-Timed-Text-Style-Guide-Subtitle-Timing-Guidelines) informed the readable case, phrase grouping and checks at shot boundaries. The editorial summaries are not a synchronized subtitle track.
- [W3C technique C39](https://www.w3.org/WAI/WCAG22/Techniques/css/C39) informed the motion preference handling.


## Regenerating the Hindi edition

Use the same model, Python environment and work directory as English. Run the following commands from the extracted project directory, with ORIGINS_STUDIO pointing to the local models and recordings. Regenerate English first if the English script changes. Delete an edited Hindi phrase’s cached hiNN-0.wav or hiNN-1.wav before regenerating it.

    python score-tools/hindi.py
    python score-tools/languages.py
    python score-tools/export_vtt.py
    node check.cjs
    python package.py

The bars in the Hindi script separate recorded phrases. Slashes mark translated thought boundaries. The subtitle builder uses the measured duration of each phrase and estimates interior cuts from the text and the waveform. Timings are at phrase level. BEATS in score-tools/narrate.py sets the dramatic rests and phrase lengths for each language in seconds. The score has separate gain curves for the narrated film so the shore and other effects can emerge without bringing up the whole orchestra. The supernova and asteroid hits land inside two-second narration breaks. Music-only playback keeps its original orchestral dynamics.
