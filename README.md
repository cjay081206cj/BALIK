# BALIK – Lost and Found Mobile Application

A beginner-friendly React Native + Expo starter project adapted from the structure and learning approach of the "Build an Album Tracker with React" laboratory manual.

## Included in this starter

- Home dashboard with lost/found counts
- Browse and search item reports
- Lost item and found item report form
- My Reports list with Lost/Found filters
- Item details and claim request form
- Shared item state using React Context API
- Local persistence using AsyncStorage
- Reusable components, pages, hooks, services, and theme files

## Requirements

- Node.js LTS (18 or newer; use a currently supported LTS version)
- VS Code
- Expo Go on an Android phone, or an Android emulator
- Internet connection for initial package installation

## Run the project

1. Extract the BALIK folder.
2. Open the BALIK folder in VS Code.
3. Open Terminal > New Terminal.
4. Install dependencies:

   ```bash
   npm install
   ```

5. Start Expo:

   ```bash
   npx expo start
   ```

6. Install Expo Go on your Android phone.
7. Make sure your phone and computer are connected to the same Wi-Fi network.
8. Scan the QR code shown in the terminal using Expo Go.

If Expo reports that a package version does not match the installed SDK, run:

```bash
npx expo install --fix
```

Then restart with:

```bash
npx expo start -c
```

## Main folder responsibilities

- `src/components/`: small reusable UI elements
- `src/pages/`: application screens
- `src/context/`: shared application state
- `src/hooks/`: reusable state and storage logic
- `src/services/`: filtering and business logic
- `src/styles/`: shared colors and theme

## Important scope notes

This is a **front-end prototype**. Reports are stored on the current device using AsyncStorage. They are not synchronized between different phones or users.

The current My Reports screen shows all reports stored locally. Real per-user report ownership requires authentication and a backend user ID.

The item photo field currently accepts an image URL as text. Native gallery/camera upload is not yet implemented.

The claim request is stored locally and is not sent to a real administrator. A production release needs a backend, database, authentication, administrator verification, and secure claim handling.

## Suggested next milestones

1. Test the screens and local persistence.
2. Add image picker support.
3. Add login and registration.
4. Connect a backend and database.
5. Add an administrator dashboard and claim approval.
6. Test on multiple phones.
