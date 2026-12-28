# Golden Dragon web asset pack

Curated 65 existing image files for a plain HTML/CSS/JS Golden Dragon experience (no Unity dependency). Open index.html locally or serve this folder on Vercel to browse and save individual originals. No new art was generated or visually retouched.

- `characters/`: Hero character source PNGs (13 files)
- `symbols/`: Game-ready single-frame sprites (19 files)
- `glow/`: Glowing creature variants (11 files)
- `animations/`: Animation sheets (12 files)
- `environment/`: Temple and world backgrounds (5 files)
- `branding/`: Brand artwork (5 files)

Use symbols for reel icons or small UI; characters for larger feature art; glow for variants; animations for 4x4 sprite sheets (see source-manifest.json); environment and branding for the cabinet and lobby. Files are byte-for-byte copies with SHA and source path in manifest.json. Source manifest for animations covers the wider original roster. No third-party reference sheets included. Existing art audit describes provisional work; production rights/clearance and visual quality review remain required.

This folder is static and self-contained. It does not change the existing game, Unity files, backend or Vercel configuration.
