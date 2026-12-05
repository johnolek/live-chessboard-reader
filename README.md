# Live Chessboard Reader

A floating panel that reads the chessboards on your screen and shows each position as a FEN you can copy.

## Download

Get the latest build from [Releases](../../releases).

- macOS: the app is not signed by Apple. To open it the first time, go to System Settings > Privacy & Security and click Open Anyway. Allow Screen Recording when macOS asks.
- Windows and Linux: the builds are untested.

## Use

- The panel reads the screen it sits on twice a second and shows a card for each board, up to three.
- Copy FEN copies the position. Flip turns the board around. The turn button switches who is to move.
- Pause stops reading the screen. Cmd+Alt+F (Ctrl+Alt+F on Windows and Linux) reads it once.

## Build from source

```bash
npm install
npm start
```

`npm test` runs the tests. `npm run dist` builds the app for your platform into `dist/`.

## License

GPL-3.0-or-later. Board recognition uses [fenshot](https://github.com/scoriiu/fenshot) and the board preview uses [chessground](https://github.com/lichess-org/chessground).
