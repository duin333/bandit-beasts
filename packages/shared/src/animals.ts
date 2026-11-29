// 8 animal (mục 7). Tổng 5 chỉ số = 30. Thêm con mới chỉ cần thêm 1 dòng.

import { PASSIVE_TEXT } from "./passives";
export type AnimalId = "bear" | "cat" | "rabbit" | "pig" | "bull" | "fox" | "panda" | "tiger" | "teddy" | "sheep" | "raccoon" | "zebra" | "dog" | "bulldog" | "lion" | "cow" | "monkey" | "moose" | "elephant" | "koala" | "unicorn" | "hippo" | "horse" | "rhino" | "squirrel" | "deer" | "donkey";

export interface AnimalDef {
  id: AnimalId;
  name: string;
  role: string;
  mass: number;
  speed: number;
  jump: number;
  grip: number;
  stamina: number;
  passive: string;
  color: string;
}

export const ANIMALS: Record<AnimalId, AnimalDef> = {
  bear: { id: "bear", name: "Gấu", role: "Tank", mass: 9, speed: 4, jump: 4, grip: 7, stamina: 6, passive: "Đấm mạnh hơn 10% khi đứng yên", color: "#8b5a2b" },
  cat: { id: "cat", name: "Mèo", role: "Trộm", mass: 3, speed: 8, jump: 8, grip: 6, stamina: 5, passive: "Đột nhập két nhanh hơn 20%", color: "#f2a65a" },
  rabbit: { id: "rabbit", name: "Thỏ", role: "Runner", mass: 3, speed: 8, jump: 10, grip: 4, stamina: 5, passive: "Nhảy đôi", color: "#e8e3dc" },
  pig: { id: "pig", name: "Heo", role: "Bruiser", mass: 7, speed: 5, jump: 5, grip: 5, stamina: 8, passive: "Lăn tròn: lặn xa hơn 30%", color: "#f4a6b8" },
  bull: { id: "bull", name: "Bò", role: "Bruiser", mass: 6, speed: 6, jump: 7, grip: 6, stamina: 5, passive: "Húc đầu: cú lặn trúng địch gây choáng ngắn 0.8s", color: "#8a2c1c" },
  fox: { id: "fox", name: "Cáo", role: "Trộm", mass: 4, speed: 9, jump: 6, grip: 5, stamina: 6, passive: "Cướp két không bị đánh dấu, nhặt xu không phát tiếng", color: "#e8742c" },
  panda: { id: "panda", name: "Gấu trúc", role: "Hỗ trợ", mass: 4, speed: 6, jump: 6, grip: 5, stamina: 9, passive: "Ôm ấp: đồng đội trong 8m hồi choáng nhanh 30%", color: "#e9e9ee" },
  tiger: { id: "tiger", name: "Hổ", role: "Grappler", mass: 7, speed: 5, jump: 3, grip: 9, stamina: 6, passive: "Tóm giữ lâu hơn 50%, ném xa hơn", color: "#f08a1c" },
  teddy: { id: "teddy", name: "Gấu cam", role: "Tank", mass: 7, speed: 5, jump: 4, grip: 7, stamina: 7, passive: "__P__", color: "#e8801a" },
  sheep: { id: "sheep", name: "Cừu", role: "Hỗ trợ", mass: 5, speed: 5, jump: 5, grip: 5, stamina: 10, passive: "__P__", color: "#e4e8ec" },
  raccoon: { id: "raccoon", name: "Gấu mèo", role: "Trộm", mass: 4, speed: 7, jump: 6, grip: 7, stamina: 6, passive: "__P__", color: "#8b8a86" },
  zebra: { id: "zebra", name: "Ngựa vằn", role: "Runner", mass: 6, speed: 8, jump: 7, grip: 3, stamina: 6, passive: "__P__", color: "#d9dce4" },
  dog: { id: "dog", name: "Chó", role: "Runner", mass: 5, speed: 8, jump: 5, grip: 6, stamina: 6, passive: "__P__", color: "#e8801a" },
  bulldog: { id: "bulldog", name: "Chó bull", role: "Bruiser", mass: 6, speed: 6, jump: 5, grip: 7, stamina: 6, passive: "__P__", color: "#8a5a3a" },
  lion: { id: "lion", name: "Sư tử", role: "Tank", mass: 8, speed: 6, jump: 5, grip: 6, stamina: 5, passive: "__P__", color: "#f2a817" },
  cow: { id: "cow", name: "Bò sữa", role: "Bruiser", mass: 9, speed: 3, jump: 3, grip: 7, stamina: 8, passive: "__P__", color: "#e6e2dc" },
  monkey: { id: "monkey", name: "Khỉ", role: "Trộm", mass: 3, speed: 7, jump: 9, grip: 6, stamina: 5, passive: "__P__", color: "#6e3a20" },
  moose: { id: "moose", name: "Nai sừng tấm", role: "Tank", mass: 9, speed: 5, jump: 4, grip: 5, stamina: 7, passive: "__P__", color: "#7a4a2a" },
  elephant: { id: "elephant", name: "Voi", role: "Tank", mass: 10, speed: 2, jump: 2, grip: 8, stamina: 8, passive: "__P__", color: "#9bb7d6" },
  koala: { id: "koala", name: "Koala", role: "Hỗ trợ", mass: 4, speed: 4, jump: 5, grip: 10, stamina: 7, passive: "__P__", color: "#8d8f9a" },
  unicorn: { id: "unicorn", name: "Kỳ lân", role: "Runner", mass: 5, speed: 8, jump: 9, grip: 3, stamina: 5, passive: "__P__", color: "#f3e6f0" },
  hippo: { id: "hippo", name: "Hà mã", role: "Tank", mass: 10, speed: 3, jump: 2, grip: 7, stamina: 8, passive: "__P__", color: "#8a8498" },
  horse: { id: "horse", name: "Ngựa", role: "Runner", mass: 7, speed: 9, jump: 7, grip: 3, stamina: 4, passive: "__P__", color: "#a85a24" },
  rhino: { id: "rhino", name: "Tê giác", role: "Bruiser", mass: 10, speed: 4, jump: 2, grip: 6, stamina: 8, passive: "__P__", color: "#8f90a3" },
  squirrel: { id: "squirrel", name: "Sóc", role: "Trộm", mass: 2, speed: 8, jump: 9, grip: 5, stamina: 6, passive: "__P__", color: "#cf6a14" },
  deer: { id: "deer", name: "Hươu", role: "Runner", mass: 5, speed: 8, jump: 8, grip: 3, stamina: 6, passive: "__P__", color: "#9a6a46" },
  donkey: { id: "donkey", name: "Lừa", role: "Hỗ trợ", mass: 6, speed: 5, jump: 4, grip: 6, stamina: 9, passive: "__P__", color: "#7fa6d4" },
};

export type AttackStyle = "headbutt" | "bite_lunge" | "paw_swipe" | "wing_kick";

export const ANIMAL_ATTACK: Record<AnimalId, AttackStyle> = {
  pig: "headbutt", bull: "headbutt", sheep: "headbutt", cow: "headbutt", moose: "headbutt",
  elephant: "headbutt", rhino: "headbutt", deer: "headbutt", unicorn: "headbutt",
  bear: "bite_lunge", tiger: "bite_lunge", lion: "bite_lunge", bulldog: "bite_lunge", hippo: "bite_lunge",
  cat: "paw_swipe", fox: "paw_swipe", panda: "paw_swipe", teddy: "paw_swipe", raccoon: "paw_swipe",
  dog: "paw_swipe", monkey: "paw_swipe", koala: "paw_swipe", squirrel: "paw_swipe", rabbit: "paw_swipe",
  zebra: "wing_kick", horse: "wing_kick", donkey: "wing_kick",
};

// Gắn mô tả nội tại cho thú mới (định nghĩa ở passives.ts)
for (const a of Object.values(ANIMALS)) if (a.passive === "__P__") a.passive = PASSIVE_TEXT[a.id] ?? "";

// Kiểm tra cân bằng: tổng 5 chỉ số luôn = 30
for (const a of Object.values(ANIMALS)) {
  const sum = a.mass + a.speed + a.jump + a.grip + a.stamina;
  if (sum !== 30) throw new Error(`${a.name}: tổng chỉ số ${sum} ≠ 30`);
}

// Công thức quy đổi (mục 7)
export const derive = (a: AnimalDef) => ({
  massKg: 30 + 10 * a.mass,
  runSpeed: 4.0 + 0.35 * a.speed,
  jumpImpulse: 220 + 25 * a.jump, // N·s
  gripForce: 600 + 90 * a.grip,
  staminaMax: 60 + 8 * a.stamina,
});
