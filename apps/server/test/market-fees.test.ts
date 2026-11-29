import assert from "node:assert/strict";
import { MARKET_FEES, splitSaleProceeds } from "@bb/shared";
assert.equal(MARKET_FEES.totalFeeBps, 350); assert.equal(MARKET_FEES.affiliateShareBps, 175);
for (const gross of [0, 1, 28, 29, 57, 58, 9999, 10_001, 200_000_000, Number.MAX_SAFE_INTEGER]) {
  for (const affiliate of [false, true]) {
    const split = splitSaleProceeds(gross, affiliate);
    const fee = BigInt(gross) * 350n / 10000n;
    assert.equal(BigInt(split.sellerNet) + BigInt(split.platformFee) + BigInt(split.affiliateFee), BigInt(gross));
    assert.equal(BigInt(split.sellerNet), BigInt(gross) - fee);
    assert.equal(BigInt(split.affiliateFee), affiliate ? fee / 2n : 0n);
  }
}
for (const invalid of [-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) assert.throws(() => splitSaleProceeds(invalid, true));
assert.deepEqual(splitSaleProceeds(200_000_000, true), { sellerNet: 193_000_000, platformFee: 3_500_000, affiliateFee: 3_500_000 });
console.log("✅ Market fees: exact 350bps, 175/175 split, odd lamports, conservation through MAX_SAFE_INTEGER, invalid amount guards");
