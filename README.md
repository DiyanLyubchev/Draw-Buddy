# Draw Buddy

A tablet-friendly drawing lesson app for children. It contains local JSON vector lessons, guided tracing animation, and a simple offline experience.

## Run locally on Windows

Open the project folder (`D:\Work\DrawApp`) in VS Code, then open a **Git Bash** terminal in that folder. Check that Flutter is available:

```bash
flutter --version
```

If that prints a Flutter version, start the app with:

```bash
flutter pub get
flutter run -d chrome
```

The first command refreshes the packages and lockfile after dependency changes. Leave the terminal open while the app runs. Press `q` in the terminal to stop it.

### If Git Bash says `flutter: command not found`

That means Git Bash cannot find the Flutter SDK. The old temporary folder `C:\Users\diyan\AppData\Local\Temp\flutter` is empty on this machine, so adding it to `PATH` will not work.

If Flutter is not installed in another folder, install the stable SDK under your Windows user folder (Git Bash and Git are required):

```bash
mkdir -p "$HOME/development"
git clone --branch stable https://github.com/flutter/flutter.git "$HOME/development/flutter"
export PATH="$HOME/development/flutter/bin:$PATH"
flutter --version
flutter doctor -v
flutter pub get
flutter run -d chrome
```

Keep this Git Bash terminal open while using Flutter. To make the PATH change permanent for new Git Bash terminals, add this line to `~/.bashrc`:

```bash
export PATH="$HOME/development/flutter/bin:$PATH"
```

### If startup still fails

From the project root, run these commands in order and read the first error they print:

```bash
flutter doctor -v
flutter devices
flutter pub get
flutter run -d chrome
```

For a stale or damaged build cache, try:

```bash
flutter clean
flutter pub get
flutter run -d chrome
```

The Chrome run does not need Android SDK configuration. Android SDK setup is only needed to build or run the Android app.

## Notes

- Works without internet access.
- Stores each final preview and its cumulative, ordered drawing steps as JSON under `assets/lessons/<name>/`.
- Designed for tablet-sized screens and child-friendly interaction.
