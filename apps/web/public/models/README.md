# Model thú (tùy chọn)

Không có file nào ở đây thì game dùng thú dựng khối. Muốn dùng model thật:

1. Tải pack thú low-poly có giấy phép **CC0** (ví dụ pack "Animated Animals" của Quaternius, hoặc của Kenney). **Đọc kỹ license** trước khi dùng.
2. Chuyển sang `.glb` (mở bằng Blender → File → Export → glTF Binary, tick "Apply Modifiers"). Nên nén bằng `npx @gltf-transform/cli optimize in.glb out.glb`.
3. Đặt file vào thư mục này và tạo `manifest.json`:

```json
{
  "bear":   { "file": "bear.glb",   "rotY": 0, "anims": { "idle": "Idle", "run": "Run", "daze": "Death" } },
  "cat":    { "file": "cat.glb" }
}
```

- Key là id thú trong `packages/shared/src/animals.ts`.
- Model tự co về cao ~1.9m, chân chạm đất. Nếu thú quay lưng lại thì đặt `"rotY": 3.14159`.
- `anims` là tên clip animation trong file (xem trong Blender hoặc https://gltf-viewer.donmccurdy.com). Không có thì bỏ trống.
