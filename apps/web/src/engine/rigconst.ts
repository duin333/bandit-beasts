// Hằng số khớp (điểm xoay) của các bộ phận thú trong không gian root. Dùng chung cho game (scene.ts) và trang editor.
/** Cổ (điểm xoay của đầu) — khớp HEAD_PIVOT trong scripts/build-animals.py */
export const HEAD_Y = -0.1;
/** Vai (điểm xoay của tay) — khớp ARM_SH trong scripts/build-animals.py */
export const ARM = { x: 0.284, y: -0.17 };
/** Vị trí nút (node) của từng bộ phận khi thú đứng nghỉ; lưới của bộ phận nằm trong hệ toạ độ của nút */
export const REST: Record<string, [number, number, number]> = {
  body: [0, 0, 0],
  tail: [0, 0, 0],
  head: [0, HEAD_Y, 0],
  armR: [-ARM.x, ARM.y - 0.17, 0.05],
  armL: [ARM.x, ARM.y - 0.17, 0.05],
  footR: [-0.24, -0.9, 0.05],
  footL: [0.24, -0.9, 0.05],
};
export const PART_LABEL: Record<string, string> = { body: "Thân", head: "Đầu", armR: "Tay phải", armL: "Tay trái", footR: "Chân phải", footL: "Chân trái", tail: "Đuôi", extra: "Chi tiết" };
export const MIRROR_OF: Record<string, string> = { armR: "armL", armL: "armR", footR: "footL", footL: "footR" };
