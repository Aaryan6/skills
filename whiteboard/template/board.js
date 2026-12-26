// One scene = one spoken line and what the hand draws while it is said.
// at = centre in board pixels (9:16 is 1080 x 1920, 16:9 is 1920 x 1080). size = height of a capital letter for write(), longer side for draw().
film({ size: "9:16", board: "stucco", voice: "Aoede", tone: "a warm, clear explainer, friendly and unhurried" });

scene("Why do good ideas die in meetings?", [
  write("Why do good\nideas *die* in\nmeetings?", { id: "title", at: [540, 520], size: 120 }),
  draw("bulb", { id: "idea", at: [540, 1240], size: 520, how: "pop", on: "die" }),
  strike("idea", { on: "meetings" }),
]);

scene("One person speaks. Everyone else waits.", [
  draw("person", { id: "boss", pose: "present", at: [330, 900], size: 760 }),
  draw("speech", { id: "talk", at: [760, 560], size: 420, on: "speaks" }),
  draw("person", { id: "ana", pose: "sit", mood: "tired", at: [760, 1330], size: 520, on: "everyone" }),
  write("waiting...", { at: [760, 1660], size: 74, color: "red", on: "waits" }),
]);

scene("So write first, talk second.", [
  write("Write first", { id: "a", at: [540, 640], size: 130 }),
  draw("pencil", { at: [540, 960], size: 300, how: "push" }),
  write("Talk second", { id: "b", at: [540, 1290], size: 130, on: "talk" }),
  highlight("a", { on: "end" }),
]);
