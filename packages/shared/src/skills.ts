// Kỹ năng chủ động đặc trưng của từng thú (27 thú) — nút tròn có hồi chiêu trên màn hình trong trận.
import type { AnimalId } from "./animals";

export type SkillKind = "slam" | "dash" | "leap" | "stealth" | "shield" | "roar" | "heal";

export interface AnimalSkillDef {
  name: string;
  desc: string;
  icon: string;
  color: string;
  cd: number; // giây hồi chiêu
  kind: SkillKind;
  cone?: number; // full angle in degrees
  inner?: number;
  single?: boolean;
  rear?: boolean;
  radius?: number; // tầm tác dụng AoE (m)
  force?: number; // lực hất văng (N·s)
  up?: number; // hệ số hất tung lên trời
  daze?: number; // giây choáng trực tiếp (nếu có)
  rushSec?: number; // thời gian giữ đà của kỹ năng
  dashSpeed?: number; // vận tốc lao tới (m/s)
  leapY?: number; // vận tốc bật lên (m/s)
  dur?: number; // thời lượng buff (giây)
  speedMul?: number; // nhân tốc độ chạy trong lúc buff
  stamina?: number; // hồi thể lực tức thì
}

export const ANIMAL_SKILLS: Record<AnimalId, AnimalSkillDef> = {
  bear:     { name: "Đập Đất",          desc: "Nện xuống đất hất văng địch xung quanh",       icon: "💥", color: "#d97706", cd: 12, kind: "slam", radius: 3.6, force: 360, daze: 0.35, up: 1.55 },
  cat:      { name: "Vồ Nhanh",         desc: "Vồ mục tiêu đầu tiên và hồi ít thể lực",  icon: "🐾", color: "#f59e0b", cd: 9,  kind: "leap", dashSpeed: 15, leapY: 5, radius: 1.45, force: 300, daze: 0.25, single: true, stamina: 20 },
  rabbit:   { name: "Siêu Bật",         desc: "Nhảy bật cực cao vượt mọi chướng ngại",        icon: "⚡", color: "#38bdf8", cd: 8,  kind: "leap", rushSec: 0.24, dashSpeed: 8.5, leapY: 11, stamina: 15 },
  pig:      { name: "Lăn Ủi",           desc: "Lăn tới, gạt địch sang hai bên", icon: "🌀", color: "#f472b6", cd: 10, kind: "dash", dashSpeed: 15.5, rushSec: 0.36, radius: 1.55, force: 360, daze: 0.28, up: 0.7 },
  bull:     { name: "Húc Điên Cuồng",   desc: "Húc rồi dừng, choáng ngắn mục tiêu đầu tiên",      icon: "🔥", color: "#dc2626", cd: 11, kind: "dash", rushSec: 0.35, dashSpeed: 15, radius: 1.45, force: 375, single: true, daze: 0.55 },
  fox:      { name: "Ảo Ảnh",           desc: "Ẩn thân và tăng tốc trong 1,8 giây",      icon: "💨", color: "#f97316", cd: 13, kind: "stealth", dur: 1.8, speedMul: 1.18 },
  panda:    { name: "Hào Quang Trúc",   desc: "Giải choáng và hồi 30 thể lực cho nhóm ở gần",   icon: "✨", color: "#10b981", cd: 12, kind: "heal", radius: 6, stamina: 30, dur: 1.2 },
  tiger:    { name: "Vồ Mồi",           desc: "Lao xuyên, đẩy mạnh mục tiêu đầu tiên về trước", icon: "⚔️", color: "#ea580c", cd: 10, kind: "dash", dashSpeed: 16, radius: 1.4, force: 480, daze: 0.35, up: 0.85, single: true },
  teddy:    { name: "Ôm Giáp",          desc: "Thoát tóm và chống choáng cho mình cùng đồng đội gần nhất",     icon: "🛡️", color: "#d97706", cd: 11, kind: "shield", dur: 1.6, radius: 5 },
  sheep:    { name: "Đệm Len",          desc: "Bật lớp len đẩy văng địch áp sát & miễn choáng", icon: "☁️", color: "#60a5fa", cd: 11, kind: "shield", dur: 1.1, radius: 3.05, force: 340, daze: 0.25, up: 0.65 },
  raccoon:  { name: "Khói Mù",          desc: "Để lại bản sao và ẩn thân thoáng chốc",        icon: "🌫️", color: "#6366f1", cd: 12, kind: "stealth", dur: 1.25 },
  zebra:    { name: "Nước Rút",         desc: "Lướt theo hướng di chuyển, tăng tốc 20% trong 2 giây và hồi 35 thể lực",   icon: "⚡", color: "#0ea5e9", cd: 9,  kind: "dash", rushSec: 0.24, dashSpeed: 14, dur: 2, speedMul: 1.2, stamina: 35 },
  dog:      { name: "Sủa Đuổi",         desc: "Sủa đẩy lùi và làm lộ địch ẩn thân phía trước",    icon: "📣", color: "#f59e0b", cd: 10, kind: "roar", radius: 5.2, cone: 100, force: 305, daze: 0.25, up: 0.65 },
  bulldog:  { name: "Cú Nện Bull",      desc: "Nện choáng một địch gần nhất phía trước",   icon: "💢", color: "#b45309", cd: 11, kind: "slam", radius: 3.15, cone: 115, force: 280, daze: 0.7, single: true },
  lion:     { name: "Tiếng Gầm Sư Tử",  desc: "Gầm gây choáng ngắn theo hình quạt rộng",     icon: "👑", color: "#eab308", cd: 13, kind: "roar", radius: 4.5, cone: 145, force: 220, up: 0.5, daze: 0.4 },
  cow:      { name: "Đạp Chuồng",       desc: "Đẩy nhẹ địch và hồi 45 thể lực cho nhóm ở gần",     icon: "🥛", color: "#3b82f6", cd: 11, kind: "slam", radius: 3.65, force: 220, up: 0.7, stamina: 45 },
  monkey:   { name: "Đu Xà",            desc: "Đu tới và có thể nhảy thêm một lần trên không",          icon: "🍌", color: "#ca8a04", cd: 8,  kind: "leap", rushSec: 0.26, dashSpeed: 10.5, leapY: 7 },
  moose:    { name: "Húc Sừng",         desc: "Dùng sừng hất tung địch trên đường lao",     icon: "🦌", color: "#92400e", cd: 11, kind: "dash", rushSec: 0.35, dashSpeed: 13.5, radius: 1.6, force: 265, daze: 0.35, up: 1.95 },
  elephant: { name: "Dậm Chấn Động",    desc: "Chấn động đẩy địch trong vành đai 2–5 m",  icon: "🌋", color: "#0284c7", cd: 14, kind: "slam", radius: 5, inner: 2, force: 410, daze: 0.38, up: 1.15 },
  koala:    { name: "Kéo Ghì",         desc: "Hãm đà và kéo một địch phía trước lại gần",  icon: "🌿", color: "#16a34a", cd: 10, kind: "roar", cone: 76, radius: 4.35, force: 270, up: 0.38, single: true },
  unicorn:  { name: "Nhảy Cầu Vồng",    desc: "Nhảy lên và tăng tốc cho nhóm ở gần", icon: "🌈", color: "#ec4899", cd: 10, kind: "leap", rushSec: 0.22, dashSpeed: 8.5, leapY: 8, radius: 4.75, speedMul: 1.14, dur: 1.6 },
  hippo:    { name: "Sóng Hà Mã",       desc: "Sóng hẹp đẩy cả hàng địch thẳng về trước", icon: "🌊", color: "#7c3aed", cd: 12, kind: "slam", radius: 5.8, cone: 68, force: 405, daze: 0.3, up: 0.8 },
  horse:    { name: "Phi Nước Đại",     desc: "Phi thẳng rồi tăng tốc chạy trong chốc lát",                icon: "💨", color: "#b45309", cd: 9,  kind: "dash", rushSec: 0.36, dashSpeed: 16.5, dur: 1.4, speedMul: 1.15 },
  rhino:    { name: "Thiết Giáp Húc",   desc: "Chống choáng khi lao mở đường đẩy địch",  icon: "🦏", color: "#475569", cd: 12, kind: "dash", rushSec: 0.35, dashSpeed: 14, radius: 1.5, force: 345, daze: 0.35, up: 0.85, dur: 0.7 },
  squirrel: { name: "Bật Đuôi",         desc: "Bật lùi, né một đòn tay trong 0,4 giây và hồi 30 thể lực",    icon: "🌰", color: "#ea580c", cd: 8,  kind: "leap", rushSec: 0.2, dashSpeed: -9, leapY: 5.5, stamina: 30 },
  deer:     { name: "Vọt Rừng",         desc: "Bật nhảy thanh thoát & tăng tốc nhẹ",          icon: "🍃", color: "#22c55e", cd: 9,  kind: "leap", dashSpeed: 13, leapY: 7.5, dur: 1.9, speedMul: 1.15 },
  donkey:   { name: "Đá Hậu",           desc: "Đá văng địch bám sát sau lưng", icon: "💥", color: "#2563eb", cd: 10, kind: "roar", radius: 3.35, cone: 105, rear: true, force: 500, daze: 0.4, up: 1.45 },
};
