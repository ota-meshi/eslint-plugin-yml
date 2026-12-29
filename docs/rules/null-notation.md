---
pageClass: "rule-details"
sidebarDepth: 0
title: "yml/null-notation"
description: "enforce consistent notation for explicit null values"
---

# yml/null-notation

> enforce consistent notation for explicit null values

- :exclamation: <badge text="This rule has not been released yet." vertical="middle" type="error"> **_This rule has not been released yet._** </badge>
- :wrench: The `--fix` option on the [command line](https://eslint.org/docs/user-guide/command-line-interface#fixing-problems) can automatically fix some of the problems reported by this rule.

## :book: Rule Details

YAML accepts `null`, `Null`, `NULL` and `~` as explicit null values. This rule
requires a single spelling for plain null scalars, including mapping keys and
sequence entries.

<eslint-code-block fix>

<!-- eslint-skip -->

```yaml
# eslint yml/null-notation: 'error'

# ✓ GOOD
one:
two: null
three: "Null"

# ✗ BAD
four: ~
five: [Null, NULL]
```

</eslint-code-block>

The rule leaves empty keys, values, sequence entries and documents alone.
Use [yml/no-empty-mapping-value] to require a value after a mapping key.

The rule ignores strings, aliases and explicitly tagged nodes, including the
contents of tagged collections. It checks an untagged anchored value at its
definition.

The rule reports `~` without expanding it to `null` inside a collection used
as a mapping key or in an anchored key. It also skips the fix if the extra
characters would push the colon past YAML's 1024-character limit for implicit
keys.

## :wrench: Options

```yaml
yml/null-notation:
  - error
  - prefer: "null" # or "~"
```

- `prefer` accepts `"null"` (default) or `"~"`. Quote both options in YAML so they are read as strings.

<eslint-code-block fix>

<!-- eslint-skip -->

```yaml
# eslint yml/null-notation: ["error", { "prefer": "~" }]

# ✓ GOOD
one: ~
two: &value ~
three: *value

# ✗ BAD
four: [null, Null, NULL]
```

</eslint-code-block>

## :couple: Related rules

- [yml/no-empty-key]
- [yml/no-empty-mapping-value]
- [yml/no-empty-sequence-entry]
- [yml/require-string-key]

[yml/no-empty-key]: ./no-empty-key.md
[yml/no-empty-mapping-value]: ./no-empty-mapping-value.md
[yml/no-empty-sequence-entry]: ./no-empty-sequence-entry.md
[yml/require-string-key]: ./require-string-key.md

## :mag: Implementation

- [Rule source](https://github.com/ota-meshi/eslint-plugin-yml/blob/master/src/rules/null-notation.ts)
- [Test source](https://github.com/ota-meshi/eslint-plugin-yml/blob/master/tests/src/rules/null-notation.ts)
- [Test fixture sources](https://github.com/ota-meshi/eslint-plugin-yml/tree/master/tests/fixtures/rules/null-notation)
