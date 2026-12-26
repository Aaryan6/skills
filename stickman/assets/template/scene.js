/* THE FILM. This is the only file you edit. The picture is 720 x 1280 units upright (1280 x 720 wide). Time is seconds inside each shot.
   Any number can also be keys: x: '0:100 1.5:300'. To see every action moving, open actions.html. */
film({
  size: [1080, 1920],
  look: 'studio',              // studio | paper | chalk | flat | clean.   colors: { accent: '#2563eb' } changes one colour
  music: 'calm',               // calm | bright | tense | none, or a path to a track from the library

  shots: [
    { len: 6.2, floor: 900,
      people: [
        { id: 'me', x: 60, size: 1.7, wears: 'glasses', do: [
          [0, 'walk', { to: 290 }],
          [1.4, 'type', { seat: 54 }],
          [3.1, 'think', { dir: 'right' }],
          [4.7, 'idea'],
        ] },
      ],
      props: [
        { is: 'chair', x: 280, size: 1.7 },
        { is: 'desk', x: 480, size: 1.7, w: 170 },
        { is: 'laptop', x: 440, up: 126, size: 1.7 },
        { is: 'bubble', on: 'me', text: '...', think: true, fs: 34, from: 3.4, to: 4.6 },
        { is: 'bulb', on: 'me', size: 1.6, dy: -10, from: 4.8 },
      ],
      camera: { zoom: '0:1 3:1.12', y: '0:640 3:680' },
      text: [{ from: 0, to: 4.4, text: 'You do not need\na bigger plan.', y: 210, size: 62 }] },

    { len: 4.6, floor: 980,
      ground: [[230, 54], [320, 108], [410, 162], [500, 216]],
      people: [
        { id: 'me', x: 40, size: 1.5, wears: 'glasses', do: [
          [0, 'walk', { to: 520, how: 'happy' }],
          [3.3, 'cheer'],
        ] },
      ],
      props: [{ is: 'flag', x: 606, up: 216, size: 1.5 }],
      text: [{ from: 0.2, text: 'You need the\n*next small step.*', y: 210, size: 62 }] },
  ],
});
