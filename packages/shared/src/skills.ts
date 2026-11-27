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
  radius?: number; // tầm tác dụng AoE (m)
  force?: number; // lực hất văng (N·s)
  up?: number; // hệ số hất tung lên trời
  daze?: number; // giây choáng trực tiếp (nếu có)
  dashSpeed?: number; // vận tốc lao tới (m/s)
  leapY?: number; // vận tốc bật lên (m/s)
  dur?: number; // thời lượng buff (giây)
  speedMul?: number; // nhân tốc độ chạy trong lúc buff
  stamina?: number; // hồi thể lực tức thì
}

export const ANIMAL_SKILLS: Record<AnimalId, AnimalSkillDef> = {
  bear:     { name: "Đập Đất",          desc: "Nện xuống đất hất văng địch xung quanh",       icon: "💥", color: "#d97706", cd: 12, kind: "slam",    radius: 4.5, force: 720, up: 2.0 },
  cat:      { name: "Vồ Nhanh",         desc: "Vồ xa về trước hất địch, tăng tốc & hồi lực",  icon: "🐾", color: "#f59e0b", cd: 9,  kind: "leap",    dashSpeed: 16.5, leapY: 7.5, dur: 1.8, speedMul: 1.28, radius: 2.6, force: 540, up: 1.25, stamina: 40 },
  rabbit:   { name: "Siêu Bật",         desc: "Nhảy bật cực cao vượt mọi chướng ngại",        icon: "⚡", color: "#38bdf8", cd: 8,  kind: "leap",    dashSpeed: 8.5, leapY: 11.5, stamina: 25 },
  pig:      { name: "Lăn Ủi",           desc: "Lăn tròn tốc độ cao húc văng địch phía trước", icon: "🌀", color: "#f472b6", cd: 10, kind: "dash",    dashSpeed: 16, radius: 2.2, force: 680, up: 1.4 },
  bull:     { name: "Húc Điên Cuồng",   desc: "Lao thẳng húc choáng mọi địch cản đường",      icon: "🔥", color: "#dc2626", cd: 11, kind: "dash",    dashSpeed: 17, radius: 2.3, force: 700, up: 1.3, daze: 1.1 },
  fox:      { name: "Ảo Ảnh",           desc: "Tàng hình 2.5s và tăng tốc lẻn cướp két",      icon: "💨", color: "#f97316", cd: 13, kind: "stealth", dur: 2.5, speedMul: 1.28, stamina: 30 },
  panda:    { name: "Hào Quang Trúc",   desc: "Hồi đầy thể lực & giải choáng cho đồng đội",   icon: "✨", color: "#10b981", cd: 12, kind: "heal",    radius: 8, stamina: 100, dur: 2.0, speedMul: 1.15 },
  tiger:    { name: "Vồ Mồi",           desc: "Lao vồ cực nhanh phía trước và hất mạnh địch", icon: "⚔️", color: "#ea580c", cd: 10, kind: "dash",    dashSpeed: 16.5, radius: 2.4, force: 760, up: 1.5 },
  teddy:    { name: "Ôm Giáp",          desc: "Bật khiên miễn choáng 2.5s & hồi thể lực",     icon: "🛡️", color: "#d97706", cd: 11, kind: "shield",  dur: 2.5, stamina: 50, radius: 3.0, force: 420, up: 1.0 },
  sheep:    { name: "Đệm Len",          desc: "Bật lớp len đẩy văng địch áp sát & miễn choáng", icon: "☁️", color: "#60a5fa", cd: 11, kind: "shield", dur: 2.2, stamina: 40, radius: 3.8, force: 580, up: 1.4 },
  raccoon:  { name: "Khói Mù",          desc: "Tàng hình 2.2s và tăng tốc thoát thân",        icon: "🌫️", color: "#6366f1", cd: 12, kind: "stealth", dur: 2.2, speedMul: 1.3, stamina: 35 },
  zebra:    { name: "Nước Rút",         desc: "Bứt tốc cực nhanh trong 2.5s & hồi thể lực",   icon: "⚡", color: "#0ea5e9", cd: 9,  kind: "dash",    dashSpeed: 15, dur: 2.5, speedMul: 1.32, stamina: 50 },
  dog:      { name: "Sủa Đuổi",         desc: "Sủa vang đẩy lùi địch gần & tăng tốc ngắn",    icon: "📣", color: "#f59e0b", cd: 10, kind: "roar",    radius: 4.5, force: 560, up: 1.1, dur: 2.0, speedMul: 1.2 },
  bulldog:  { name: "Cú Nện Bull",      desc: "Giậm mạnh làm choáng & hất văng địch quanh",   icon: "💢", color: "#b45309", cd: 11, kind: "slam",    radius: 4.2, force: 680, up: 1.6, daze: 0.9 },
  lion:     { name: "Tiếng Gầm Sư Tử",  desc: "Gầm vang gây choáng diện rộng quanh thân",     icon: "👑", color: "#eab308", cd: 13, kind: "roar",    radius: 5.2, force: 520, up: 1.0, daze: 1.25 },
  cow:      { name: "Đạp Chuồng",       desc: "Dậm đất đẩy địch ra xa & hồi đầy thể lực",     icon: "🥛", color: "#3b82f6", cd: 11, kind: "slam",    radius: 4.4, force: 640, up: 1.5, stamina: 100 },
  monkey:   { name: "Đu Xà",            desc: "Bật nhảy cao & vọt tới trước cực xa",          icon: "🍌", color: "#ca8a04", cd: 8,  kind: "leap",    dashSpeed: 13.5, leapY: 9.5, stamina: 30 },
  moose:    { name: "Húc Sừng",         desc: "Húc sừng cực nặng đẩy bay địch cản đường",     icon: "🦌", color: "#92400e", cd: 11, kind: "dash",    dashSpeed: 15.5, radius: 2.6, force: 800, up: 1.6 },
  elephant: { name: "Dậm Chấn Động",    desc: "Dậm đất cực mạnh hất tung địch phạm vi rộng",  icon: "🌋", color: "#0284c7", cd: 14, kind: "slam",    radius: 5.8, force: 820, up: 2.4 },
  koala:    { name: "Bám Vững",         desc: "Khóa trọng tâm miễn choáng 3s & hồi thể lực",  icon: "🌿", color: "#16a34a", cd: 10, kind: "shield",  dur: 3.0, stamina: 65, radius: 2.8, force: 380, up: 0.9 },
  unicorn:  { name: "Nhảy Cầu Vồng",    desc: "Bay vọt lên cao kèm sóng đẩy địch xung quanh", icon: "🌈", color: "#ec4899", cd: 10, kind: "leap",    dashSpeed: 12, leapY: 10.5, radius: 3.6, force: 480, up: 1.4 },
  hippo:    { name: "Sóng Hà Mã",       desc: "Tạo sóng lực cực nặng hất văng địch xung quanh", icon: "🌊", color: "#7c3aed", cd: 12, kind: "slam",  radius: 5.0, force: 780, up: 2.1 },
  horse:    { name: "Phi Nước Đại",     desc: "Phi vọt tốc độ cao trong 2.8s",                icon: "💨", color: "#b45309", cd: 9,  kind: "dash",    dashSpeed: 17.5, dur: 2.8, speedMul: 1.35, stamina: 40 },
  rhino:    { name: "Thiết Giáp Húc",   desc: "Xung phong miễn choáng húc bay & làm choáng",  icon: "🦏", color: "#475569", cd: 12, kind: "dash",    dashSpeed: 16.5, radius: 2.5, force: 780, up: 1.5, daze: 1.0, dur: 1.8 },
  squirrel: { name: "Bật Đuôi",         desc: "Nhảy bật siêu nhanh & hồi thể lực tức thì",    icon: "🌰", color: "#ea580c", cd: 8,  kind: "leap",    dashSpeed: 13, leapY: 9.0, stamina: 45 },
  deer:     { name: "Vọt Rừng",         desc: "Bật nhảy thanh thoát & tăng tốc nhẹ",          icon: "🍃", color: "#22c55e", cd: 9,  kind: "leap",    dashSpeed: 14, leapY: 8.5, dur: 2.0, speedMul: 1.2 },
  donkey:   { name: "Đá Hậu",           desc: "Tung cú đá cực mạnh hất bay địch gần & hồi lực", icon: "💥", color: "#2563eb", cd: 10, kind: "roar",  radius: 4.0, force: 760, up: 1.9, stamina: 60 },
};
