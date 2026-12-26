"""Makes assets/whoosh.wav and assets/menu.wav from noise and sine waves. Run again after changing a number, or replace the files with your own."""
import os, numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt
SR = 48000; A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets') + os.sep; rng = np.random.default_rng(7)
def save(name, x, peak): x = x/np.abs(x).max()*peak; wavfile.write(A+name, SR, (x*32767).astype('i2'))
def whoosh(d=.72):
    n = int(SR*d); t = np.linspace(0, 1, n); out = np.zeros((n, 2)); env = np.sin(np.pi*t**.75)**2.2                 # swells, then falls away
    for ch in range(2):
        x = rng.standard_normal(n); bands = [sosfilt(butter(2, [f, f*2.1], 'band', fs=SR, output='sos'), x) for f in (180, 380, 800, 1500)]
        w = np.stack([np.exp(-((np.sin(np.pi*t)*2.6-i)/.8)**2)/(1+i*.7) for i in range(4)]); out[:, ch] = (np.stack(bands)*w).sum(0)*env*(1+.25*(2*ch-1)*(2*t-1))
    return out
def menu(d=.42):
    n = int(SR*d); s = np.arange(n)/SR; tick = lambda t0, f, a: a*np.where(s >= t0, np.sin(2*np.pi*f*(s-t0))*np.exp(-np.maximum(s-t0, 0)*38)*np.minimum(np.maximum(s-t0, 0)/.002, 1), 0); x = tick(0, 740, .6)+tick(.09, 1110, 1.)+tick(.09, 2220, .18); return np.c_[x, x]
if __name__ == '__main__': save('whoosh.wav', whoosh(), .7); save('menu.wav', menu(), .6)
