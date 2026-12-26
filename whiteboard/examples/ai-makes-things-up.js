// Why AI makes things up, and three ways to stop it. 9:16, about 45 s.
film({ size: "9:16", board: "stucco", voice: "Sulafat", tone: "warm, bright and quick, like explaining it to a friend, a little amused, lively pace", hold: .3 });

scene("Ever asked AI a question, and got a very confident wrong answer?", [
  draw("robot", { id: "bot", at: [320, 1210], size: 600, how: "still" }),
  write("Why does AI", { id: "title", at: [540, 330], size: 120 }),
  write("*make things up?*", { id: "title2", at: [540, 505], size: 112, max: 1000 }),
  draw("speech", { id: "bubble", text: "Trust me!", textSize: 32, at: [745, 850], size: 460, on: "confident" }),
  draw("label", { id: "wrong", text: "WRONG", color: "red", at: [770, 1180], size: 400, rot: -9, how: "place", on: "wrong" }),
]);

scene("It isn't lying. It's guessing.", [
  write("Lying", { id: "lying", at: [540, 520], size: 170, for: .75 }),
  strike("lying", { on: "it's", late: -.25 }),
  write("*Guessing*", { id: "guess", at: [540, 860], size: 180, on: "guessing" }),
  draw("question", { at: [540, 1300], size: 420, how: "pop", on: "guessing", late: .55 }),
]);

scene("AI is trained to guess the next word. Give it, the sky is, and it says, blue.", [
  draw("robot", { id: "bot", at: [310, 1270], size: 520 }),
  write("The sky is", { id: "sky", at: [365, 500], size: 114, on: "give" }),
  draw("M0,0 S90,6 180,-3 280,2", { id: "blank", at: [868, 562], size: 270, line: 7, behind: true }),
  draw("thought", { id: "idea", inside: "sun", at: [730, 900], size: 470 }),
  write("blue", { at: [868, 495], size: 114, color: "blue", on: "blue" }),
]);
scene("Easy. It has seen that sentence many, many times.", [
  draw("books", { at: [800, 1390], size: 380, how: "push", on: "seen" }),
], { keep: true });

scene("But ask about your own contract, and it has never seen it.", [
  draw("person", { id: "you", wear: "hair", holding: { d: "document", size: 250, dy: -70 }, pose: "give", at: [240, 720], size: 690 }),
  draw("speech", { id: "ask", text: "What is my\nnotice period?", textSize: 21, at: [735, 420], size: 480, on: "contract" }),
]);
scene("So it guesses, in the same confident voice.", [
  draw("robot", { id: "bot", at: [810, 1290], size: 470, how: "push" }),
  draw("speech", { id: "answer", text: "30 days!", textSize: 34, flip: true, at: [355, 1320], size: 390, on: "same" }),
  circle("answer", { on: "confident" }),
], { keep: true });

scene("So do these three things.", [
  write("*3* fixes", { id: "three", at: [540, 860], size: 230 }),
]);

scene("One. Give it the facts. Paste the document in, and say, answer only from this.", [
  write("*1.* Give it facts", { id: "h1", at: [540, 380], size: 116 }),
  draw("document", { id: "doc", text: "your\ncontract", textSize: 21, at: [255, 860], size: 420, on: "paste" }),
  arrow("doc", [625, 850], { fat: 58, color: "blue", bend: .3, gap: 14 }),
  draw("robot", { id: "bot", at: [810, 860], size: 440, how: "push", on: "say", late: -.5 }),
  write("\"Answer only\nfrom this.\"", { id: "say", at: [540, 1370], size: 120, on: "answer" }),
  highlight("say:only", { on: "end", late: -.1 }),
]);

scene("Two. Let it pass. Tell it, if you're not sure, say so. Then it doesn't have to guess.", [
  write("*2.* Let it pass", { id: "h2", at: [540, 380], size: 116 }),
  draw("robot", { id: "bot", mood: "flat", at: [310, 960], size: 500, how: "push", on: "pass", late: .2 }),
  write("\"Not sure?\nSay so.\"", { id: "ask", at: [540, 1410], size: 116, on: "if" }),
  draw("speech", { id: "idk", text: "I don't\nknow.", textSize: 36, at: [745, 740], size: 440, on: "then" }),
  change("bot", { mood: "happy" }, { on: "guess" }),
]);

scene("Three. Ask for the source. Then open the link, and check it yourself.", [
  write("*3.* Ask for proof", { id: "h3", at: [540, 380], size: 104 }),
  draw("browser", { id: "page", text: "Source", textSize: 34, at: [500, 880], size: 720, on: "source" }),
  underline([275, 860, 450, 146], { color: "blue", on: "link", late: -.15 }),
  draw("magnifier", { at: [830, 1130], size: 360, how: "push", on: "check", behind: true }),
  draw("check", { at: [420, 1390], size: 260, on: "yourself" }),
]);

scene("Give it facts. Let it pass. Ask for proof.", [
  write("Give it facts", { id: "f", at: [320, 560], align: "left", size: 96, for: .75 }), draw("check", { id: "c1", at: [200, 555], size: 150, how: "pop" }),
  write("Let it pass", { id: "r", at: [320, 860], align: "left", size: 96, for: .65, on: "let", late: -.1 }), draw("check", { id: "c2", at: [200, 855], size: 150, how: "pop" }),
  write("Ask for proof", { id: "p", at: [320, 1160], align: "left", size: 96, for: .75, on: "ask", late: -.1 }), draw("check", { id: "c3", at: [200, 1155], size: 150, how: "pop" }),
]);

scene("Save this for the next time AI sounds a little too sure.", [
  draw("robot", { id: "bot", at: [330, 1010], size: 620, how: "still" }),
  draw("speech", { id: "bubble", text: "Trust me!", textSize: 32, at: [750, 560], size: 480, how: "still" }),
  strike([590, 515, 325, 46], { id: "x", on: "sounds", late: -.4 }),
  write("*Check me!*", { id: "end", at: [540, 1500], size: 140, on: "sure", late: -.35 }),
], { hold: .9 });
