# Coop Log

Android app for a laying flock: feeding and water times, eggs and laying rate per day, feed stock, costs and sales, with reminders. Records stay on the phone.

- Laying rate = eggs picked up ÷ hens that day.
- `app/src/main/assets/logic.js` holds all the arithmetic, `app.js` the screens.
- Test: `python3 test/ui.py`
- Every push to `main` builds the APK and publishes it at `releases/latest/download/coop-log.apk`.
