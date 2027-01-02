// Checks src/data/policyLabs.ts against src/data/policyLabs.matrix.json.
// Usage: node scripts/verify-policy-labs.mjs [labs.ts] [matrix.json]
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const SUPPORTED_SCHEMA = "1.0.0";

// Kept here rather than in the matrix, so a matrix edit cannot hide lost coverage.
// Each test stops a tag from counting as coverage on a lab that does not exercise that case.
const requiredCategories = {
  "explicit-deny": (row) => row.expectedAnswer === "explicit-deny",
  "role-session-arn": (row) => row.decisiveLayer === "Direct Role-Session ARN Grant",
  "permissions-boundary": (row) => row.decisiveLayer === "Permissions Boundary",
  "sts-session-policy": (row) => row.decisiveLayer === "STS Session Policy",
  "kms-root-delegation": (row) => row.decisiveLayer === "KMS Key Policy",
};

const defaultPath = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const labsPath = process.argv[2] ?? defaultPath("../src/data/policyLabs.ts");
const matrixPath = process.argv[3] ?? defaultPath("../src/data/policyLabs.matrix.json");

const errors = [];
const fail = (message) => errors.push(message);

async function loadLabs() {
  const { outputText } = ts.transpileModule(readFileSync(labsPath, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  const module = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
  if (!Array.isArray(module.policyLabs)) throw new Error("policyLabs.ts does not export a policyLabs array");
  return module.policyLabs;
}

function indexById(rows, source) {
  const index = new Map();
  for (const row of rows) {
    if (typeof row?.id !== "string" || !row.id) fail(`${source}: entry without an id`);
    else if (index.has(row.id)) fail(`${source}: duplicate lab ID ${row.id}`);
    else index.set(row.id, row);
  }
  return index;
}

function checkLab(lab, row) {
  const answer = lab.mode === "line" ? lab.correctLineIncludes : lab.correctOutcome;
  if (!answer) fail(`${lab.id}: no correct answer defined for mode "${lab.mode}"`);
  if (!lab.decisiveLayer) fail(`${lab.id}: no decisiveLayer defined`);
  if (lab.mode !== row.mode) fail(`${lab.id}: mode is "${lab.mode}", matrix expects "${row.mode}"`);
  if (answer !== row.expectedAnswer) fail(`${lab.id}: answer is "${answer}", matrix expects "${row.expectedAnswer}"`);
  if (lab.decisiveLayer !== row.decisiveLayer) {
    fail(`${lab.id}: decisiveLayer is "${lab.decisiveLayer}", matrix expects "${row.decisiveLayer}"`);
  }
  if (lab.mode === "line" && answer) {
    const matches = lab.policy.split("\n").filter((line) => line.includes(answer)).length;
    if (matches !== 1) fail(`${lab.id}: "${answer}" must match exactly one policy line, found ${matches}`);
  }
}

function checkCategories(rows) {
  const coverage = new Map(Object.keys(requiredCategories).map((category) => [category, 0]));
  for (const row of rows) {
    if (!Array.isArray(row.categories) || row.categories.length === 0) {
      fail(`${row.id}: matrix row needs at least one category`);
      continue;
    }
    for (const category of new Set(row.categories)) {
      const exercises = requiredCategories[category];
      if (!exercises) continue;
      if (exercises(row)) coverage.set(category, coverage.get(category) + 1);
      else fail(`${row.id}: tagged "${category}" but its expected answer or layer does not exercise it`);
    }
  }
  for (const [category, count] of coverage) {
    if (count === 0) fail(`required category "${category}" has zero coverage`);
  }
  return coverage;
}

try {
  const labs = await loadLabs();
  const matrix = JSON.parse(readFileSync(matrixPath, "utf8"));
  if (matrix.schemaVersion !== SUPPORTED_SCHEMA) {
    fail(`matrix schemaVersion is "${matrix.schemaVersion}", this script supports "${SUPPORTED_SCHEMA}"`);
  }
  if (!Array.isArray(matrix.labs)) throw new Error("matrix has no labs array");

  const labIndex = indexById(labs, "policyLabs.ts");
  const rowIndex = indexById(matrix.labs, "matrix");
  for (const [id, lab] of labIndex) {
    const row = rowIndex.get(id);
    if (row) checkLab(lab, row);
    else fail(`${id}: missing from the matrix`);
  }
  for (const id of rowIndex.keys()) {
    if (!labIndex.has(id)) fail(`${id}: in the matrix but not in policyLabs.ts`);
  }
  const coverage = checkCategories(rowIndex.values());

  if (errors.length === 0) {
    console.log(`Policy labs OK: ${labIndex.size} labs match matrix v${matrix.schemaVersion}.`);
    console.log(`Coverage: ${[...coverage].map(([category, count]) => `${category} ${count}`).join(", ")}.`);
  }
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}

if (errors.length > 0) {
  console.error(`Policy lab verification failed (${errors.length}):`);
  for (const message of errors) console.error(`  - ${message}`);
  process.exitCode = 1;
}
