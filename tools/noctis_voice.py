"""Splits the ElevenLabs take of Noctis (Cassius) into one clip per line and applies the effects.
Usage:  python3 tools/noctis_voice.py path/to/noctis_take.mp3 [--noise -38] [--gap 0.45]
        python3 tools/noctis_voice.py take.mp3 --cuts tools/noctis_cuts.txt   (exact times, one 'key start end' per line)
The take must contain the 20 lines in this order, separated by short pauses.
Story lines get a soft hall reverb; the streak calls get the robotic voice + reverb.
Output: public/sfx/noctis/<key>.mp3 (mono, 96 kbps — small for the phones)."""
import os, re, subprocess, sys, tempfile

KEYS = ['intro1', 'intro2', 'orders', 'begin', 'koth', 'ctf', 'elim', 'ffa', 'winA', 'winB', 'draw', 'mvp',
        'double', 'triple', 'ultra', 'rampage', 'spree', 'godlike', 'stolen', 'ours']
ROBOT = {'double', 'triple', 'ultra', 'rampage', 'spree', 'godlike'}
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'sfx', 'noctis')

# soft hall for the narration
FX_STORY = 'highpass=f=70,aecho=0.85:0.6:45|95:0.18|0.1,loudnorm=I=-15:TP=-1.5'
# robotic announcer: phase-zeroed copy (robotize) blended with the dry voice, a metallic flanger, then a big hall
FX_ROBOT = ("asplit=2[a][b];[a]afftfilt=real='hypot(re,im)*sin(0)':imag='hypot(re,im)*cos(0)':win_size=512:overlap=0.75,volume=1.4[r];"
            "[b]volume=0.75[d];[r][d]amix=inputs=2:normalize=0,flanger=delay=1.5:depth=1.5:speed=0.6:regen=40,"
            "aecho=0.8:0.8:60|130|220:0.4|0.28|0.16,highpass=f=90,loudnorm=I=-12:TP=-1")


def silences(path, noise, gap):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', f'silencedetect=noise={noise}dB:d={gap}', '-f', 'null', '-'],
                       capture_output=True, text=True)
    st = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', r.stderr)]
    en = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', r.stderr)]
    h, m, sec = re.search(r'Duration: (\d+):(\d+):([\d.]+)', r.stderr).groups()
    dur = int(h) * 3600 + int(m) * 60 + float(sec)
    return st, en, dur


def main():
    args = sys.argv[1:]
    if not args:
        print(__doc__); sys.exit(1)
    src = args[0]; noise = -38; gap = 0.45
    if '--noise' in args: noise = float(args[args.index('--noise') + 1])
    if '--gap' in args: gap = float(args[args.index('--gap') + 1])
    st, en, dur = silences(src, noise, gap)
    if '--cuts' in args:
        rows = [l.split() for l in open(args[args.index('--cuts') + 1]) if l.strip() and not l.startswith('#')]
        cut = {k: (float(a), float(b)) for k, a, b in rows}
        segs = [cut[k] for k in KEYS]
        return render(src, segs, dur)
    # speech segments = between the end of one silence and the start of the next
    starts = [0.0] + en; ends = st + [dur]
    segs = [(a, b) for a, b in zip(starts, ends) if b - a > 0.25]
    print(f'found {len(segs)} spoken segments (need {len(KEYS)})')
    if len(segs) != len(KEYS):
        for i, (a, b) in enumerate(segs): print(f'  {i:2d}  {a:7.2f} → {b:7.2f}  ({b - a:.2f}s)')
        print('Adjust --noise (e.g. -32 or -42) or --gap (e.g. 0.35 / 0.6) until it finds exactly 20.'); sys.exit(2)
    render(src, segs, dur)


def render(src, segs, dur):
    os.makedirs(OUT, exist_ok=True)
    for key, (a, b) in zip(KEYS, segs):
        a = max(0, a - 0.06); b = min(dur, b + 0.12)
        fx = FX_ROBOT if key in ROBOT else FX_STORY
        tail = 1.1 if key in ROBOT else 0.5  # room for the reverb to ring out
        dst = os.path.join(OUT, key + '.mp3')
        cmd = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-ss', f'{a:.3f}', '-to', f'{b:.3f}', '-i', src,
               '-filter_complex', f'apad=pad_dur={tail},{fx}', '-ac', '1', '-ar', '44100', '-b:a', '64k', dst]
        subprocess.run(cmd, check=True)
        print(f'  {key:8s} {b - a:5.2f}s → {os.path.relpath(dst, ROOT)}')
    print('done')


if __name__ == '__main__':
    main()
