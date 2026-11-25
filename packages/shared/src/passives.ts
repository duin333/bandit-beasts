// Nội tại (passive) của từng thú. Mọi hiệu ứng là hệ số số học để server quyết định; phần ảnh hưởng chuyển động
// (runMul/jumpMul/burdenEase) cũng được client dùng chung qua moveSpeed/jumpVelocity nên dự đoán không lệch.
import type { AnimalId } from "./animals";

export interface PassiveMods {
  runMul?: number;        // nhân tốc độ chạy (giữ Shift)
  jumpMul?: number;       // nhân vận tốc nhảy
  burdenEase?: number;    // 0..1: giảm bao nhiêu phần hình phạt chậm/nhảy thấp khi ôm Kho Báu (1 = không bị phạt)
  knockTaken?: number;    // nhân lực đẩy nhận vào
  knockDealt?: number;    // nhân lực đẩy gây ra (đấm/lặn)
  dazeTaken?: number;     // nhân thời gian choáng của chính mình
  dazeDealt?: number;     // nhân thời gian choáng gây cho địch
  staminaRegen?: number;  // nhân tốc độ hồi thể lực
  staminaMax?: number;    // nhân thể lực tối đa
  massMul?: number;       // nhân khối lượng (khó bị đẩy)
  pickupMul?: number;     // nhân bán kính nhặt Kho Báu
  stealMul?: number;      // nhân tốc độ cướp két
  sellMul?: number;       // nhân tốc độ bán Kho Báu khi mình bán
  passMul?: number;       // nhân tầm chuyền Kho Báu
  respawnMul?: number;    // nhân thời gian hồi sinh
  grabbedMul?: number;    // nhân thời gian bị tóm (nhỏ hơn 1 = thoát nhanh)
  diveDaze?: number;      // giây choáng khi lặn trúng địch
}

export const PASSIVES: Partial<Record<AnimalId, PassiveMods>> = {
  teddy:   { dazeTaken: 0.8, knockTaken: 0.9 },
  sheep:   { knockTaken: 0.75, dazeTaken: 0.85 },
  raccoon: { pickupMul: 1.5, stealMul: 1.2 },
  zebra:   { staminaRegen: 1.35 },
  dog:     { runMul: 1.08 },
  bulldog: { knockDealt: 1.15 },
  lion:    { dazeDealt: 1.2 },
  cow:     { staminaRegen: 1.2, staminaMax: 1.1 },
  monkey:  { jumpMul: 1.1, passMul: 1.3 },
  moose:   { massMul: 1.1, knockTaken: 0.9 },
  elephant:{ massMul: 1.15, knockTaken: 0.85 },
  koala:   { grabbedMul: 0.7 },
  unicorn: { respawnMul: 0.75, jumpMul: 1.05 },
  hippo:   { knockTaken: 0.8, dazeTaken: 0.9 },
  horse:   { runMul: 1.1 },
  rhino:   { diveDaze: 0.5, knockDealt: 1.1 },
  squirrel:{ sellMul: 1.15, pickupMul: 1.3 },
  deer:    { jumpMul: 1.12, knockTaken: 0.9 },
  donkey:  { burdenEase: 1 },
};
export const passive = (a: AnimalId): PassiveMods => PASSIVES[a] ?? {};

/** Mô tả hiển thị (tiếng Việt, được i18n-dict dịch) cho thú mới. Thú gốc có mô tả riêng trong animals.ts */
export const PASSIVE_TEXT: Partial<Record<AnimalId, string>> = {
  teddy: "Ôm ấm: choáng ngắn hơn 20%, nhận lực đẩy ít hơn 10%",
  sheep: "Len dày: nhận lực đẩy ít hơn 25%, choáng ngắn hơn 15%",
  raccoon: "Tay trộm: nhặt Kho Báu từ xa hơn 50%, cướp két nhanh hơn 20%",
  zebra: "Chạy bền: hồi thể lực nhanh hơn 35%",
  dog: "Đánh hơi: chạy nhanh hơn 8%",
  bulldog: "Cú đấm nặng: đòn đấm và lặn đẩy xa hơn 15%",
  lion: "Gầm vang: địch trúng đòn choáng lâu hơn 20%",
  cow: "Sữa bổ: hồi thể lực nhanh hơn 20%, thể lực tối đa +10%",
  monkey: "Leo trèo: nhảy cao hơn 10%, chuyền Kho Báu xa hơn 30%",
  moose: "Thân đồ sộ: nặng hơn 10%, nhận lực đẩy ít hơn 10%",
  elephant: "Voi ma mút: nặng hơn 15%, nhận lực đẩy ít hơn 15%",
  koala: "Bám chặt: bị tóm chỉ giữ được 70% thời gian",
  unicorn: "Phép màu: hồi sinh nhanh hơn 25%, nhảy cao hơn 5%",
  hippo: "Da dày: nhận lực đẩy ít hơn 20%, choáng ngắn hơn 10%",
  horse: "Phi nước đại: chạy nhanh hơn 10%",
  rhino: "Sừng tê giác: lặn trúng địch gây choáng 0.5s, đẩy xa hơn 10%",
  squirrel: "Tích trữ: bán Kho Báu nhanh hơn 15%, nhặt từ xa hơn 30%",
  deer: "Chân nai: nhảy cao hơn 12%, nhận lực đẩy ít hơn 10%",
  donkey: "Lừa thồ hàng: ôm Kho Báu không bị chậm và không bị nhảy thấp",
};
