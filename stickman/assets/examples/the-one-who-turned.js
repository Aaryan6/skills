// A crowd and one person who goes the other way. Flat look. Shows: crowd(), depth, camera, one accent.
film({
  look: 'flat', music: 'tense',
  shots: [
    { len: 8.4, floor: 960,
      people: [
        ...crowd({ n: 44, rows: 4, y0: 660, y1: 960, x0: -1150, x1: 640, near: 1.3, far: .8, face: false, do: [[0, 'walk', { by: 1000, speed: 115 }]] }),
        { id: 'me', x: 130, y: 880, size: 1.3, color: '#e23a24', do: [[0, 'walk', { to: 380 }], [2.0, 'stand', { feel: 'confused' }], [2.7, 'search', { feel: 'worried' }], [4.4, 'idea'], [5.4, 'walk', { to: -160, how: 'proud', speed: 200 }]] },
      ],
      props: [{ is: 'bubble', on: 'me', text: 'wait... why?', fs: 32, from: 2.9, to: 4.3 }],
      camera: { zoom: '0:1 2.6:1.18 4.6:1.18 6:1', y: '0:640 2.6:720 4.6:720 6:640' },
      text: [{ to: 2.4, text: 'Everyone is going\nthis way.', y: 250, size: 62 }, { from: 5.6, text: 'That is not\na reason.', y: 250, size: 62 }] },
  ],
});
