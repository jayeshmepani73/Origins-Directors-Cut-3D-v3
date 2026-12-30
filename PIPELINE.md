# Origins • 3D authoring notes

## Run and rebuild

Use Python 3.8+ for the static launcher. No build is needed to watch. The asset build was developed under Linux x86_64 with Blender 4.3.2, Node 24 and npm. Blender needs its glTF exporter, Cycles CPU and bundled NumPy. The package lock pins JS dependencies. The supplied Linux Basis encoder can be replaced by setting BASISU to a compatible executable. Building a reference takes several minutes on CPU.

```sh
npm ci --ignore-scripts
blender --background --python build_assets.py
npm run pack
npm run build
npm run verify
npm run shaders
python3 start.py
```

The shortcut `npm run assets` performs the Blender, packing and TypeScript steps. Use `SAMPLES=8` for an inexpensive reference render. The packaged reference used 96 samples. The scripts run in the project root. Use a fresh copy to avoid overwriting your existing exports. The decoder binaries are bundled under dist/world and should stay with the matching Three.js version. A warning about a missing Blender Draco library is harmless here because compression happens in Node.

## Scene and shot input

Edit concept.json to change the asset slug, captions, deterministic seed, palette, camera, per-shot travel distance and settling. Provide 5–7 shots. Positions and look targets are WebGL Y-up world units. The default subject spans about 3.3 units along X. Lens angles are vertical degrees. The scroll weight on each shot sets travel to the next shot. The last shot holds at the end. A linger fraction between 0 and 0.4 reserves a hold around a shot. The standalone page uses two centripetal Catmull–Rom splines, angular damping and a separate ambient clock. The film samples a dedicated shorter camera arc on the existing timeline. Its native scroll, audio-driven playback and seek controls retain control of time.

To use another subject, give **source** a project-relative path to a local GLB with the right scale, pivot and baked materials. Choose a unique **subject** filename slug. Use **world** set to **gallery** for a neutral stage with no marine dressing or fin deformation. Reauthor the camera and text, then build in a separate copy and inspect reef.html. Alternatively replace swimmer() in build_assets.py to procedurally author another subject. This is an import and authoring interface. It does not synthesize arbitrary objects from text. The default Blender generation and the documentary integration are designed for the marine story. Custom imports with rigging, unusual materials or high texture counts need their own validation. The CPU renderer is for static mesh assets and these procedural deformations.

## Source guide

| File | Responsibility |
| --- | --- |
| build_assets.py | Parametric shells, segmented claws, fins, tail, recursive colonies, sponge cups, terrain, swimming proxy, UVs, normal maps, Cycles floor AO and reference |
| pipeline/pack.mjs | PBR assembly, embedded KTX2/UASTC textures and mipmaps, Draco, instancing, validation, reference JPEG |
| pipeline/lod.mjs | Decimated geometry for low bandwidth and CPU rendering |
| src/ocean.ts | GLTFLoader, KTX2 and Draco workers, PMREM room, camera, animation, render targets, software alternative |
| src/shaders | Water displacement, overhead refraction approximation, dual caustics, scattering, implicit membrane union, grade and streaks |
| src/study.ts | Lenis on GSAP ticker, ScrollTrigger pin and scrub, accessible controls, clock and motion preference |
| dist/film/space.js | Renderer sharing, environment prefetch, context-loss handling and Explore mode |
| dist/film/scenes.js | Shot selection, model visibility, macro image bypass, light and canopy match |
| dist/film/specimens.js | Molecular, geological and anatomical meshes and generated surface patterns |
| dist/film/software.js | CPU triangle depth and shading for the film and the camera study |
| dist/film/macro.js | Light accents and backup photographic staging |

The assets folder contains the Blender source exports before web packing and the generated PNG and KTX2 maps. Use dist/world/*.glb for web delivery. The .lite.glb models have no high-resolution textures. The six standard models occupy about 7 MB combined. Triangle counts in the manifest count a shared mesh once before instancing. The two colony groups use 81 and 45 placements. The swimming flap wave is evaluated at playback and does not appear when opening the static hero in a generic viewer. The smaller swimmer GLB has a separate transform animation.

## Visual decisions and limits

The scene is underwater, so the camera looks up at waves rather than down into a pool. Lighting uses a procedural environment filtered with PMREM, a directional key, a cool edge, a hemisphere light, floor AO, depth fog and a sampled light column. The Cycles render uses AgX, area lights, volume scattering and a refractive eye coating. The real-time grade uses ACES Filmic. The two renders are different lighting interpretations. Normal, albedo, ORM, height and coat controls are generated from periodic functions. Only the floor AO is baked by Cycles. Organic surfaces are dielectric. No metallic paint, luminous organisms, transparent cards or particle-built subjects were needed.

Shadows use a local PCF soft map. There is no cascaded PCSS implementation, full indirect lightmap, FFT ocean, foreground ripple solver, planar or screen-space reflections, depth-buffer refraction, POM, motion-vector blur or WebGPU path. The wave/light shaders are approximations. The current film is a hybrid. Several late terrestrial shots still depend on illustrations. The 60/30 fps targets require measurement on target devices. Data Saver can request lighter geometry. A failed compressed load retries the lite mesh, then uses primitive geometry. Without WebGL2 the depth rasterizer draws lite meshes. It omits GPU-only material and postprocessing effects. The still is the last fallback in the six-shot preview.

## Quality checks

- npm run verify decodes all GLBs, checks triangle indices and counts, validates glTF and tests each packed texture using Basis Universal. The validator warns about KTX2 MIME recognition and auto-generated tangent space. Texture transcoding is checked separately.
- npm run shaders expands Three.js shader chunks, then compiles and links nine representative programs against Linux Mesa EGL and GLES 3. This needs libEGL.so.1 and libGLESv2.so.2. It does not benchmark a browser.
- Run node pipeline/contact.mjs to create a local developer-only test-contact.html. Open it from the server to sample 57 shots and 56 boundaries. Delete the generated test page before hosting.
- Try #t=26, #t=404, #t=484, #t=510, #t=607 and #t=634 for the water molecule, photosynthetic cell, iron strata, reef, airways and red cells. The displayed time includes the opening.
- The available Chrome preview exposed no WebGL2. Browser review covered CPU rendering, 390 and 1440 pixel compositions, navigation, drag, zoom, transport, the forest transition and deliberate absence of GLBs. Test a physical GPU and mobile hardware before a public rollout.

## Credits and interpretation

The inherited documentary credits are available in the film. The radiodont reconstruction is interpretive. Body shape, swimming motions, color and scene layout are illustrative. References include the [Royal Ontario Museum Burgess Shale account](https://burgess-shale.rom.on.ca/fossils/anomalocaris-canadensis/) and [Paterson et al., Nature, on Cambrian compound eyes](https://www.nature.com/articles/nature10689). Runtime notices are under dist/vendor.
