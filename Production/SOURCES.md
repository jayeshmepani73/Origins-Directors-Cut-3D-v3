# Origins sources

See PHOTO-CREDITS.md for astronomical observations. The science sources are linked in dist/film/story.js and available through Field notes in each scene. The Late Jurassic sauropods, small mammal and East African footprints are AI-generated illustrations. The footprints are inspired by Laetoli and do not record an actual fossil trail. The impact and idealized gravitational lens are rendered programmatically.

## Additional assets

- The star field is an AI-generated illustration.
- [Three.js r160](https://github.com/mrdoob/three.js/tree/r160) is bundled under the MIT license. The classic script build supports offline use.
- [Bodoni Moda](https://fontsource.org/fonts/bodoni-moda), [Manrope](https://fontsource.org/fonts/manrope) and [IBM Plex Mono](https://fontsource.org/fonts/ibm-plex-mono) are local Latin WOFF2 subsets from Fontsource with their individual license notices in dist/vendor.

## Origins audio

The score was written for this film. The strings, French horn, trombone, bass drum and large mallet drum use [Versilian Studios Chamber Orchestra 2 Community Edition](https://github.com/sgossner/VSCO-2-CE), released under CC0. The instrument list and file hashes are in score-tools/samples.json. Keyboard, choir, sub-bass and sound design are synthesized. The score uses 29 overlapping stereo movements.

The English and Hindi voices are synthetic, rendered with [Kokoro 82M](https://huggingface.co/hexgrad/Kokoro-82M) via [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx). The Hindi adaptation uses the hm_omega and hm_psi voice styles. The English speaker blends the am_onyx, am_michael and am_fenrir styles. Only rendered lines are included. Neither model weights nor a voice service are required for playback.

Hindi lettering uses Noto Sans Devanagari by Google under the SIL Open Font License 1.1. The font and license are bundled in dist/assets.
