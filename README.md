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

## Use the position in other tools

The app keeps two files up to date with the board it shows:

- `position.fen` holds the FEN on one line, and is empty when there is no board.
- `position.json` holds the FEN with these details:
  - `fen`
  - `turn`: `w` or `b`
  - `orientation`: the side at the bottom of the board on screen, `white` or `black`
  - `lastMove`: `{ "from": "d7", "to": "d5" }`, or `null`
  - `confidence`: how sure the app is of its least certain square, from 0 to 1
  - `reliable`: `false` when the app is unsure of the read
  - `onScreen`: `false` once the board has left the screen
  - `updatedAt`: when the file was written, in ISO 8601

  Every field except `onScreen` and `updatedAt` is `null` when there is no board.

Both files are replaced whole on every change, so a reader never sees a half-written file. They are written to the app's data folder unless you choose another one in Settings, which shows the folder in use.

## Build from source

```bash
npm install
npm start
```

`npm test` runs the tests. `npm run dist` builds the app for your platform into `dist/`.

## License

GPL-3.0-or-later. Board recognition uses [fenshot](https://github.com/scoriiu/fenshot) and the board preview uses [chessground](https://github.com/lichess-org/chessground).
