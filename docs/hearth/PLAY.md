# Start at the workbench

From this branch, use Node 24 and run the following commands in the repository root.

```sh
npm ci
npm run build
npm run hearth
```

Open [Small Hours](http://127.0.0.1:4343/) in a desktop browser with WebGL 2. The generated **Small-Hours.html** also contains all solo assets and needs no relay. Open the title with a key or click. As usual, click the game to capture the pointer if needed. Escape brings up the original slats.

* Turn with the mouse. Walk with WASD or the arrow keys. The den has a rug, bed, speaking line, tally board, brass hatch and circular setting below a faded drawing. Nothing hunts you here.
* Face the little house straight ahead and press E to leave. The house works on its own. The other two models need the matching Adventures snapshot. See [the combined checkout instructions](INTEGRATION.md).
* In the house keep the familiar controls. Shift runs, Space keeps you low. E takes, holding E lets go of the sack, a click throws, Tab inspects food and 1 or 2 use belt items. Move quietly. A metal find can give you away.
* For a small first trip, go through the hole in the wall and skirt right onto the kitchen floor. Look down for a curl of wax tied to a piece of red thread. Stand near it and tap E. Keep the sack with you. Take food home too, if you can.
* Retrace the path into the wall. Look at the bedroom candle from close by and hold E. A successful outing adds finds to your lining. Nothing sells by itself. If you lose the night, your unprotected finds go with it. Previously stored goods, coins and gear stay safe.
* Use [the original game](http://127.0.0.1:4343/?classic) to bypass the workbench entirely.

## Repeatable checks

```sh
npm run test:hearth
node scripts/hearth-pressure.mjs
```

For the browser test, also install Python Playwright with Chromium. Start the local relay in another terminal after building. The script starts fresh browser storage and requires a loopback URL. If Playwright manages the browser, omit the browser argument.

```sh
python3 test/hearth/browser.py --browser /usr/bin/chromium
```

The test opens the generated HTML through the server. It enters with the keyboard, disconnects the network after the initial page load, walks out and back, and checks both records. It uses the existing manual game clock, precise look angles and real keyboard inputs. Supply `--out /tmp/hearth-views` for optional pictures. The software WebGL driver is suitable for checking rendering and state, not physical GPU timing.
