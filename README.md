# PiP — Personal Productivity Calendar

A clean, minimal day-by-day task manager for Windows, with real-time cloud sync so your calendar follows you to your phone too.

---

## Why PiP?

Most calendar and task apps are bloated, subscription-locked, or just not enjoyable to use. PiP keeps it simple — one screen, every day laid out in front of you, tasks right where you expect them. It works fully offline on your PC, and if you want your data on your phone too, just sign in and it syncs automatically.

---

## Features

- **Day-by-day task layout** — every day gets its own row, tasks sit side by side
- **Up to 20 tasks per day** — each with a title, description, and priority level
- **Priority levels** — High, Medium, and Low with colour-coded visual indicators
- **Done / undone states** — tick a task to mark it done; it fades out with a strikethrough
- **Circular progress ring** — each day shows a live ring tracking how many tasks you've completed
- **Copy & paste tasks** — copy any task and paste it to another day in one click
- **Jump to Today** — a floating button appears whenever today scrolls off screen
- **Year navigation** — jump to any year from the bottom of the page
- **Real-time cloud sync** — sign in and your tasks sync instantly across PC and phone
- **Mobile web version** — open the Vercel URL on your phone and sign in with the same account
- **Start on Boot** — optional setting to launch PiP automatically when Windows starts
- **Offline first** — works fully without internet; syncs when you're back online
- **Custom frameless window** — clean design with custom title bar controls (no native chrome)
- **Sidebar** — settings panel for preferences, cloud backup, and exiting the app

---

## Installation (Windows)

1. Go to the [Releases](../../releases) section of this repository
2. Download the latest `PiP-Setup.exe` file
3. Double-click it — the app installs and opens automatically
4. That's it. No extra steps needed.

> The app saves your data locally so it works straight away without signing in. Sign in only if you want cloud sync across devices.

## Mobile (iPhone & Android)

No app store needed. PiP runs as a web app in your phone's browser.

1. On your PC, sign in to PiP through the sidebar so your data is in the cloud
2. Open your phone's browser and go to the PiP web app: **https://my-calender-app-indol.vercel.app**
3. Sign in with the same account
4. **Add to Home Screen** so it feels like a real app:
   - **iPhone (Safari)** — tap the Share button → scroll down → tap **Add to Home Screen** → tap Add
   - **Android (Chrome)** — tap the three dots menu → tap **Add to Home screen** → tap Add
5. Open it from your home screen — your full calendar is there, synced with your PC

> Any task you add or complete on your phone will appear on your PC the next time you open PiP, and vice versa.

---

## How to Use

### Adding a Task
1. Find the day you want
2. Click the orange **Add Task** button at the end of that day's row
3. Fill in the title, an optional description, and choose a priority
4. Hit **Add task** — done

### Managing Tasks
| Action | How |
|--------|-----|
| Mark done | Click the ✓ checkmark button on the task |
| Edit | Click the ✏️ pencil icon |
| Delete | Click the 🗑️ trash icon (asks for confirmation) |
| Copy / Paste | Use the Copy / Paste buttons inside the Add or Edit modal |

### Getting Around
- **Sidebar** — click the ☰ icon (top left) to open settings
- **Today button** — appears when today is off screen; click it to jump back
- **Year selector** — scroll to the bottom to switch years

### Cloud Sync
1. Open the sidebar → **Sign Up** with your email and password
2. Your existing tasks upload to the cloud automatically on first sign-in
3. Open the web app on your phone → **Sign In** with the same account
4. Any change on one device appears on the other instantly

---

## How It Works

- **Desktop** — Built on Electron. Tasks are saved locally as a JSON file so everything works offline. On sign-in, data is pushed to Firebase Firestore.
- **Cloud** — Firebase handles authentication and stores your data. Security rules ensure only you can read or write your own tasks.
- **Mobile** — The same React app is deployed to Vercel as a web app. Open it in your phone's browser, add it to your home screen, and it behaves like a native app.

---

## Getting Started (Development)

### Prerequisites
- Node.js 18+
- A Firebase project with Authentication (Email/Password) and Firestore enabled

### Setup

```bash
git clone https://github.com/VengeanceGH/my-calender-app.git
cd pip
npm install
```

Create a `.env.local` file in the root folder:

```
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_auth_domain
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_storage_bucket
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

### Run in Development

```bash
npm run start
```

### Build Windows Installer

```bash
npm run dist
```

The `.exe` installer will appear in the `release/` folder.

### Deploy Web Version

```bash
npm run build
vercel --prod
```

Add the same environment variables in your Vercel project settings under **Settings → Environment Variables**, then redeploy.

---

## Built With

| Tool | Purpose |
|------|---------|
| React 18 | UI framework |
| Electron 30 | Windows desktop wrapper |
| Vite 5 | Build tool and bundler |
| Firebase Auth | User authentication |
| Firebase Firestore | Cloud data storage and sync |
| Vercel | Web app hosting |
| electron-builder | Windows NSIS installer packaging |
| Tabler Icons | Icon set |
| Google Fonts (Syne + Inter) | Typography |
| Claude Code | AI-assisted development |

---

## Open Source

Liked what you see? Fork it, improve it, make it yours. Some ideas to take it further:

- Dark mode
- Recurring tasks
- Drag-and-drop to rearrange tasks
- React Native mobile app (instead of the web version)
- Task tags and filtering
- Notifications and reminders

If you build something cool on top of this, I'd love to see it.

---

## License

MIT — free to use, modify, and distribute.
