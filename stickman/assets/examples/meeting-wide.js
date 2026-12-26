// Two people talking, 16:9. Clean look. Shows: wide format, talking with bubbles, point at a prop, handshake, clothes, a growing chart.
film({
  size: [1920, 1080], look: 'clean', music: 'calm',
  shots: [
    { len: 8.6, floor: 610,
      people: [
        { id: 'ana', x: 60, size: 1.6, wears: ['bun', 'dress:#2563eb'], do: [[0, 'walk', { to: 345 }], [1.8, 'talk', { dir: 'right' }], [3.7, 'point', { at: 'chart' }], [5.6, 'shake', { dir: 'right' }], [7.2, 'cheer']] },
        { id: 'raj', x: 507, size: 1.6, dir: 'left', wears: ['short', 'tie:#f59e0b'], do: [[0, 'phone', { dir: 'left' }], [1.6, 'listen', { at: 'ana' }], [4, 'look', { at: 'chart', feel: 'shocked' }], [5.2, 'shake', { dir: 'left' }], [7.2, 'clap']] },
      ],
      props: [
        { is: 'phone', held: { by: 'raj', hand: 'b', to: 1.5 }, size: 1.6 },
        { is: 'bubble', on: 'ana', text: 'One small test.\nLook what happened.', from: 1.9, to: 3.6, dy: -4 },
        { is: 'bars', id: 'chart', x: 950, w: 330, h: 330, value: '3.7:0 5.2:1', from: 0.01, pop: false },
      ],
      text: [{ from: 5.4, text: 'Show it, do not *pitch* it.', x: 640, y: 90, size: 54 }] },
  ],
});
