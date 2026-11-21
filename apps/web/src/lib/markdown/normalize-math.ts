type MathNode = {
  type?: string;
  lang?: string | null;
  value?: unknown;
  children?: MathNode[];
};

export function normalizeMathDigits(value: string): string {
  return value.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (digit) => {
    const codePoint = digit.charCodeAt(0);
    return String(codePoint >= 0x06f0 ? codePoint - 0x06f0 : codePoint - 0x0660);
  });
}

export function remarkNormalizeMathDigits() {
  return (tree: MathNode) => {
    const visit = (node: MathNode) => {
      const isMathNode = node.type === "math" || node.type === "inlineMath";
      const isMathCode =
        node.type === "code" && /^(math|latex)(?:\s|$)/i.test(node.lang || "");

      if ((isMathNode || isMathCode) && typeof node.value === "string") {
        node.value = normalizeMathDigits(node.value);
      }

      node.children?.forEach(visit);
    };

    visit(tree);
  };
}
