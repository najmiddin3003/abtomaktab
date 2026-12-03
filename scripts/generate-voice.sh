#!/usr/bin/env bash
# O'zbekcha ovozli xabarlarni espeak-ng (ochiq manbali nutq sintezatori) yordamida yaratadi.
# Talab: espeak-ng va ffmpeg (Debian/Ubuntu: apt-get install -y espeak-ng ffmpeg).
# Fayllar public/audio/uz/ ga yoziladi. Professional diktor yozuvlari bilan almashtirish mumkin
# (fayl nomlarini saqlagan holda).
set -euo pipefail
OUT="$(dirname "$0")/../public/audio/uz"
mkdir -p "$OUT"
declare -A T=(
  ["exam-start"]="Imtihon boshlandi"
  ["exercise-done"]="Mashq yakunlandi"
  ["error"]="Xatolik qayd etildi"
  ["exam-end"]="Imtihon yakunlandi"
  ["passed"]="Tabriklaymiz, imtihondan muvaffaqiyatli o'tdingiz"
)
for k in "${!T[@]}"; do
  espeak-ng -v uz -s 150 -p 45 -w "/tmp/ae-$k.wav" "${T[$k]}"
  ffmpeg -loglevel error -y -i "/tmp/ae-$k.wav" -af "highpass=f=80,lowpass=f=7000,loudnorm" -ar 22050 -ac 1 -b:a 64k "$OUT/$k.mp3"
  rm -f "/tmp/ae-$k.wav"
  echo "✓ $OUT/$k.mp3"
done
