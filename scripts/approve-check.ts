import fs from "node:fs";

function loadEnv() {
  if (fs.existsSync(".env") && typeof (process as any).loadEnvFile === "function") {
    (process as any).loadEnvFile(".env");
  }
}

async function main() {
  loadEnv();
  const { listActions, getProduct } = await import("../server/db/queries");
  const { approveAction } = await import("../server/actions/execute");

  const pending = listActions("pending");
  if (!pending.length) {
    console.log("No pending actions to approve.");
    return;
  }
  const a = pending[0];
  const before = getProduct(a.productId);
  console.log(`Approving ${a.id} (${a.productId}) newPrice=${a.newPrice} ...`);

  const r = await approveAction(a.id);
  const after = getProduct(a.productId);

  console.log("RESULT:", JSON.stringify(r, null, 2));
  console.log(`PRICE  before=${before?.sellingPrice}  after=${after?.sellingPrice}`);
  console.log(`STATUS ${after ? "product updated" : "?"}`);
}

main().catch((e) => {
  console.error("APPROVE CHECK FAILED:", e?.stack || e);
  process.exit(1);
});