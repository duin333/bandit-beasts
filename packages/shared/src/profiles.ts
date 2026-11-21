// Feature profile (mục 18A.3). Server quyết định cuối cùng, client chỉ ẩn/hiện UI.

export type ProfileId = "vn_demo" | "hackathon_full";

export interface FeatureProfile {
  profile: ProfileId;
  solana: { enabled: boolean; cluster: "devnet" | null };
  wallet: { connect: boolean; siws: boolean };
  shop: { paid: boolean };
  chaosVote: { free: boolean; paid: boolean; onchain: boolean; quadratic: boolean };
  banner: string;
}

export const PROFILES: Record<ProfileId, FeatureProfile> = {
  vn_demo: {
    profile: "vn_demo",
    solana: { enabled: false, cluster: null },
    wallet: { connect: false, siws: false },
    shop: { paid: false },
    chaosVote: { free: true, paid: false, onchain: false, quadratic: false },
    banner: "Bản thử nghiệm – không giao dịch tài sản số",
  },
  hackathon_full: {
    profile: "hackathon_full",
    solana: { enabled: true, cluster: "devnet" },
    wallet: { connect: true, siws: true },
    shop: { paid: true },
    chaosVote: { free: true, paid: true, onchain: true, quadratic: true },
    banner: "DEVNET – Token không có giá trị",
  },
};

// Build-time / boot-time guard: không bao giờ chạy mainnet với 2 profile này.
for (const p of Object.values(PROFILES)) {
  if ((p.solana.cluster as string) === "mainnet-beta") throw new Error(`Profile ${p.profile} không được dùng mainnet`);
}

/** Phí phiếu quadratic: phiếu thứ n tốn n² đơn vị. Tổng cho qty phiếu = Σ n² */
export const quadraticCost = (qty: number, unitLamports = 1_000_000) => {
  let s = 0;
  for (let n = 1; n <= qty; n++) s += n * n;
  return s * unitLamports;
};
