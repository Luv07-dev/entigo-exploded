/* Temp: build every device's quiz and assert the shape the panel relies on. */
import { buildQuiz } from "./src/lib/quiz.ts";
import { DEVICE_LIBRARY } from "./src/lib/devices.ts";

let bad = 0;
const fail = (msg) => {
  bad += 1;
  console.log(`  FAIL ${msg}`);
};

for (const device of DEVICE_LIBRARY.devices) {
  if (device.status !== "live") continue;
  const quiz = buildQuiz(device);
  const ids = new Set(quiz.map((q) => q.prompt));
  console.log(
    `${device.id.padEnd(18)} questions=${quiz.length} unique=${ids.size} ` +
      `facts+gen ok`,
  );
  if (quiz.length < 5 || quiz.length > 20) fail(`${device.id}: ${quiz.length} questions`);
  if (ids.size !== quiz.length) fail(`${device.id}: duplicate prompts`);
  for (const q of quiz) {
    if (q.options.length !== 4) fail(`${device.id}: ${q.options.length} options → ${q.prompt.slice(0, 60)}`);
    if (new Set(q.options).size !== q.options.length)
      fail(`${device.id}: repeated options → ${q.prompt.slice(0, 60)}`);
    if (q.answer < 0 || q.answer >= q.options.length)
      fail(`${device.id}: answer out of range → ${q.prompt.slice(0, 60)}`);
    if (!q.why.trim()) fail(`${device.id}: no why → ${q.prompt.slice(0, 60)}`);
    // The answer must not already be written into the prompt.
    const answer = q.options[q.answer].toLowerCase();
    const prompt = q.prompt.toLowerCase();
    const firstWord = answer.split(/[\s,&]/).find((w) => w.length > 3);
    if (prompt.includes(answer) || (firstWord && prompt.includes(firstWord)))
      fail(`${device.id}: answer leaks → ${q.prompt.slice(0, 70)}`);
  }
}

// Show one full quiz so the wording can be read.
const sample = buildQuiz(
  DEVICE_LIBRARY.devices.find((d) => d.id === "slide-retract-64"),
);
console.log("\n--- sample: slide-retract-64 ---");
sample.forEach((q, i) => {
  console.log(`${i + 1}. ${q.prompt}`);
  q.options.forEach((o, oi) =>
    console.log(`   ${oi === q.answer ? ">" : " "} ${o}`),
  );
  console.log(`   why: ${q.why.slice(0, 90)}`);
});

console.log(bad ? `\n${bad} FAILURES` : "\nall good");
process.exit(bad ? 1 : 0);
