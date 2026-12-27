# Draw Buddy

A tablet-friendly drawing lesson app for children. It contains local JSON vector lessons, guided tracing animation, and a simple offline experience.

## Run locally

From the project root, run:

```bash
flutter pub get && flutter run -d chrome

```

If you prefer to run the steps separately:

```bash
flutter pub get
flutter run -d chrome

```

## Notes

- Works without internet access.
- Stores each final preview and its cumulative, ordered drawing steps as JSON under `assets/lessons/<name>/`.
- Designed for tablet-sized screens and child-friendly interaction.
