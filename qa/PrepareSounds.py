# SPDX-License-Identifier: MPL-2.0
"""可选声音制作工具，常规构建直接使用随附的 Ogg 文件，无需运行。

用法为 python qa/PrepareSounds.py <原始录音目录> [输出目录]。
需要 Python 3、NumPy 和带 libopus 的 FFmpeg。根据 CREDITS.txt 的来源下载七个原始
MP3，按文件名放在同一目录。此脚本只读本地文件。只写同名的八个 Ogg 和署名清单。
"""
from pathlib import Path
import argparse
import hashlib
import subprocess
import numpy as np

RATE = 32000
REPO = 'https://raw.githubusercontent.com/graphoflife/meditation-sounds/6aa742d1c1d5aa3308cc1ee3905626b4516e5d3a/sounds/'
# 成品名、原文件名、作者、Freesound 编号、原始下载地址和摘要。
SOURCES = {
    'wind': ('wind-352436', 'Kinoton', 352436, 'https://cdn.freesound.org/previews/352/352436_2247456-hq.mp3', '7b3b9e62885fc65c090d450cc2698358a8900e498e8bcc1bce339f52ee1cf596'),
    'brook': ('brook-567730', 'TRP', 567730, 'https://cdn.freesound.org/previews/567/567730_97550-hq.mp3', 'cbe7c8ef9fdf8784677c2a725d72dfb78f3c9d0ff458a103e1bf45d8f9f8eb60'),
    'birds': ('birds-forest', 'bajko', 385280, None, '78dcb0fd69ccfc42b6224ac2b1571e17e9d988f2226c08e70a67aa655fcba50a'),
    'insects': ('crickets-night', 'sengjinn', 175020, None, 'c5202e23c82f4f2c2a805177f36fa33e6427d0bdfc343eaaf81f72c8b6ad3c85'),
    'hearth': ('fire-crackling', 'moxobna', 145774, None, 'fb96726b04ef90a7be2ae243560aa691d5efb9412c919920bfbe19eb41ee435d'),
    'waves': ('ocean-gentle', 'DylanTheFish', 463250, None, '4757c94225be35337c22b2a9224d09d63896423b2e29e9d52af6d31a2e2bf50b'),
    'rain': ('rain-forest', 'AlanCat', 383064, None, '4fc2686f65bee9d76372bb9e50ec4beb6e93294d4fb0381869dc769f0bfd880c'),
}


def source(root, name, start, duration, filters):
    stem, _, _, _, expected = SOURCES[name]
    path = root / (stem + '.mp3')
    if hashlib.sha256(path.read_bytes()).hexdigest() != expected:
        raise ValueError(f'Unexpected source file: {path}')
    parts = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-ss', str(start), '-t', str(duration), '-i', str(path),
        '-af', filters, '-ar', str(RATE), '-ac', '2', '-f', 'f32le', '-',
    ])
    return np.frombuffer(parts, dtype='<f4').reshape(-1, 2).astype('float64')


def attenuate_hits(wave, sensitivity):
    """用两声道共同的前瞻包络压低突兀的水滴和爆裂声，避免左右晃动。"""
    n = RATE // 500
    peak = np.max(np.abs(wave[:len(wave)//n*n]).reshape(-1,n*2),axis=1)
    threshold = max(1e-6, np.median(peak) * sensitivity)
    cut = np.maximum(np.log(np.maximum(peak, threshold) / threshold), 0)
    decay = np.zeros_like(cut)
    for j in range(1,len(cut)):
        decay[j] = max(decay[j-1]*.952, cut[j])
    for j in range(len(cut)-2,-1,-1):
        decay[j] = max(decay[j], decay[j+1]*.78)
    db = np.interp(np.arange(len(wave))/n, np.arange(len(cut)), decay)
    return wave * np.exp(-db*.79)[:,None]


def balance(wave, target=.077, peak=.49):
    wave = wave - np.mean(wave, axis=0)
    rms = np.sqrt(np.mean(wave*wave))
    y = wave * (target/max(1e-9,rms))
    return np.tanh(y/peak)*peak


def encode(folder, stem, wave, bitrate):
    path = folder / (stem + '.ogg')
    subprocess.run([
        'ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', '2',
        '-i', '-', '-c:a', 'libopus', '-b:a', f'{bitrate}k', '-application', 'audio',
        '-vbr', 'constrained', '-frame_duration', '20', '-compression_level', '10', str(path)
    ], input=wave.astype('<f4').tobytes(), check=True)
    print(f'{stem:8s} {len(wave)/RATE:5.2f} s  {path.stat().st_size:8d} bytes')


def diffuse(samples,seed):
    """保持原始频谱，扩散声音的相位，得到更远处的雨幕和房间反射。"""
    rng = np.random.default_rng(seed)
    count = len(samples)
    spectrum = np.fft.rfft(samples, axis=0)
    phase = rng.random((len(spectrum),2))*np.pi*2
    phase[0,:] = 0.
    phase[-1,:] = 0.
    return np.fft.irfft(spectrum*np.exp(1j*phase),n=count,axis=0)


def surroundings(root, folder):
    # 选用没有近距离鸟叫的冬林风声。将柔和的远风与树叶的起伏分开保留。
    x = source(root,'wind',27.7,25.9,'highpass=f=76,lowpass=f=4200,equalizer=f=1050:t=q:w=1.2:g=-3.5,highshelf=f=1450:g=-3')
    gust = source(root,'wind',27.7,25.9,'highpass=f=69,lowpass=f=410')
    y = diffuse(gust,3)
    wind = x + y * (.73+.49*np.sin(np.arange(len(x))[:,None]/RATE*.425))
    encode(folder,'wind',balance(wind,.068),62)
    x = source(root,'brook',97,36.5,'highpass=f=86,lowpass=f=6800,highshelf=f=1460:g=-4.9,equalizer=f=820:t=q:w=1:g=-2.9')
    encode(folder,'brook',balance(attenuate_hits(x,2.2),.070),67)
    x = source(root,'waves',43,33.7,'highpass=f=80,lowpass=f=4500,highshelf=f=1700:g=-4')
    encode(folder,'waves',balance(x,.070),58)
    x = source(root,'insects',17,19.2,'highpass=f=475,lowpass=f=3780,lowpass=f=4120,highshelf=f=2950:g=-8')
    encode(folder,'insects',balance(x,.052),44)
    # 炉火保留近处木柴燃烧的细节。滤掉持续的烟囱低鸣，压低尖锐的爆裂。
    # 以 20ms 的声能而非单个峰值对连续爆裂做第二次柔化。延迟约 40ms 的
    # 松弛包络令木柴的细响可辨，低音不随尖峰上下抽动。
    low = source(root,'hearth',64,44.6,'highpass=f=124,lowpass=f=525,equalizer=f=133:t=q:w=1.3:g=-3.6')
    detail = source(root,'hearth',64,44.6,'highpass=f=482,highpass=f=613,lowpass=f=4620,highshelf=f=2700:g=-3.2')
    # 剔掉录音里四处距离过近的火星。其余纹理保持本来节奏。
    for hit in (3.84,5.25,14.18,29.02):
        a,b=int((hit-.27)*RATE),int((hit+.28)*RATE)
        blend=np.sin(np.linspace(0,np.pi,b-a))**.65
        detail[a:b] += (detail[a+RATE:b+RATE]-detail[a:b])*blend[:,None]
    dry = attenuate_hits(detail,1.92)
    power = np.sqrt(np.mean(dry.reshape(-1,RATE//50,2)**2,axis=(1,2)))
    threshold=np.median(power)*1.31
    ratio=np.minimum(1,threshold/np.maximum(1e-8,power))**.94
    cap=ratio.copy()
    for width in (1,2,3):
        k=.88**width
        cap[:-width]=np.minimum(cap[:-width],1-k+ratio[width:]*k)
        cap[width:]=np.minimum(cap[width:],1-k+ratio[:-width]*k)
    dry *= np.interp(np.arange(len(dry))/(RATE//50)-.5,np.arange(len(cap)),cap)[:,None]
    fire = balance(attenuate_hits(low,2.22),.051) + balance(dry,.015,.127) + balance(diffuse(dry,71),.004)
    encode(folder,'hearth',balance(fire,.064,.316),71)
    x = source(root,'rain',49,30.5,'highpass=f=109,lowpass=f=4300,equalizer=f=1700:t=q:w=1:g=-1.8,highshelf=f=2100:g=-5')
    # 同一录音的不同时间片错开叠放，拉开雨滴与雨幕的距离。
    soft = attenuate_hits(x,1.18)
    rain = soft[:RATE*23] + soft[RATE*7:RATE*30,::-1]*.49
    rain += soft[RATE*3:RATE*26]*.535
    rain += diffuse(rain,12)*1.35
    encode(folder,'rain',balance(rain,.071,.362),63)
    # 每段包含淡入淡出和句间余白，演奏时随机间隔触发，避免机械连播。
    x = source(root,'birds',7,54,'highpass=f=1080,lowpass=f=5930,highshelf=f=3170:g=-5')
    phrases = []
    for sec in (8.3,14.1,21.7,29.3,37.15,43.66,49.3,54.71):
        a = round((sec-7)*RATE)
        piece = x[a:a+RATE*4]
        t = np.arange(len(piece)) / RATE
        env = np.sin(np.clip(np.minimum(t/.62,(4.-t)/.83),0,1)*np.pi/2)**2
        phrases.append(balance(attenuate_hits(piece,2.7),.067,.31)*env[:,None])
    encode(folder,'birds',np.vstack(phrases),54)

def felt_piano(folder):
    """六个原创新合成音。三弦细小失谐、不同泛音的衰减、短槌噪声与木质空间的余响。"""
    rng = np.random.default_rng(27317)
    slot = RATE*6
    t = np.arange(slot)/RATE
    notes = []
    for midi in (43,50,57,64,71,78):
        f0 = 440 * 2**((midi-69)/12)
        mono = np.zeros(len(t))
        bending = .000086*(f0/310)**.6
        for k, weight in enumerate((.83,.767,.519,.179,.21,.114,.085,.019,.034,.048,.033,.013,.011,.008,.008),1):
            freq = k*f0*np.sqrt(1.+bending*k*k)
            attack = (1-np.exp(-t*(203+24*k)))**1.29
            fall = np.exp(-t*(1.11+.346*k+.22*k**1.41)*(f0/260)**.23)
            ring = np.exp(-t*(.383+.151*k+.016*k**1.55)*(f0/240)**.19)
            envelope = attack*(.69*fall+.31*ring)*weight
            phase = rng.uniform(.04,.82)
            for detune, ratio in ((-.000616,.25),(0.,.535),(.00055,.215)):
                mono += envelope*ratio*np.sin(t*freq*2*np.pi*(1.+detune)+phase)
        hammer = np.convolve(rng.normal(0,1,len(t)),np.hanning(20)/9,'same')
        mono += .332*hammer*(1.-np.exp(-t*510))*np.exp(-t*47.)
        norm = np.std(mono[:int(.60*RATE)])
        mono /= norm
        note = []
        for side in (0,1):
            ir = rng.normal(0,1,3*RATE)
            ir = np.convolve(ir,np.hanning(29)/14,'same')
            ir[:int(.031*RATE)] = 0.
            ir *= np.exp(-np.arange(len(ir))/RATE*1.92)
            ir *= .186/np.sqrt(np.sum(ir**2))
            for diff,coef in ((.022,.083),(.037,.067),(.061,.063),(.107,.032)):
                ir[int((diff+rng.uniform(-.003,.003))*RATE)] += coef
            ir[0] = 1
            size = 1 << (slot+len(ir)-1).bit_length()
            data = np.fft.irfft(np.fft.rfft(mono,size)*np.fft.rfft(ir,size),size)[:slot]
            note.append(data)
        stereo=np.stack(note,axis=1)
        stereo *= np.minimum(1,(6-t)/.68)[:,None]
        # 留出和弦同时发声的余量。
        notes.append(np.tanh(stereo*.28)*.448)
    encode(folder,'piano',np.vstack(notes),63)


def credits(folder):
    lines=['森时 · 林间环境音','',
           '下列自然录音由各位作者以 CC0 1.0 发布。','https://creativecommons.org/publicdomain/zero/1.0/','',
           '制作时截取片段，调整频谱、声像和音量，收敛瞬间峰值。部分雨滴错时叠放。播放时分轨混音，风、水、雨和炉火在循环边界交叉淡化。','',
           'wind 和 brook 使用 Freesound 提供的高质量试听文件。其他录音使用 graphoflife/meditation-sounds 收录的 CC0 片段。',
           'https://github.com/graphoflife/meditation-sounds/blob/6aa742d1c1d5aa3308cc1ee3905626b4516e5d3a/CREDITS.md','']
    for name,(stem,author,number,url,digest) in SOURCES.items():
        lines += [f'{name}.ogg  ·  {author}  ·  {stem}.mp3', f'https://freesound.org/people/{author}/sounds/{number}/', url or REPO+stem+'.mp3','']
    lines += ['piano.ogg 为森时自行合成的六个单音，按原创乐句在本机组合播放。','制作方法见 qa/PrepareSounds.py。']
    (folder/'CREDITS.txt').write_text('\n'.join(lines)+'\n', encoding='utf-8')


if __name__ == '__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('source',type=Path)
    cli.add_argument('output',type=Path,nargs='?',default=Path(__file__).resolve().parents[1]/'assets'/'ambience')
    cfg=cli.parse_args()
    cfg.output.mkdir(exist_ok=True,parents=True)
    surroundings(cfg.source,cfg.output)
    felt_piano(cfg.output)
    credits(cfg.output)
