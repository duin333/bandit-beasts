// Kiểu dữ liệu và tiện ích dùng chung cho nội dung sách hướng dẫn các ngôn ngữ.
import { key } from "../../ui/icons";

export type Block =
  | { p: string }
  | { h: string }
  | { ul: string[] }
  | { steps: string[] }
  | { rows: [string, string][]; head?: [string, string] }
  | { tip: string };
export interface Chapter { id: string; title: string; blocks: Block[] }

export const kc = (t: string) => `<kbd class="kc"><b>${t}</b></kbd>`;

/** Bảng phím chuẩn: chỉ cần truyền lời giải thích theo từng ngôn ngữ, hình phím giữ nguyên */
export function controlRows(t: string[], midMouse: string): [string, string][] {
  const k = (n: string) => key(n, 26);
  return [
    [k("keyboard_w") + k("keyboard_a") + k("keyboard_s") + k("keyboard_d"), t[0]],
    [k("mouse_move"), t[1]],
    [k("keyboard_space"), t[2]],
    [k("keyboard_shift"), t[3]],
    [k("mouse_left") + k("keyboard_j"), t[4]],
    [k("mouse_right") + k("keyboard_k"), t[5]],
    [k("keyboard_ctrl") + k("keyboard_c"), t[6]],
    [k("keyboard_e"), t[7]],
    [kc("G") + kc(midMouse), t[8]],
    [kc("Q"), t[9]],
    [kc("V"), t[10]],
    [kc("Enter"), t[11]],
    [kc("O"), t[12]],
    [kc("M"), t[13]],
  ];
}
