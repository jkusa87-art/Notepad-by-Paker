#!/usr/bin/env bash
# Emulator: nowa notatka z przypomnieniem „za godzinę”, program zamknięty, zegar o godzinę do przodu – ma przyjść powiadomienie.
set -euo pipefail
P=io.github.jkusa87art.notepad
adb root; sleep 3; adb wait-for-device
adb shell settings put global auto_time 0
adb shell am force-stop $P; adb shell am start -W -n $P/.MainActivity
tap() { # tekst przycisku na ekranie
  for _ in $(seq 1 25); do
    adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1 || true; adb pull /sdcard/u.xml u.xml >/dev/null 2>&1 || true
    if pos=$(python3 - "$1" <<'PY'
import re,sys
t=open('u.xml',encoding='utf-8').read()
for n in re.findall(r'<node [^>]*>',t):
    if any(re.search(k+r'="[^"]*'+re.escape(sys.argv[1])+'[^"]*"',n) for k in('text','content-desc','hint')):
        a,b,c,d=map(int,re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',n).groups()); print((a+c)//2,(b+d)//2); break
else: sys.exit(1)
PY
    ); then adb shell input tap $pos; sleep 1; return 0; fi
    sleep 1
  done
  echo "Brak na ekranie: $1"; cat u.xml; adb logcat -d -s chromium:* AndroidRuntime:* | tail -40; exit 1
}
adb shell settings put secure show_ime_with_hard_keyboard 0
tap "New note"; sleep 1; adb shell input text Doctor; sleep 1
tap "In an hour"; sleep 2
adb shell am start -W -a android.intent.action.MAIN -c android.intent.category.HOME >/dev/null; sleep 2
adb shell dumpsys alarm | grep -q "$P" || { echo "Brak alarmu"; exit 1; }
now=$(adb shell date +%s | tr -d '\r'); adb shell "date @$((now + 3700)) set" >/dev/null || adb shell "date -s @$((now + 3700))"
for _ in $(seq 1 30); do adb shell dumpsys notification --noredact | grep -q "Doctor" && { echo "Powiadomienie: OK"; ok=1; break; }; sleep 2; done
[ "${ok:-}" = 1 ] || { adb shell dumpsys alarm | grep -A5 "$P" | head -40; adb logcat -d | grep -iE "$P|AndroidRuntime" | tail -40; exit 1; }
