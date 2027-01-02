# SPDX-License-Identifier: MPL-2.0
# -*- coding: utf-8 -*-
"""可选。使用 Python 和 numpy 重制随包的两种原创到时提示音。"""
from pathlib import Path
import wave
import numpy as np

RATE = 24000
OUT = Path(__file__).resolve().parents[1]/'assets'
rng = np.random.default_rng(117)

def tone(events, kind, name, duration):
    sound = np.zeros(int(duration * RATE))
    for start,midi,volume in events:
        offset = int(start * RATE)
        f = 440*2**((midi-69)/12)
        t = np.arange(len(sound)-offset)/RATE
        if kind == 'wood':
            harmonics = [(1,1,.335),(2.001,.24,.21),(2.99,.11,.14),(4.12,.076,.08),(5.42,.046,.035)]
            attack = .017
        else:
            harmonics = [(1,1,.705),(2.001,.363,.45),(3.004,.126,.29),(4.012,.067,.184),(5.015,.026,.104)]
            attack = .027
        note = np.zeros_like(t)
        for multiple,gain,tail in harmonics:
            phase = 2*np.pi*f*multiple*t
            timbre = np.sin(phase)*.63+np.sin(phase*1.00164+.014)*.37
            note += gain*timbre*np.exp(-t/tail)
        sound[offset:] += volume * note * np.sin(np.minimum(1,t/attack)*np.pi*.5)**2
    # 短房间反射与平缓淡出，避免硬切。
    noise = rng.normal(0,1,int(RATE*.81))
    impulse = np.convolve(noise,np.hanning(7),mode='same')*np.exp(-np.arange(len(noise))/(RATE*.119))
    impulse[:int(RATE*.026)] = 0
    impulse *= .16/np.linalg.norm(impulse)
    n = 1 << (len(sound)+len(impulse)).bit_length()
    sound += np.fft.irfft(np.fft.rfft(sound,n)*np.fft.rfft(impulse,n),n)[:len(sound)]
    sound[-9000:]*=np.linspace(1,0,9000)**2
    sound*=.242/np.max(abs(sound))
    with wave.open(str(OUT/(name+'.wav')), 'wb') as out:
        out.setparams((1,2,RATE,0,'NONE','not compressed'))
        out.writeframes((sound*32767).round().astype('<i2').tobytes())

tone([(0,67,.92),(.338,74,.759),(.734,71,.693),(.739,55,.21)],'wood','woodbell',2.35)
tone([(0,58,.47),(.018,65,.76),(.447,72,.75),(.915,69,.55),(.945,65,.303)],'felt','feltkeys',3.16)
