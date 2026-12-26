// One object: picked up, carried, thrown up to a ledge, and he climbs after it. Chalk look. Shows: held props, throw, ladder, ground heights.
film({
  look: 'chalk', music: 'calm',
  shots: [
    { len: 9, floor: 960, ground: [[470, 260]],
      people: [{ id: 'me', x: 60, size: 1.4, do: [[0, 'walk', { to: 150 }], [0.8, 'crouch', { dir: 'right' }], [1.4, 'carry', { to: 330 }], [3.2, 'throw', { dir: 'right' }], [4.2, 'walk', { to: 425 }], [4.8, 'climb', { up: 262 }], [7.2, 'walk', { to: 560 }], [8, 'cheer']] }],
      props: [{ is: 'ladder', x: 425, h: 290 }, { is: 'ball', x: 205, r: 24, color: '#ffcf4a', held: { by: 'me', hand: 'a', from: 1.1, to: 3.62, throw: [385, 620], spin: 200, drop: 260 } }],
      text: [{ text: 'Send the goal ahead.\n*Then climb.*', y: 230, size: 58 }] },
  ],
});
