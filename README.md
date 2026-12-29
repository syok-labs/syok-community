# Syok Community

The web page where people look at shared 3D work and make it their own. It is plain HTML, CSS and JavaScript: no build step and no framework. It is served at `/syok-community/`.

## Run it on your computer

You need Node 20 or newer.

```
node test/fake-server.mjs
```

Then open http://localhost:4173/syok-community/ . The fake server has made-up sample work only.

Add one of these to the address to try a state: `?state=open`, `?state=closed`, `?state=founder`, `?state=empty`, `?state=error`. Add `?signed=1` to pretend to be signed in (`?signed=0` to stop). `STATE=closed node test/fake-server.mjs` sets the starting state.

## Test it

```
node --test
```

## Put it online

Serve the folder `site/` at `/syok-community/`. Every address under `/syok-community/` that is not a file must show `index.html`, because pages such as `/syok-community/<maker>/<work>` have real addresses.

The server address is set in one place, `site/js/config.js`. It can be changed only when the page runs on localhost.

Two files are used when the site has them, and the page works without them: `/syok-header.js` (the top bar every Syok tool shares) and `/syok-3d-studio/bridge.js` (the sign-in).

## Licences

This code is MIT, see [LICENSE](LICENSE). It includes three.js (MIT, `site/vendor/three/LICENSE`) and the Inter and Lora fonts (SIL Open Font License, `site/fonts/`).
