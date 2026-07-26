import fs from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const configs = [
  { genFile: "_gen1.mjs", topicId: "metals_ores_occurrence", topicName: "Natural Occurrence of Metals, Minerals & Ores", outFile: "metals_ores_occurrence.json",
    drop: [
      "GATE-level concept: Ellingham diagram ka relevance metal occurrence/extraction ke study me kya hai?",
      "Sulfide ores (jaise Galena, Chalcopyrite, Zinc blende) ki concentration ke liye kaunsi method sabse commonly aur effectively use hoti hai (concept, is topic se related basic knowledge)?",
      "Concluding conceptual question: Chemistry ki drishti se, 'metallurgy' ka scope 'sirf ore se metal nikalna' tak simit hai ya usse aage bhi jaata hai?",
    ],
  },
  { genFile: "_gen2.mjs", topicId: "metallurgy_principles_extraction", topicName: "Metallurgy Principles - Gangue, Flux & Slag", outFile: "metallurgy_principles_extraction.json" },
  { genFile: "_gen3.mjs", topicId: "extraction_al_fe_cu", topicName: "Extraction of Aluminium, Iron & Copper", outFile: "extraction_al_fe_cu.json" },
];

const LETTERS = ["A", "B", "C", "D"];

// Move the correct-answer index of `item` from its current position to `newIndex`,
// swapping the two option texts and relabeling any "Option X" reference in the
// explanation that pointed at the option now being displaced.
function moveCorrect(item, newIndex) {
  const oldIndex = item.c;
  if (newIndex === oldIndex) return;
  const tmp = item.o[oldIndex];
  item.o[oldIndex] = item.o[newIndex];
  item.o[newIndex] = tmp;
  const oldLabel = `Option ${LETTERS[newIndex]}`;
  const newLabel = `Option ${LETTERS[oldIndex]}`;
  item.e = item.e.split(oldLabel).join(newLabel);
  item.c = newIndex;
}

function rebalance(arr) {
  const n = arr.length;
  const base = Math.floor(n / 4);
  const rem = n % 4;
  const targets = [0, 1, 2, 3].map((i) => base + (i < rem ? 1 : 0));
  const counts = [0, 0, 0, 0];
  arr.forEach((x) => counts[x.c]++);
  // Greedily move items from over-represented indices to under-represented ones.
  for (const item of arr) {
    const over = counts[item.c] > targets[item.c];
    if (!over) continue;
    const underIdx = [0, 1, 2, 3].find((i) => counts[i] < targets[i]);
    if (underIdx === undefined) continue;
    counts[item.c]--;
    moveCorrect(item, underIdx);
    counts[underIdx]++;
  }
  return counts;
}

for (const cfg of configs) {
  const genPath = path.join(__dirname, cfg.genFile);
  if (!fs.existsSync(genPath)) {
    console.log(`SKIP (not found yet): ${cfg.genFile}`);
    continue;
  }
  const mod = await import(`${pathToFileURL(genPath).href}?t=${Date.now()}`);
  let arr = mod.default;

  if (Array.isArray(cfg.drop) && cfg.drop.length) {
    const before = arr.length;
    arr = arr.filter((item) => !cfg.drop.includes(item.q));
    console.log(`Dropped ${before - arr.length} question(s) from ${cfg.genFile} (requested ${cfg.drop.length})`);
  }

  // Validation
  const errors = [];
  if (arr.length !== 80) errors.push(`Expected 80 questions, got ${arr.length}`);
  const seenQ = new Set();
  arr.forEach((item, idx) => {
    if (![0, 1, 2, 3].includes(item.c)) errors.push(`Q${idx + 1}: invalid correctIndex ${item.c}`);
    if (!Array.isArray(item.o) || item.o.length !== 4) errors.push(`Q${idx + 1}: options length != 4`);
    if (seenQ.has(item.q)) errors.push(`Q${idx + 1}: duplicate question text`);
    seenQ.add(item.q);
    if (!item.q || !item.e) errors.push(`Q${idx + 1}: missing question or explanation`);
  });

  const countsArr = rebalance(arr);
  const counts = { 0: countsArr[0], 1: countsArr[1], 2: countsArr[2], 3: countsArr[3] };

  const questions = arr.map((item, idx) => ({
    id: `chem_${cfg.topicId}_q${idx + 1}`,
    question: item.q,
    options: item.o,
    correctIndex: item.c,
    explanation: item.e,
  }));

  const outObj = {
    unit: "chem_u4",
    unitName: "Engineering Materials",
    topic: cfg.topicId,
    topicName: cfg.topicName,
    questions,
  };

  const outPath = path.join(__dirname, cfg.outFile);
  fs.writeFileSync(outPath, JSON.stringify(outObj, null, 2), "utf-8");

  console.log(`\n=== ${cfg.outFile} ===`);
  console.log(`Questions written: ${questions.length}`);
  console.log(`correctIndex distribution:`, counts);
  if (errors.length) {
    console.log(`ERRORS (${errors.length}):`);
    errors.forEach((e) => console.log("  - " + e));
  } else {
    console.log("No validation errors.");
  }
}
