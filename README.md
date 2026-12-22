# THE FINALS — 3D Contestant Showroom & Skin Builder

A local 3D contestant skin builder and broadcast showroom for **THE FINALS** that extracts cosmetic meshes directly from your local Steam game files (`Discovery/Content/Paks`) and lets you mix, match, and photograph your dream contestant in Three.js — without launching the game.

> **Asset Policy:** This repository contains **only** application and extraction code. No copyrighted meshes, textures, or icons from Embark Studios AB are committed or distributed here. Extracted assets stay strictly local in `web/public/extracted/` (gitignored).

---

## Architecture

1. **`extractor/` (C# / .NET 10 + `CUE4Parse`)**
   - Uses `CUE4Parse` (`EGame.GAME_TheFinals`) and `CUE4Parse-Conversion` to mount your local Steam `.utoc`/`.ucas`/`.pak` archives.
   - Auto-detects Steam libraries (`libraryfolders.vdf`), filters out weapons/gadgets/maps, classifies all 15 contestant cosmetic slots (`face`, `hair`, `facial_hair`, `body_paint`, `headwear`, `facewear`, `eyewear`, `upper_body`, `lower_body`, `hands`, `feet`, `upper_back`, `lower_back`, `crossbody`, `nails`), and exports `.glb` meshes + `.png` icons + `catalog.json`.
2. **`web/` (React + TypeScript + Three.js)**
   - **3D Broadcast Showroom:** Curved LED cyclorama wall, illuminated dual-tier turntable pedestal, architectural LED columns, overhead studio softbox truss, and 4 stage lighting presets (*Arena*, *Monaco*, *Vegas*, *Studio*).
   - **Full-Screen Showroom Mode:** Hide the wardrobe dock to admire and orbit your contestant on the full stage.
   - **Modular Wardrobe:** Switch between **Light**, **Medium**, and **Heavy** body types, face presets, and all 15 cosmetic slots with search, rarity, and sponsor filters.
   - **Locker & Loadout Codes:** Save named builds locally, randomize outfits, and share/import compact `FINALS1:...` loadout codes.
   - **Photo Studio:** Camera presets (*Full*, *Head*, *Back*, *Hero*), turntable spin, studio PNG export, and transparent background PNG cutout export.
   - **Instant Preview + Drag-and-Drop:** Works out of the box with a built-in articulated 3D preview rig, automatically loads `web/public/extracted/catalog.json` once extracted, and supports dropping local `.glb` files or an extracted folder straight into the browser.

---

## Quick Start

### 1. Run the 3D Showroom Web App
```bash
cd web
npm install
npm run dev
```
Open the local URL printed by Vite (typically `http://localhost:5173`).

### 2. Extract Real Assets From Your Steam Install
Requires [.NET 10 SDK](https://dotnet.microsoft.com/) and a local Steam installation of **THE FINALS** (plus a `.usmap` mappings file for the current season build from the FModel Discord `#the-finals` thread if properties require mappings).

```bash
cd extractor

# Check your Steam install and count discoverable cosmetics
dotnet run -- doctor

# Export a small test batch first (e.g. 50 cosmetics)
dotnet run -- extract --mappings path/to/the_finals.usmap --limit 50 --out ../web/public/extracted

# Or extract all contestant cosmetics
dotnet run -- extract --mappings path/to/the_finals.usmap --out ../web/public/extracted
```

Reload the web app — it automatically detects `web/public/extracted/catalog.json` and switches from the preview rig to your extracted `.glb` game meshes. You can also click **Game Files** in the top bar to load any extracted folder or drag-and-drop `.glb` files directly onto the 3D showroom.
