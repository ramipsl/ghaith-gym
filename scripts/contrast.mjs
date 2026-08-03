/** WCAG contrast for every foreground/background pairing the site uses. */
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

const lum = (h) => {
  const [r, g, b] = hex(h).map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

const C = {
  ink: "#080a0a",
  graphite: "#151818",
  raised: "#1c2020",
  signal: "#f2d20a",
  signalHot: "#ffe500",
  bone: "#f3f0e8",
  sage: "#9da3a0",
};

const pairs = [
  ["bone on ink", C.bone, C.ink, "body text"],
  ["bone on graphite", C.bone, C.graphite, "body text"],
  ["bone on raised", C.bone, C.raised, "body text"],
  ["sage on ink", C.sage, C.ink, "secondary text"],
  ["sage on graphite", C.sage, C.graphite, "secondary text"],
  ["signal on ink", C.signal, C.ink, "accent text + labels"],
  ["signal on graphite", C.signal, C.graphite, "accent text"],
  ["ink on signal", C.ink, C.signal, "primary button"],
  ["ink on signalHot", C.ink, C.signalHot, "primary button hover"],
  ["signalHot on ink", C.signalHot, C.ink, "focus ring"],
];

let fail = 0;
for (const [name, fg, bg, use] of pairs) {
  const r = ratio(fg, bg);
  const aaNormal = r >= 4.5;
  const aaLarge = r >= 3;
  if (!aaNormal) fail += 1;
  console.log(
    `${r.toFixed(2).padStart(6)}:1  ${aaNormal ? "AA  " : aaLarge ? "AA-lg" : "FAIL"}  ${name.padEnd(22)} ${use}`,
  );
}
console.log(
  fail === 0
    ? "\nAll pairs pass AA at normal text size."
    : `\n${fail} pair(s) below 4.5:1`,
);
