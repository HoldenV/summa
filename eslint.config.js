const js = require("@eslint/js");
const tseslint = require("typescript-eslint");
const prettierConfig = require("eslint-config-prettier");

const noCommentsPlugin = {
  rules: {
    "no-comments": {
      meta: { type: "suggestion", fixable: "code", schema: [] },
      create(context) {
        const sourceCode = context.sourceCode ?? context.getSourceCode();
        const DIRECTIVE_PATTERN =
          /^\s*(eslint-disable|eslint-enable|@ts-expect-error|@ts-ignore|@ts-nocheck|@ts-check)/;
        return {
          Program() {
            for (const comment of sourceCode.getAllComments()) {
              const text = comment.value;
              if (DIRECTIVE_PATTERN.test(text)) continue;
              context.report({
                loc: comment.loc,
                message: "Comments are not allowed.",
                fix(fixer) {
                  const src = sourceCode.getText();
                  const [start, end] = comment.range;
                  const lineStart = src.lastIndexOf("\n", start - 1) + 1;
                  const lineEndIdx = src.indexOf("\n", end);
                  const lineEnd = lineEndIdx === -1 ? src.length : lineEndIdx;
                  const before = src.slice(lineStart, start);
                  const after = src.slice(end, lineEnd);
                  if (before.trim() === "" && after.trim() === "") {
                    return fixer.removeRange([
                      lineStart,
                      lineEnd === src.length ? lineEnd : lineEnd + 1,
                    ]);
                  }
                  let removeStart = start;
                  while (
                    removeStart > lineStart &&
                    (src[removeStart - 1] === " " || src[removeStart - 1] === "\t")
                  ) {
                    removeStart--;
                  }
                  return fixer.removeRange([removeStart, end]);
                },
              });
            }
          },
        };
      },
    },
  },
};

module.exports = [
  {
    ignores: [
      "node_modules/**",
      ".expo/**",
      ".agents/**",
      ".kilo/**",
      ".venv/**",
      "venv/**",
      "__pycache__/**",
      "dist/**",
      "coverage/**",
      ".firebase/**",
      ".scannerwork/**",
      "ios/**",
      "android/**",
      ".vscode/**",
      ".idea/**",
      "skills-lock.json",
      "eslint.config.js",
      "firebase/**",
      "assets/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    files: ["**/*.js", "**/*.cjs", "**/*.mjs"],
    ...tseslint.configs.disableTypeChecked,
  },
  {
    files: ["**/*.ts", "**/*.tsx"],
    plugins: { custom: noCommentsPlugin },
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: __dirname,
      },
    },
    rules: {
      "custom/no-comments": "error",
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": [
        "error",
        {
          checksVoidReturn: {
            arguments: false,
            attributes: false,
          },
        },
      ],
      "@typescript-eslint/consistent-type-imports": [
        "error",
        {
          prefer: "type-imports",
          fixStyle: "separate-type-imports",
        },
      ],
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/ban-ts-comment": [
        "error",
        {
          "ts-ignore": "allow-with-description",
          "ts-expect-error": "allow-with-description",
          "ts-nocheck": true,
          "ts-check": false,
          minimumDescriptionLength: 10,
        },
      ],
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-return": "off",
      "@typescript-eslint/no-confusing-void-expression": "off",
      "@typescript-eslint/no-deprecated": "off",
      "@typescript-eslint/no-non-null-assertion": "off",
      "@typescript-eslint/no-unnecessary-condition": "off",
      "@typescript-eslint/no-unnecessary-type-arguments": "off",
      "@typescript-eslint/require-await": "off",
      "@typescript-eslint/restrict-template-expressions": "off",
    },
  },
  {
    files: ["src/domain/**/*.ts", "src/domain/**/*.tsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            "react-native",
            "firebase/*",
            "firebase",
            "**/state/**",
            "**/ui/**",
            "**/data/**",
            "**/app/**",
          ],
        },
      ],
    },
  },
  {
    files: ["src/data/**/*.ts", "src/data/**/*.tsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: ["**/ui/**", "**/state/**", "**/app/**"],
        },
      ],
    },
  },
  {
    files: ["src/state/**/*.ts", "src/state/**/*.tsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: ["**/ui/**", "**/app/**"],
        },
      ],
    },
  },
  {
    files: ["src/ui/**/*.ts", "src/ui/**/*.tsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: ["**/app/**"],
        },
      ],
    },
  },
  {
    files: ["tests/**/*.ts", "tests/**/*.tsx"],
    rules: {
      "@typescript-eslint/no-floating-promises": "off",
    },
  },
  {
    files: ["scripts/**/*.mjs"],
    languageOptions: {
      globals: {
        console: "readonly",
        process: "readonly",
      },
    },
  },
  prettierConfig,
];
