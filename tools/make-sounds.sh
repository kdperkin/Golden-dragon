#!/bin/bash
# Web copies of the CashWorld (Unity) sounds. Trimmed to start at once and levelled to one loudness.
#   tools/make-sounds.sh /path/to/Cashworld-Fishtables/unity-3d/Assets
set -e
A="$1"; R="$A/Resources/Audio"; O="$(dirname "$0")/../assets/audio"; mkdir -p "$O/fx" "$O/voice" "$O/music"
# name  source  seconds  loudest-peak(dB)
fx() { local s="$R/$2.mp3" f; f=$(awk "BEGIN{print ($3>.5)?.25:.08}")
  local cut="silenceremove=start_periods=1:start_threshold=-45dB,atrim=0:$3,asetpts=N/SR/TB"
  local pk; pk=$(ffmpeg -hide_banner -nostats -i "$s" -af "$cut,aformat=channel_layouts=mono,volumedetect" -f null - 2>&1 | sed -n 's/.*max_volume: \(.*\) dB/\1/p')
  local len; len=$(ffmpeg -v error -i "$s" -af "$cut" -f f32le -ac 1 -ar 8000 - | wc -c | awk '{print $1/32000}')
  ffmpeg -v error -y -i "$s" -map 0:a -map_metadata -1 -af "$cut,volume=$(awk "BEGIN{print $4-($pk)}")dB,afade=t=out:st=$(awk "BEGIN{print ($len>$f)?$len-$f:0}"):d=$f" -ac 1 -ar 44100 -b:a 80k "$O/fx/$1.mp3"; }
fx click  SlotPack/05_Arcade_Button        0.45 -4
fx lever  SlotPack/01_Lever_Pull           0.6  -5
fx reels  SlotPack/03_Slot_Reels           6   -8
fx stop   Treasure/Treasure_Chest_Close    0.4  -5
fx coin   SlotPack/06_Coin_Drop            1.2 -5
fx pickup Treasure/Gold_Coin_Pickup        0.65 -5
fx tray   SlotPack/07_Coins_Into_Metal_Tray 2.4 -5
fx shower SlotPack/08_Coin_Shower          4   -5
fx burst  Treasure/Gold_Burst              2   -5
fx jingle SlotPack/11_Arcade_Win_Jingle    3.8 -5
fx bigwin SlotPack/Big_Win                 2.5 -5
fx shot   Weapons/Nebula_Cannon_Fire       0.5  -5
fx laser  Weapons/Frost_Laser_Fire         0.6  -5
fx freeze Treasure/Crystal_Shatter         1.2 -5
fx enter  Treasure/Treasure_Unlock         1.4 -5
for v in Welcome Boss_Approaching Big_Win Mega_Win Jackpot_Minor Jackpot_Major Jackpot_Grand Jackpot_Mega; do
  ffmpeg -v error -y -i "$R/Announcer/$v.mp3" -map 0:a -map_metadata -1 -af "silenceremove=start_periods=1:start_threshold=-45dB,loudnorm=I=-15:TP=-2" -ac 1 -ar 44100 -b:a 80k "$O/voice/$v.mp3"; done
for m in "$A"/Audio/StreamedMusic/*.mp3; do n=$(basename "$m" | sed -E 's/^Soundtrack_([0-9]+)_.*/\1/')
  i=$(ffmpeg -hide_banner -nostats -i "$m" -map 0:a -af ebur128 -f null - 2>&1 | grep -E "^ +I:" | tail -1 | awk '{print $2}')
  ffmpeg -v error -y -i "$m" -map 0:a -map_metadata -1 -af "volume=$(awk "BEGIN{print -18-($i)}")dB,alimiter=limit=.8:level=0" -ar 44100 -b:a 96k "$O/music/$n.mp3"; done
