# 使い方: python3 data/split_voice.py <声づくりツールの出力フォルダ> <年> <web/voice>
# 声づくりツール（voicemaker.html）が作った 年.json と 年-1.wav… を、1文ずつの AAC（.m4a）に切り分ける。
# 出力: web/voice/年/番号.m4a と web/voice/年.json（map は {文: 番号}）
import json, os, subprocess, sys, wave
src, year, out = sys.argv[1], sys.argv[2], sys.argv[3]
d = json.load(open(os.path.join(src, year + ".json"), encoding="utf8"))
dst = os.path.join(out, year); os.makedirs(dst, exist_ok=True)
for f in os.listdir(dst):
    if f.endswith(".m4a"): os.remove(os.path.join(dst, f))
rate = d["rate"]; waves = [wave.open(os.path.join(src, p)) for p in d["parts"]]
PAD = 0.05
newmap = {}
for i, (text, (part, st, en)) in enumerate(sorted(d["map"].items())):
    w = waves[part]; a = max(0, int((st - PAD) * rate)); b = min(w.getnframes(), int((en + PAD) * rate))
    w.setpos(a); pcm = w.readframes(b - a)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(rate), "-ac", "1", "-i", "-",
                    "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", os.path.join(dst, "%d.m4a" % i)], input=pcm, check=True)
    newmap[text] = i
d.update({"dir": year, "ext": "m4a", "map": newmap}); d.pop("parts", None)
json.dump(d, open(os.path.join(out, year + ".json"), "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
print(year, len(newmap), "文")
