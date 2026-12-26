// Two people, one job, two ways. Paper look with thin line figures. Shows: push, props that follow someone, two rows, a prop drawn for this film.
PROP.line = (c) => seg(c, [-900, 3], [900, 3]);      // our own prop: a floor line for each row
film({
  look: 'paper', music: 'bright',
  shots: [
    { len: 5.4, floor: 3000,
      people: [
        { id: 'a', x: 90, size: 1.25, y: 640, do: [[0, 'push', { to: 250 }], [3.6, 'tired'], [4.4, 'look', { at: 'b', feel: 'shocked' }]] },
        { id: 'b', x: 70, size: 1.25, y: 1020, wears: 'cap', do: [[0, 'think'], [1.2, 'idea'], [2.1, 'push', { to: 480, speed: 170 }]] },
      ],
      props: [
        { is: 'line', y: 640 }, { is: 'line', y: 1020 },
        { is: 'box', y: 640, w: 150, h: 168, text: 'WORK', pushed: { by: 'a', dx: 142, to: 3.6 } },
        { is: 'box', x: 212, y: 984, w: 150, h: 130, text: 'WORK', color: '#e2412b', pushed: { by: 'b', dx: 142, from: 2.1 } },
        { is: 'ball', x: 160, y: 1020, r: 18, from: 1.4, pushed: { by: 'b', dx: 90, from: 2.1 } }, { is: 'ball', x: 248, y: 1020, r: 18, from: 1.6, pushed: { by: 'b', dx: 178, from: 2.1 } },
        { is: 'drops', on: 'a', size: 1.4, from: 1, to: 4.3, sound: false },
      ],
      text: [{ text: 'Same work.\n*Different tools.*', y: 220, size: 64 }] },
    { len: 2.6, floor: 1000,
      people: [{ id: 'b', x: 360, size: 2.4, wears: 'cap', do: [[0, 'folded', { feel: 'smug' }], [1, 'shrug', { feel: 'happy' }]] }],
      text: [{ text: 'Find the wheels first.', y: 260, size: 56 }] },
  ],
});
