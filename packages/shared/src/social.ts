// Ping chiến thuật + câu chat nhanh (mã). Client dịch theo ngôn ngữ của MÌNH → không phụ thuộc dịch chuỗi tự do.
export const PING_KINDS = ["go", "danger", "help", "chest"] as const;
export type PingKind = (typeof PING_KINDS)[number];
/** icon (Kenney) + màu cho từng loại ping */
export const PING_STYLE: Record<PingKind, { icon: string; color: string }> = {
  go: { icon: "flag", color: "#4cd97b" },
  danger: { icon: "warn", color: "#ff5a5f" },
  help: { icon: "question", color: "#ffd23f" },
  chest: { icon: "coin", color: "#ffb02e" },
};
export const PING_LIFE_SEC = 6;
export const PING_COOLDOWN_MS = 700;
export const PING_MAX_RANGE = 90; // m, từ người gửi tới điểm ping

export const QUICK_CHAT = ["defend", "raid", "chestLeft", "chestRight", "help", "retreat", "regroup", "thanks"] as const;
export type QuickChatId = (typeof QUICK_CHAT)[number];
export const isQuickChat = (v: unknown): v is QuickChatId => typeof v === "string" && (QUICK_CHAT as readonly string[]).includes(v);
/** vi | en | zh | ja | ko */
export const QUICK_CHAT_TEXT: Record<QuickChatId, [string, string, string, string, string]> = {
  defend: ["Tôi giữ két!", "I'll guard the vault!", "我守金库!", "金庫を守る!", "금고 지킬게요!"],
  raid: ["Đi cướp!", "Let's raid!", "去抢劫!", "奪いに行こう!", "털러 가자!"],
  chestLeft: ["Rương bên trái!", "Treasure on the left!", "宝藏在左边!", "宝は左!", "보물은 왼쪽!"],
  chestRight: ["Rương bên phải!", "Treasure on the right!", "宝藏在右边!", "宝は右!", "보물은 오른쪽!"],
  help: ["Cần hỗ trợ!", "Need backup!", "需要支援!", "助けて!", "도와주세요!"],
  retreat: ["Rút lui!", "Fall back!", "撤退!", "撤退!", "후퇴!"],
  regroup: ["Tập hợp!", "Regroup!", "集合!", "集合!", "집합!"],
  thanks: ["Cảm ơn!", "Thanks!", "谢谢!", "ありがとう!", "고마워요!"],
};
