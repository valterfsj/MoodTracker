# Daypile Mood Tracker

A lightweight, zero-dependency daily mood tracker built for local testing and Home Assistant OS (Raspberry Pi) deployment.

## Features

- **1 to 100% daily scale** with tactile slider, quick presets, and instant numeric readout.
- **AI-first free-text field** with optional structured prompt chips (`Energy:`, `Highlight:`, `Trigger:`, `Sleep:`, `Grateful for:`) and automatic `#hashtag` extraction so notes remain natural and easy to parse later for AI summaries and statistics.
- **Weekly stats** showing real averages, logged days, best/lowest day, delta vs previous week, a 7-day bar chart, notes, and tag counts.
- **Year overview (week pile)** displaying every ISO week of the year stacked as compact Mon–Sun rows tinted by score.
- **JSON export** (`Export JSON`) with normalized `schemaVersion`, `date`, `score`, `note`, `tags`, `wordCount`, `isoYear`, `isoWeek`, `weekday`, and `updatedAt`.

## Run locally

Requires Node.js 18+ (no `npm install` needed).

```powershell
cd D:\Dev\MoodTrackingApp
node server.js
```

Open `http://localhost:8099`. Data is saved atomically to `D:\Dev\MoodTrackingApp\data\entries.json`.

Run the self-check:

```powershell
node test.mjs
```

## Deploy to Home Assistant OS (Raspberry Pi)

1. Install the **Samba share** or **Studio Code Server** add-on in Home Assistant if you haven't already.
2. Copy this folder (`Dockerfile`, `config.yaml`, `run.sh`, `server.js`, and `public/`) to `/addons/daypile_mood_tracker/` on your Pi (skip `data/` unless migrating existing entries).
3. In Home Assistant: **Settings → Add-ons → Add-on Store → (⋮) Check for updates**.
4. Open **Daypile Mood Tracker**, click **Install**, enable **Show in sidebar** if you want quick access, and click **Start**.
5. Home Assistant mounts `/data` persistently across updates and restarts, and exposes the app safely through Ingress (no extra ports required).
