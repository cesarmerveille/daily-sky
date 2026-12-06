# Daily Sky

A phone app (PWA) that calculates a daily reading from astrology transits, Human Design gates and channels, numerology, BaZi (Four Pillars) and the I Ching, for any date.

- Everything is calculated in the browser. Birth data is typed in once and kept in the phone's local storage. It is never sent anywhere and is not in this repository.
- Planet positions come from [Astronomy Engine](https://github.com/cosinekitty/astronomy) (MIT licence), within about 0.01° of the Swiss Ephemeris. True node uses Meeus' series. Houses are Placidus.
- Works offline after the first visit. Install with Share → Add to Home Screen (iPhone) or the browser menu → Install app (Android).

Interpretations are traditional keywords. None of these systems has shown predictive power in controlled tests.

## Updates and devices

- The app checks for a new version each time it opens or comes back to the screen. A new version takes over on the next launch, or shows a Refresh button if you are reading. The version and a 4-letter check code of your birth data show at the bottom of the page.
- Each device (and on iPhone, the home-screen app separately from Safari) keeps its own birth data. Settings → "Same results on phone and computer" copies a code on one device and loads it on the other. Same check code = same results.
- Releasing: bump `VERSION` in `sw.js` and `app.js` and `?v=` in `index.html` together.
