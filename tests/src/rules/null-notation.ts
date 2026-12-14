import assert from "node:assert";
import { Linter, RuleTester } from "eslint";
import rule from "../../../src/rules/null-notation.ts";
import { loadTestCases } from "../../utils/utils.ts";
import plugin from "../../../src/index.ts";

const tester = new RuleTester({ plugins: { yml: plugin } });

function errorAt(line: number, column: number, raw: string) {
  return {
    messageId: "wrongNotation",
    line,
    column,
    endLine: line,
    endColumn: column + raw.length,
  };
}

const invalid: RuleTester.InvalidTestCase[] = [
  {
    code: "one: &n ~  # keep ~\r\ntwo: *n\r\n",
    options: [{}],
    output: "one: &n null  # keep ~\r\ntwo: *n\r\n",
    errors: [errorAt(1, 9, "~")],
  },
  {
    // Expanding this key would move the colon from offset 1023 to 1026.
    code: `[${"a".repeat(1018)}, ~]: value\n`,
    output: null,
    errors: [errorAt(1, 1022, "~")],
  },
  {
    // Whitespace before the colon counts towards the implicit key limit.
    code: `~${" ".repeat(1021)}: value\n`,
    output: null,
    errors: [errorAt(1, 1, "~")],
  },
  {
    code: `~${" ".repeat(1020)}: value\n`,
    output: `null${" ".repeat(1020)}: value\n`,
    errors: [errorAt(1, 1, "~")],
  },
  {
    code: "&key ~: value\n---\n? [{inner: ~}]\n: ~\n",
    output: "&key ~: value\n---\n? [{inner: ~}]\n: null\n",
    errors: [errorAt(1, 6, "~"), errorAt(3, 12, "~"), errorAt(4, 3, "~")],
  },
  {
    code: "[Null]: value\n",
    output: "[null]: value\n",
    errors: [errorAt(1, 2, "Null")],
  },
  {
    code: "[NULL]: value\n",
    options: [{ prefer: "~" }],
    output: "[~]: value\n",
    errors: [errorAt(1, 2, "NULL")],
  },
];

function documents(raw: string) {
  return `${raw}
---
${raw}: value
---
? ${raw}
: value
---
- {${raw}: text}
- key: [${raw}]
`;
}

for (const [prefer, other] of [
  ["null", "~"],
  ["~", "null"],
]) {
  const options = [{ prefer }];
  invalid.push({
    code: documents(other),
    options,
    output: documents(prefer),
    errors: [
      errorAt(1, 1, other),
      errorAt(3, 1, other),
      errorAt(5, 3, other),
      errorAt(8, 4, other),
      errorAt(9, 9, other),
    ],
  });

  invalid.push({
    code: `- ${other}\n- Null\n- NULL\n- ${prefer}\n`,
    languageOptions: { parserOptions: { defaultYAMLVersion: "1.1" } },
    options,
    output: `- ${prefer}\n`.repeat(4),
    errors: [
      errorAt(1, 3, other),
      errorAt(2, 3, "Null"),
      errorAt(3, 3, "NULL"),
    ],
  });

  for (const directive of ["", "%YAML 1.1\n---\n", "%YAML 1.2\n---\n"]) {
    const line = directive ? 3 : 1;
    invalid.push({
      code: `${directive}[Null, NULL, ${other}, ${prefer}]\n`,
      options,
      output: `${directive}[${prefer}, ${prefer}, ${prefer}, ${prefer}]\n`,
      errors: [
        errorAt(line, 2, "Null"),
        errorAt(line, 8, "NULL"),
        errorAt(line, 14, other),
      ],
    });
  }
}

const cases = loadTestCases(
  "null-notation",
  {},
  {
    valid: [{ filename: "test.js", code: "const value = null;" }],
    invalid: invalid.map((test) => ({ ...test, language: "yml/yaml" })),
  },
);
tester.run("null-notation", rule, cases);

describe("yml/null-notation", () => {
  const linter = new Linter();

  it("is registered without changing any presets", () => {
    assert.strictEqual(plugin.rules["null-notation"], rule);
    for (const configs of Object.values(plugin.configs)) {
      for (const config of configs) {
        assert.strictEqual(config.rules?.["yml/null-notation"], undefined);
      }
    }
  });

  for (const options of [
    [null],
    ["null"],
    ["~"],
    [{ prefer: null }],
    [{ prefer: "Null" }],
    [{ prefer: "NULL" }],
    [{ prefer: "empty" }],
    [{ prefer: "~", extra: true }],
    [{}, {}],
  ]) {
    it(`rejects ${JSON.stringify(options)}`, () => {
      assert.throws(
        () =>
          linter.verify("~", {
            plugins: { yml: plugin },
            language: "yml/yaml",
            rules: { "yml/null-notation": ["error", ...options] },
          }),
        /yml\/null-notation/u,
      );
    });
  }

  it("leaves missing values to no-empty-mapping-value", () => {
    const messages = linter.verify("one:\ntwo: ~\nthree: null\n", {
      plugins: { yml: plugin },
      language: "yml/yaml",
      rules: {
        "yml/null-notation": "error",
        "yml/no-empty-mapping-value": "error",
      },
    });
    assert.deepStrictEqual(
      messages.map((m) => [m.ruleId, m.messageId, m.line, m.column]),
      [
        ["yml/no-empty-mapping-value", "unexpectedEmpty", 1, 1],
        ["yml/null-notation", "wrongNotation", 2, 6],
      ],
    );
  });

  it("reparses every output with the same settings without further fixes", () => {
    for (const test of cases.invalid) {
      const output = test.output ?? test.code;
      const result = linter.verifyAndFix(
        output,
        {
          files: ["**/*.*"],
          plugins: { yml: plugin },
          ...(test.language ? { language: test.language } : {}),
          languageOptions: test.languageOptions ?? {},
          rules: { "yml/null-notation": ["error", ...(test.options ?? [])] },
        },
        test.filename ?? "test.yml",
      );
      assert.ok(!result.messages.some((m) => m.fatal), output);
      assert.strictEqual(result.fixed, false, output);
      assert.strictEqual(result.output, output);
    }
  });
});
