// 16:9, grid board. 10,000 at 10 % a year: 25,937 after 10 years, 174,494 after 30.
film({ size: "16:9", board: "grid", voice: "Charon", tone: "a calm, friendly teacher, clear and a little amused", hold: .35 });

scene("Put ten thousand away once, and never touch it.", [
  draw("person", { id: "ana", wear: "bun", pose: "give", at: [360, 640], size: 720 }),
  draw("moneybag", { id: "bag", at: [960, 700], size: 420, how: "push", on: "thousand" }),
  write("10,000", { id: "sum", at: [960, 300], size: 130, on: "thousand", late: .4 }),
  draw("lock", { at: [1500, 640], size: 440, on: "never" }),
]);

scene("At ten percent a year, that makes one thousand in the first year. Not exciting.", [
  write("Year 1", { id: "year", at: [460, 200], size: 110 }),
  write("10,000", { id: "a", at: [560, 430], size: 130 }),
  write("*+ 1,000*", { id: "b", at: [560, 650], size: 130, accent: "green", on: "one" }),
  draw("person", { id: "ana", wear: "bun", pose: "hips", mood: "neutral", at: [1440, 560], size: 800, on: "first" }),
  change("ana", "shrug", { on: "exciting" }),
]);
scene("But next year, the interest earns interest too.", [
  erase("year"),
  write("Year 2", { id: "y2", at: [460, 200], size: 110 }),
  write("*+ 1,100*", { at: [560, 870], size: 130, accent: "green", on: "earns" }),
  change("ana", { pose: "stand", mood: "surprised" }, { on: "too" }),
], { keep: true });

scene("After ten years, it is about twenty six thousand. After thirty, about a hundred and seventy four thousand.", [
  draw("M0,0 L0,-760 M-20,-14 L1500,-20", { id: "axes", at: [960, 540], size: 1500, for: .7, behind: true }),
  draw(() => [{ ...box(0, 0, 200, 110), fill: "green" }], { id: "ten", at: [560, 844], size: 200, on: "ten" }),
  write("26,000", { at: [560, 700], size: 84, on: "twenty" }),
  draw(() => [{ ...box(0, 0, 200, 640), fill: "green" }], { id: "thirty", at: [1300, 578], size: 640, on: "thirty" }),
  write("*174,000*", { id: "big", at: [980, 330], size: 104, on: "hundred" }),
  write("10 years", { at: [560, 985], size: 62, how: "pop", on: "ten", late: .1 }),
  write("30 years", { at: [1300, 985], size: 62, how: "pop", on: "thirty", late: .1 }),
]);

scene("Same money. More time. So start early, not big.", [
  write("Start *early*", { id: "end", on: "time", late: .1, at: [690, 400], size: 180 }),
  write("not big", { id: "big", at: [620, 760], size: 130, on: "not" }),
  draw("clock", { at: [1560, 560], size: 460, how: "pop", on: "time" }),
  underline("end:early", { on: "end" }),
]);
