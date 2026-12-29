import type { AST } from "yaml-eslint-parser";
import { createRule } from "../utils/index.js";
import { isColon, isQuestion } from "../utils/ast-utils.js";

export default createRule("null-notation", {
  meta: {
    docs: {
      description: "enforce consistent notation for explicit null values",
      categories: null,
      extensionRule: false,
      layout: false,
    },
    fixable: "code",
    schema: [
      {
        type: "object",
        properties: {
          prefer: { enum: ["null", "~"] },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      wrongNotation: "Expected `{{prefer}}` instead of `{{actual}}`.",
    },
    type: "layout",
  },
  create(context) {
    const sourceCode = context.sourceCode;
    if (!sourceCode.parserServices?.isYAML) {
      return {};
    }
    const prefer: "null" | "~" = context.options[0]?.prefer ?? "null";

    /** Only expand bare scalar keys that still fit the implicit key limit. */
    function canExpandKey(pair: AST.YAMLPair, node: AST.YAMLPlainScalar) {
      if (pair.key !== node) {
        // The scalar is inside a collection or a key with metadata.
        return false;
      }
      if (isQuestion(sourceCode.getFirstToken(pair))) {
        return true;
      }
      const colon = sourceCode.getTokenAfter(node);
      return (
        !isColon(colon) ||
        prefer.length + (colon.range[0] - node.range[1]) <= 1024
      );
    }

    return {
      YAMLScalar(node) {
        if (
          node.style !== "plain" ||
          node.value !== null ||
          node.raw === prefer ||
          !["null", "Null", "NULL", "~"].includes(node.raw)
        ) {
          return;
        }

        let canFix =
          Boolean(node.range) &&
          node.range[0] >= 0 &&
          node.range[1] - node.range[0] === node.raw.length &&
          sourceCode.getText(node) === node.raw;
        for (
          let child: AST.YAMLNode = node;
          child.parent;
          child = child.parent
        ) {
          const parent: AST.YAMLNode = child.parent;
          if (parent.type === "YAMLWithMeta" && parent.tag) {
            return;
          }
          if (
            parent.type === "YAMLPair" &&
            parent.key === child &&
            prefer.length > node.raw.length
          ) {
            canFix &&= canExpandKey(parent, node);
          }
        }

        context.report({
          node,
          messageId: "wrongNotation",
          data: { prefer, actual: node.raw },
          fix(fixer) {
            return canFix ? fixer.replaceText(node, prefer) : null;
          },
        });
      },
    };
  },
});
