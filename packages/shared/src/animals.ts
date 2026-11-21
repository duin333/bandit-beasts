// 8 animal (mục 7). Tổng 5 chỉ số = 30. Thêm con mới chỉ cần thêm 1 dòng.

export type AnimalId = "bear" | "cat" | "rabbit" | "croc" | "pig" | "goat" | "fox" | "duck";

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
  goat: { id: "goat", name: "Dê", role: "Bruiser", mass: 6, speed: 6, jump: 7, grip: 6, stamina: 5, passive: "Húc đầu: cú lặn trúng địch gây choáng ngắn 0.8s", color: "#efeee8" },
  fox: { id: "fox", name: "Cáo", role: "Trộm", mass: 4, speed: 9, jump: 6, grip: 5, stamina: 6, passive: "Cướp két không bị đánh dấu, nhặt xu không phát tiếng", color: "#e8742c" },
  duck: { id: "duck", name: "Vịt", role: "Hỗ trợ", mass: 4, speed: 6, jump: 6, grip: 5, stamina: 9, passive: "Quạc: đồng đội trong 8m hồi choáng nhanh 30%", color: "#ffd84d" },
  croc: { id: "croc", name: "Cá sấu", role: "Grappler", mass: 7, speed: 5, jump: 3, grip: 9, stamina: 6, passive: "Tóm giữ lâu hơn 50%, ném xa hơn", color: "#3f8f4a" },
};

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
