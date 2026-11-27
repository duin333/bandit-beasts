// X2: vật phẩm bán bằng SOL chỉ dùng được khi ví đã mua (server giữ sổ, bền qua khởi động lại).
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.COSSTORE_FILE = join(mkdtempSync(join(tmpdir(), "cos-")), "c.json");
const { grant, mayUse, ownedBy } = await import("../src/storage/cosstore.ts");
assert.equal(mayUse(undefined, "frame", "bronze"), true, "khung miễn phí: ai cũng dùng được");
assert.equal(mayUse(undefined, "frame", "diamond"), false, "khung SOL: không ví thì không được");
assert.equal(mayUse("W1", "frame", "diamond"), false, "khung SOL: ví chưa mua thì không được");
assert.equal(mayUse("W1", "frame", "khongco"), false, "id lạ bị từ chối");
grant("W1", "frame", "diamond");
assert.equal(mayUse("W1", "frame", "diamond"), true, "đã mua thì dùng được");
assert.equal(mayUse("W2", "frame", "diamond"), false, "ví khác không dùng ké");
assert.deepEqual(ownedBy("W1"), ["frame:diamond"]);
assert.ok(JSON.stringify(new DatabaseSync(process.env.COSSTORE_FILE!.replace(/\.json$/, "") + ".sqlite").prepare("SELECT v FROM kv WHERE ns='cos'").all()).includes("diamond"), "đã ghi SQLite (ngay lập tức)");
console.log("✅ cosstore: quyền sở hữu theo ví");
process.exit(0);
