// Validates every file in src/data/, then runs the policy lab matrix check.
// Usage: node scripts/verify-all.mjs
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { isIPv6 } from "node:net";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const scriptsDir = dirname(fileURLToPath(import.meta.url));
const srcDir = resolve(scriptsDir, "../src");
const dataDir = join(srcDir, "data");

const errors = [];
const fail = (message) => errors.push(message);

// --- Loading -------------------------------------------------------------

const moduleUrls = new Map();

// Transpiles a TypeScript module and its relative imports to data: URLs, so Node can import it.
function moduleUrl(path) {
  if (!moduleUrls.has(path)) {
    const { outputText } = ts.transpileModule(readFileSync(path, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    });
    const linked = outputText.replace(
      /^(import .* from )"(\.{1,2}\/[^"]+)";$/gm,
      (_, head, specifier) => `${head}"${moduleUrl(`${resolve(dirname(path), specifier)}.ts`)}";`,
    );
    moduleUrls.set(path, `data:text/javascript;base64,${Buffer.from(linked).toString("base64")}`);
  }
  return moduleUrls.get(path);
}

const load = (...parts) => import(moduleUrl(join(srcDir, ...parts)));

// Reads the string and number unions from content.ts, so the types stay the only source of valid values.
function readUnions() {
  const path = join(srcDir, "types", "content.ts");
  const source = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.ES2022, true);
  const unions = {};
  for (const node of source.statements) {
    if (!ts.isTypeAliasDeclaration(node) || !ts.isUnionTypeNode(node.type)) continue;
    unions[node.name.text] = node.type.types
      .filter((type) => ts.isLiteralTypeNode(type) && ts.isStringLiteral(type.literal))
      .map((type) => type.literal.text);
  }
  return unions;
}

// --- Field checks --------------------------------------------------------

const unions = readUnions();

const text = (value, at) => {
  if (typeof value !== "string" || !value.trim()) fail(`${at}: missing or empty`);
};
const number = (value, at) => {
  if (!Number.isFinite(value)) fail(`${at}: must be a number`);
};
const boolean = (value, at) => {
  if (typeof value !== "boolean") fail(`${at}: must be true or false`);
};
const oneOf = (union) => (value, at) => {
  if (!unions[union]?.length) fail(`content.ts: no string union named ${union}`);
  else if (!unions[union].includes(value)) fail(`${at}: "${value}" is not a valid ${union}`);
};
const literal = (...allowed) => (value, at) => {
  if (!allowed.includes(value)) fail(`${at}: "${value}" is not one of ${allowed.join(", ")}`);
};
const optional = (check) => (value, at) => {
  if (value !== undefined) check(value, at);
};
const shape = (fields) => (value, at) => {
  if (value === null || typeof value !== "object") return fail(`${at}: must be an object`);
  for (const [name, check] of Object.entries(fields)) check(value[name], `${at}.${name}`);
};
const list = (check, { length, uniqueIds = false } = {}) => (value, at) => {
  if (!Array.isArray(value) || value.length === 0) return fail(`${at}: missing or empty`);
  if (length && value.length !== length) fail(`${at}: expected ${length} entries, found ${value.length}`);
  value.forEach((entry, index) => check(entry, `${at}[${index}]`));
  if (uniqueIds && new Set(value.map((entry) => entry?.id)).size !== value.length) fail(`${at}: duplicate option ID`);
};

const entries = (value) => (Array.isArray(value) ? value : []);
const exactlyOne = (items, test, at, label) => {
  const count = entries(items).filter(test).length;
  if (count !== 1) fail(`${at}: expected exactly one ${label}, found ${count}`);
};

const scenario = {
  title: text,
  severity: oneOf("Severity"),
  domainId: oneOf("DomainId"),
  services: list(text),
  summary: text,
  initialMeter: number,
  tabs: list(shape({ id: text, label: text, content: text }), { length: 4, uniqueIds: true }),
  stages: list(
    shape({
      name: text,
      prompt: text,
      choices: list(
        shape({ id: text, text, grade: oneOf("Grade"), scoreDelta: number, meterDelta: number, reasoning: text }),
        { uniqueIds: true },
      ),
    }),
    { length: 4 },
  ),
  takeaways: list(text),
};
const oneOptimalPerStage = (item) =>
  entries(item.stages).forEach((stage, index) =>
    exactlyOne(stage?.choices, (choice) => choice?.grade === "OPTIMAL", `${item.id}.stages[${index}]`, "OPTIMAL choice"),
  );
const oneCorrectOption = (item) => exactlyOne(item.options, (option) => option?.correct === true, item.id, "correct option");

const collections = {
  mcqs: {
    label: "MCQs",
    fields: {
      domainId: oneOf("DomainId"),
      officialDomainId: oneOf("OfficialDomainId"),
      services: list(text),
      prompt: text,
      select: literal(1, 2, 3),
      options: list(shape({ id: text, text, rationale: text }), { uniqueIds: true }),
      correct: list(text),
    },
    extra(item) {
      const answers = new Set(entries(item.correct));
      const optionIds = new Set(entries(item.options).map((option) => option?.id));
      if (answers.size !== item.select || entries(item.correct).length !== item.select) {
        fail(`${item.id}.correct: must list ${item.select} distinct answers`);
      }
      for (const id of answers) if (!optionIds.has(id)) fail(`${item.id}.correct: no option "${id}"`);
    },
  },
  policyLabs: {
    label: "policy labs",
    fields: {
      title: text,
      policyType: text,
      domainId: oneOf("DomainId"),
      brief: text,
      policy: text,
      request: shape({ principal: text, action: text, resource: text, context: text }),
      mode: literal("outcome", "line"),
      correctOutcome: optional(oneOf("Outcome")),
      correctLineIncludes: optional(text),
      decisiveLayer: oneOf("PolicyLayer"),
      layerPrompt: optional(text),
      layerRationale: optional(text),
      steps: list(text),
    },
  },
  examTraps: {
    label: "exam traps",
    fields: {
      title: text,
      columns: list(shape({ name: text, points: list(text) })),
      rule: text,
      scenario: text,
      options: list(shape({ id: text, text, correct: boolean, why: text }), { uniqueIds: true }),
    },
    extra: oneCorrectOption,
  },
  flashcards: {
    label: "flashcards",
    fields: { domainId: oneOf("DomainId"), service: text, prompt: text, answerTitle: text, bullets: list(text) },
  },
  incidents: { label: "incidents", fields: scenario, extra: oneOptimalPerStage },
  audits: { label: "audits", fields: scenario, extra: oneOptimalPerStage },
  logForensics: {
    label: "log-forensics drills",
    fields: {
      title: text,
      source: oneOf("LogSource"),
      domainId: oneOf("DomainId"),
      services: list(text),
      difficulty: literal("INTERMEDIATE", "ADVANCED"),
      prompt: text,
      log: text,
      options: list(shape({ id: text, text, correct: boolean, rationale: text }), { uniqueIds: true }),
      breakdown: list(shape({ field: text, value: text, meaning: text })),
      rootCause: text,
      remediation: text,
      examTip: text,
    },
    extra: oneCorrectOption,
  },
};

// The matrix mirrors policyLabs.ts IDs on purpose; verify-policy-labs.mjs checks it.
const supportFiles = new Set(["domains.ts", "policyLabs.matrix.json"]);

async function checkCollections() {
  const files = readdirSync(dataDir);
  for (const file of files) {
    if (!supportFiles.has(file) && !collections[file.replace(/\.ts$/, "")]) {
      fail(`src/data/${file}: no validation rules; add them to scripts/verify-all.mjs`);
    }
  }

  const owners = new Map();
  const loaded = {};
  for (const [name, { fields, extra }] of Object.entries(collections)) {
    const items = (await load("data", `${name}.ts`))[name];
    loaded[name] = entries(items);
    if (loaded[name].length === 0) fail(`${name}.ts: does not export a non-empty ${name} array`);
    loaded[name].forEach((item, index) => {
      const at = typeof item?.id === "string" && item.id.trim() ? item.id : `${name}[${index}]`;
      text(item?.id, `${at}.id`);
      if (owners.has(item?.id)) fail(`${at}: duplicate ID in ${name}.ts, first used in ${owners.get(item.id)}.ts`);
      else if (item?.id) owners.set(item.id, name);
      shape(fields)(item, at);
      if (item) extra?.(item);
    });
  }
  return { loaded, ids: owners.size };
}

// --- Domain coverage -----------------------------------------------------

function sameMembers(actual, union, label) {
  const expected = unions[union] ?? [];
  const missing = expected.filter((id) => !actual.includes(id));
  const unknown = actual.filter((id) => !expected.includes(id));
  if (missing.length || unknown.length || actual.length !== expected.length) {
    fail(`domains.ts ${label}: does not match ${union} (missing: ${missing}; unknown: ${unknown})`);
  }
}

async function checkCoverage({ mcqs, flashcards }) {
  const { domains, officialExamDomains } = await load("data", "domains.ts");
  const { buildWeightedMock, MOCK_QUESTION_LIMIT: limit } = await load("lib", "mockExam.ts");

  sameMembers(domains.map(({ id }) => id), "DomainId", "domains");
  sameMembers(officialExamDomains.map(({ id }) => id), "OfficialDomainId", "officialExamDomains");
  const totalWeight = officialExamDomains.reduce((sum, { weight }) => sum + weight, 0);
  if (totalWeight !== 100) fail(`domains.ts: official domain weights add up to ${totalWeight}, not 100`);

  for (const { id } of domains) {
    for (const [name, items] of Object.entries({ mcqs, flashcards })) {
      if (!items.some((item) => item?.domainId === id)) fail(`${name}.ts: nothing covers study domain ${id}`);
    }
  }

  // A short domain would be topped up from other domains, which breaks the exam weighting without any error.
  const mock = buildWeightedMock(mcqs);
  if (mock.length !== limit) fail(`mock exam: drew ${mock.length} questions, expected ${limit}`);
  return officialExamDomains.map(({ id, weight }) => {
    const inDomain = (items) => items.filter((question) => question?.officialDomainId === id).length;
    const exact = (limit * weight) / 100;
    const [banked, drawn] = [inDomain(mcqs), inDomain(mock)];
    if (banked < Math.ceil(exact)) fail(`mock exam: ${id} has ${banked} MCQs, needs at least ${Math.ceil(exact)}`);
    if (drawn < Math.floor(exact) || drawn > Math.ceil(exact)) {
      fail(`mock exam: drew ${drawn} ${id} questions, expected about ${exact.toFixed(1)}`);
    }
    return `${id} ${drawn}/${banked}`;
  });
}

// --- Synthetic data hygiene ----------------------------------------------

const toInt = (ip) => ip.split(".").reduce((sum, octet) => sum * 256 + Number(octet), 0);
const allowedRanges = [
  ["10.0.0.0", 8], ["172.16.0.0", 12], ["192.168.0.0", 16], // RFC 1918
  ["192.0.2.0", 24], ["198.51.100.0", 24], ["203.0.113.0", 24], // RFC 5737
  ["127.0.0.0", 8], // loopback
  ["169.254.169.254", 32], // EC2 instance metadata
  ["169.254.169.253", 32], // Amazon DNS server
  ["169.254.169.123", 32], // Amazon Time Sync Service
  ["169.254.170.2", 32], // ECS task credentials
].map(([base, prefix]) => ({ base: toInt(base), size: 2 ** (32 - prefix), prefix }));

function isAllowedIPv4(ip, prefix = 32) {
  if (ip === "0.0.0.0") return prefix === 0 || prefix === 32;
  const value = toInt(ip);
  return allowedRanges.some((range) => prefix >= range.prefix && value >= range.base && value < range.base + range.size);
}

// Unspecified, loopback, RFC 3849 documentation, unique local, and link-local.
const isAllowedIPv6 = (ip) => /^(::1?|2001:0?db8:.*|f[cd][0-9a-f]{2}:.*|fe80:.*)$/i.test(ip);

const hygieneRules = [
  {
    // AWS example keys contain EXAMPLE. Temporary-key samples in this repo may also use FAKE.
    pattern: /(?<![A-Z0-9])(AKIA|ASIA)[A-Z0-9]{12,}/g,
    isBad: ([key, prefix]) => !(prefix === "AKIA" ? /EXAMPLE/ : /EXAMPLE|FAKE/).test(key),
    // Keep a possible live credential out of build logs.
    describe: ([, prefix]) => `real-looking ${prefix} access key ID`,
  },
  {
    pattern: /secret_?access_?key\\?["']?\s*[:=]\s*\\?["']?([A-Za-z0-9/+]{40})(?![A-Za-z0-9/+])/gi,
    isBad: ([, secret]) => !/EXAMPLE/.test(secret),
    describe: () => "real-looking secret access key",
  },
  { pattern: /-----BEGIN [A-Z ]*PRIVATE KEY/g, isBad: () => true, describe: () => "private key block" },
  {
    pattern: /(?<![\d.])(\d{1,3}(?:\.\d{1,3}){3})(?:\/(\d{1,2})(?!\d))?(?!\.?\d)/g,
    isBad: ([, ip, prefix]) =>
      ip.split(".").every((octet) => Number(octet) <= 255) && !isAllowedIPv4(ip, prefix && Number(prefix)),
    describe: ([match]) => `IP ${match} is not RFC 5737, RFC 1918, or a documented AWS address`,
  },
  {
    pattern: /(?<![\w:])[0-9a-f:]{2,39}(?![\w:])/gi,
    isBad: ([ip]) => isIPv6(ip) && !isAllowedIPv6(ip),
    describe: ([ip]) => `IPv6 address ${ip} is not RFC 3849 or private`,
  },
];

function checkHygiene() {
  const files = readdirSync(dataDir);
  for (const file of files) {
    readFileSync(join(dataDir, file), "utf8").split(/\r?\n/).forEach((line, index) => {
      for (const { pattern, isBad, describe } of hygieneRules) {
        for (const match of line.matchAll(pattern)) {
          if (isBad(match)) fail(`src/data/${file}:${index + 1}: ${describe(match)}`);
        }
      }
    });
  }
  return files.length;
}

// --- Run -----------------------------------------------------------------

const summary = [];
try {
  const scanned = checkHygiene();
  const { loaded, ids } = await checkCollections();
  const coverage = await checkCoverage(loaded);
  const counts = Object.entries(collections).map(([name, { label }]) => `${loaded[name].length} ${label}`);
  summary.push(
    `Content: ${counts.join(", ")}.`,
    `IDs: ${ids} unique across ${counts.length} collections.`,
    `Mock exam (drawn/bank): ${coverage.join(", ")}.`,
    `Hygiene: ${scanned} files scanned, no real-looking keys, secrets, or public IPs.`,
  );
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}

const policyLabs = spawnSync(process.execPath, [join(scriptsDir, "verify-policy-labs.mjs")], { stdio: "inherit" });
if (policyLabs.status !== 0) fail("verify-policy-labs.mjs failed");

if (errors.length > 0) {
  console.error(`Data verification failed (${errors.length}):`);
  for (const message of errors) console.error(`  - ${message}`);
  process.exitCode = 1;
} else {
  for (const line of summary) console.log(line);
  console.log("verify:all OK");
}
