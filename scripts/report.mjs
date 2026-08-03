/** Pretty-prints a shoot.mjs JSON report from stdin. */
let raw = "";
process.stdin.on("data", (c) => (raw += c));
process.stdin.on("end", () => {
  let json;
  try {
    json = JSON.parse(raw);
  } catch {
    console.log(raw.slice(0, 2000));
    return;
  }
  console.log("label:", json.label, "lang:", json.lang, "height:", json.total);
  console.log("console errors:", JSON.stringify(json.errors));
  const overflow = json.report.filter((r) => r.overflowX);
  console.log("horizontal overflow frames:", overflow.length);
  for (const row of json.report) {
    const cells = row.scenes
      .map(
        (s) =>
          `${s.id}: p=${s.p.toFixed(3)} t=${s.ct.toFixed(2)}/${s.dur.toFixed(2)}`,
      )
      .join("  |  ");
    console.log(`y=${String(row.y).padStart(6)}  ${cells}`);
  }
});
