# Kotoba

A static Japanese audio-learning player. **Bring your own library URL.**

Kotoba contains a player and a filename catalog, not course recordings, booklets, or transcripts. Audio streams directly from the server chosen by each visitor. There is no application backend, account, shared audio library, or upload endpoint.

## Use it

1. Open the app and click **Connect library**.
2. Enter a base URL, such as `http://localhost:3024/` or an HTTPS address for your own media server.
3. Keep the collection folder as `Pimsleur Japanese 1-5`, or change it to match your server.
4. Click **Connect library**. The app checks that Level 1, Lesson 01 is playable, then remembers this source on your device.

For the sample base URL, the first lesson is requested from:

```text
http://localhost:3024/Pimsleur%20Japanese%201-5/Pimsleur%20Japanese%201/Pimsleur%20Japanese%201%20-%20Lesson%2001.mp3
```

If your base URL already points to the collection folder, leave **Collection folder** blank. Base URLs can contain a subpath. Spaces and special characters in filenames are encoded automatically. URLs containing credentials, query strings, or fragments are not accepted.

The app uses the known filenames in `src/catalog.json`; it does not scrape directory listings. A successful connection check confirms the first lesson, not the presence of every file. Missing tracks fail when selected.

## Expected layout

```text
Pimsleur Japanese 1-5/
  Owner's Manual.pdf
  Pimsleur Japanese 1/
    Pimsleur Japanese 1 - Lesson 01.mp3
    ...
    Pimsleur Japanese 1 - Lesson 30.mp3
    Reading lessons/
      Pimsleur Japanese 1 - Reading 01.mp3
      ...
      Pimsleur Japanese 1 - Reading 30.mp3
      Pimsleur Japanese 1 - Reading.pdf
  Pimsleur Japanese 2/  (same naming pattern as Level 1)
  Pimsleur Japanese 3/  (same naming pattern as Level 1)
  Pimsleur Japanese 4/  (30 lessons, 20 reading tracks, reading PDF)
  Pimsleur Japanese 5/
    Pimsleur Japanese 5 - Lesson01.mp3
    ...
    Pimsleur Japanese 5 - Lesson30.mp3
    Reading lessons/
      Pimsleur Japanese 5 - Readings.mp3
  User Guide/
    User Guide 01 - User Guide.mp3
    User Guide 02 - How to Use the Program.mp3
    ...
```

The exact 276 expected paths are in `src/catalog.json`. Level 5 omits the space after `Lesson` and has one combined reading track. There is no reading PDF for Level 5 in this layout.

## Serve your collection locally

Python 3.10+ is sufficient; no packages need installing. Download `public/serve-library.py` (also linked inside the app), then run:

```sh
python3 serve-library.py --root "/path/to/Pimsleur Japanese 1-5"
```

Enter `http://localhost:3024/` in Kotoba. The server mounts the collection at `/Pimsleur Japanese 1-5/` and supports HTTP byte ranges for seeking. Keep the terminal open while listening; Ctrl+C stops the server.

The default is loopback-only: files are available on the same computer. The server exposes only MP3s and PDFs beneath the selected collection folder, rejects path traversal and external symlink targets, and does not provide directory listings. CORS permits `https://p3e.github.io` and local development by default. For a fork or custom domain, pass `--origin https://YOUR-USERNAME.github.io` (the origin has no repository path).

### Phones and browser permissions

`localhost` means **the device running the browser**. On a phone, it does not refer to your computer. A phone needs its own local server or a reachable address for a server elsewhere.

Browsers can prompt for local-network/loopback access. Grant that permission only for a library server you intend to connect. HTTPS Pages can connect to loopback in supporting browsers, but policies vary; insecure HTTP LAN addresses can be blocked. A trusted HTTPS media endpoint is the most portable option for access from other devices. Do not disable browser security protections.

For intentional use on a trusted LAN, the helper supports `--host 0.0.0.0`. This exposes the collection to devices that can reach its port, without authentication. CORS is not authentication. Do not port-forward this helper onto the public internet. For remote personal access, use a server with appropriate authentication and HTTPS. This helper does not create a tunnel, public share, or firewall exception.

## Features and data

- Five levels of audio lessons, reading practice, and links to your own PDF booklets.
- Resume playback, completion tracking, and timestamped notes/bookmarks.
- Speed, repeat, sleep timer, automatic next track, focus mode, and supported lock-screen controls.
- Responsive desktop/mobile interface.

The source URL and progress are stored in this browser's local storage. They are **not synced across devices**. Clearing browser data removes them. The app does not upload recordings, proxy audio through GitHub, or send the source URL to an application server. Google Fonts is used for typography; the browser contacts that service and GitHub for app assets, and your chosen server for media. Browsers may cache streamed media normally.

Only connect material you are entitled to use. Kotoba is an independent player and is not affiliated with or endorsed by Pimsleur. No recordings or booklets are distributed with this repository.

## Develop

Use Node.js 24+ and Python 3.10+ for the tests.

```sh
npm ci
npm run dev
npm test
npm run build
```

The build is a static `dist/` directory with relative asset paths, so it works at `/kotoba/` and under other repository names. There are no server routes or credentials to deploy.

## GitHub Pages

For `p3e/kotoba`, the expected site address is `https://p3e.github.io/kotoba/`.

1. In the repository, open **Settings → Pages**.
2. Under **Build and deployment**, select **GitHub Actions** as the source.
3. Open **Actions → Deploy GitHub Pages → Run workflow** if the first push ran before Pages was enabled.

The included workflow tests the code, builds the app, and deploys `dist/` on pushes to `main`. It never includes audio or PDFs. Forks use the same workflow; their owner must enable Pages in their fork.
