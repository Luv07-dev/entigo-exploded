# iPhone 18 Pro Max model pipeline

Reference copy of the scripts that built `src/mouse/models/iphone18.js` (scan reader, exterior and interior parts, fit check, packer, renderer). They are not part of the site build and expect the original scan files under `/home/claude/in`, so they will not run from this repo as they are.

The model file carries a screen picture (`textures.screen`) and a planar mapping for the `OLED emissive layer`, which `src/mouse/viewer.js` draws as the lit wallpaper.
