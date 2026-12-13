import fs from "node:fs";

function loadEnv() {
  if (fs.existsSync(".env") && typeof (process as any).loadEnvFile === "function") {
    (process as any).loadEnvFile(".env");
  }
}

async function main() {
  loadEnv();
  const { runAgentStream } = await import("../server/agent/run");
  const { listActions } = await import("../server/db/queries");

  const goal =
    process.argv[2] ||
    "ابحث عن أكثر منتج راكد في المتجر، واقترح عرض تصفية مناسب مع نص إعلاني قصير.";

  console.log("GOAL:", goal);
  const t0 = Date.now();
  let steps = 0;
  let tools = 0;
  let text = "";
  for await (const ev of runAgentStream(goal)) {
    if (ev.type === "reasoning") console.log("  ·", ev.text.slice(0, 90));
    else if (ev.type === "tool_start") {
      tools += 1;
      console.log("  🔧", ev.name, JSON.stringify(ev.input).slice(0, 100));
    } else if (ev.type === "assistant") text = ev.text;
    else if (ev.type === "done") steps = ev.steps;
    else if (ev.type === "error") console.log("  ⚠️", ev.message);
  }
  const dt = ((Date.now() - t0) / 1000).toFixed(1);

  console.log("\n=== AGENT TEXT ===\n" + text);
  console.log(`\n=== STEPS: ${steps} | TOOLS: ${tools} | ${dt}s ===`);
  console.log("\n=== PENDING ACTIONS ===");
  console.log(JSON.stringify(listActions("pending"), null, 2));
}

main().catch((e) => {
  console.error("AGENT CHECK FAILED:", e?.stack || e);
  process.exit(1);
});
