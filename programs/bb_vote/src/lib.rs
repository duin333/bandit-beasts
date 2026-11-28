//! bb_vote: VoteRound PDA cho mỗi cửa sổ Sự kiện Hỗn loạn.
//! - Server (authority) mở vòng vote với N lựa chọn.
//! - Khán giả cast_vote(option, qty): trả phí quadratic (Σ n², n = 1..qty) vào PDA, cộng phiếu.
//!   Mỗi ví có trần phiếu trả phí / vòng (chống cá voi).
//! - Server finalize: cộng phiếu miễn phí (off-chain) + ghi hash danh sách phiếu miễn phí để kiểm chứng.
//! - Server withdraw: rút phí về kho bạc (Squads multisig khi lên mainnet).
use anchor_lang::prelude::*;
use anchor_lang::system_program::{transfer, Transfer};

declare_id!("5L4X1YPo4rqwHXxeR8JE2PJXzn7xqaqCfbXZYtxXLvUZ");

pub const MAX_OPTIONS: usize = 4;
pub const MAX_PAID_PER_WALLET: u16 = 10;
pub const UNIT_LAMPORTS: u64 = 1_000_000; // 0.001 SOL devnet

pub fn quadratic_cost(already: u16, qty: u16) -> u64 {
    // phiếu thứ n tốn n² đơn vị, tính tiếp từ số phiếu ví đã mua trong vòng này
    (already + 1..=already + qty).map(|n| (n as u64) * (n as u64)).sum::<u64>() * UNIT_LAMPORTS
}

/// Giá gói donate (lamports), cùng thứ tự với DONATE.packs trong packages/shared: pháo hoa, gọi sự kiện, sự kiện ngay, treo thưởng
pub const DONATE_PACKS: [u64; 4] = [1_000_000, 5_000_000, 20_000_000, 10_000_000];

/// Chia tiền donate: phần host làm tròn xuống, kho bạc nhận phần còn lại (không có host: 100% kho bạc)
pub fn donate_split(total: u64, host_pct: u8, has_host: bool) -> (u64, u64) {
    if !has_host { return (0, total); }
    let host = total * (host_pct.min(100) as u64) / 100;
    (host, total - host)
}

#[program]
pub mod bb_vote {
    use super::*;

    pub fn init_round(ctx: Context<InitRound>, match_id: [u8; 16], window: u8, num_options: u8, ends_at: i64) -> Result<()> {
        require!(num_options as usize <= MAX_OPTIONS && num_options > 0, VoteError::BadOptions);
        let r = &mut ctx.accounts.round;
        r.authority = ctx.accounts.authority.key();
        r.match_id = match_id;
        r.window = window;
        r.num_options = num_options;
        r.ends_at = ends_at;
        r.paid = [0; MAX_OPTIONS];
        r.free = [0; MAX_OPTIONS];
        r.finalized = false;
        r.winner = u8::MAX;
        r.free_votes_hash = [0; 32];
        r.bump = ctx.bumps.round;
        Ok(())
    }

    pub fn cast_vote(ctx: Context<CastVote>, option: u8, qty: u16) -> Result<()> {
        let r = &mut ctx.accounts.round;
        require!(!r.finalized, VoteError::Finalized);
        require!(Clock::get()?.unix_timestamp <= r.ends_at, VoteError::Closed);
        require!(option < r.num_options, VoteError::BadOptions);
        let ballot = &mut ctx.accounts.ballot;
        require!(qty > 0 && ballot.count + qty <= MAX_PAID_PER_WALLET, VoteError::Cap);
        let cost = quadratic_cost(ballot.count, qty);
        transfer(
            CpiContext::new(ctx.accounts.system_program.to_account_info(), Transfer { from: ctx.accounts.voter.to_account_info(), to: r.to_account_info() }),
            cost,
        )?;
        ballot.count += qty;
        r.paid[option as usize] += qty as u32;
        emit!(VoteCast { round: r.key(), voter: ctx.accounts.voter.key(), option, qty, cost });
        Ok(())
    }

    /// Donate on-chain (K9): chia tiền cho host/kho bạc ngay trong chương trình và phát sự kiện `Donated`.
    /// Server nghe log (logsSubscribe), kiểm treasury/host/số tiền trong sự kiện rồi áp hiệu ứng; nonce do server cấp, dùng một lần.
    pub fn donate(ctx: Context<Donate>, match_id: [u8; 16], pack: u8, nonce: [u8; 8], host_pct: u8) -> Result<()> {
        require!((pack as usize) < DONATE_PACKS.len(), VoteError::BadPack);
        require!(host_pct <= 100, VoteError::BadPct);
        let total = DONATE_PACKS[pack as usize];
        let has_host = ctx.accounts.host.is_some();
        let (host_amt, treasury_amt) = donate_split(total, host_pct, has_host);
        let sys = ctx.accounts.system_program.to_account_info();
        transfer(CpiContext::new(sys.clone(), Transfer { from: ctx.accounts.donor.to_account_info(), to: ctx.accounts.treasury.to_account_info() }), treasury_amt)?;
        if let Some(h) = &ctx.accounts.host {
            if host_amt > 0 { transfer(CpiContext::new(sys, Transfer { from: ctx.accounts.donor.to_account_info(), to: h.to_account_info() }), host_amt)?; }
        }
        emit!(Donated { match_id, donor: ctx.accounts.donor.key(), pack, nonce, host: ctx.accounts.host.as_ref().map(|h| h.key()).unwrap_or_default(), treasury: ctx.accounts.treasury.key(), host_amt, treasury_amt });
        Ok(())
    }

    pub fn finalize(ctx: Context<Finalize>, free: [u32; MAX_OPTIONS], free_votes_hash: [u8; 32], tie_break_seed: u64) -> Result<()> {
        let r = &mut ctx.accounts.round;
        require!(!r.finalized, VoteError::Finalized);
        r.free = free;
        r.free_votes_hash = free_votes_hash;
        let n = r.num_options as usize;
        let total: Vec<u32> = (0..n).map(|i| r.paid[i] + r.free[i]).collect();
        let max = *total.iter().max().unwrap_or(&0);
        let tops: Vec<u8> = (0..n as u8).filter(|&i| total[i as usize] == max).collect();
        r.winner = tops[(tie_break_seed % tops.len() as u64) as usize];
        r.finalized = true;
        emit!(RoundFinalized { round: r.key(), winner: r.winner });
        Ok(())
    }

    pub fn withdraw(ctx: Context<Withdraw>) -> Result<()> {
        let r = &ctx.accounts.round;
        require!(r.finalized, VoteError::NotFinalized);
        let rent = Rent::get()?.minimum_balance(8 + VoteRound::INIT_SPACE);
        let info = r.to_account_info();
        let amount = info.lamports().saturating_sub(rent);
        **info.try_borrow_mut_lamports()? -= amount;
        **ctx.accounts.treasury.try_borrow_mut_lamports()? += amount;
        Ok(())
    }
}

#[account]
#[derive(InitSpace)]
pub struct VoteRound {
    pub authority: Pubkey,
    pub match_id: [u8; 16],
    pub window: u8,
    pub num_options: u8,
    pub ends_at: i64,
    pub paid: [u32; MAX_OPTIONS],
    pub free: [u32; MAX_OPTIONS],
    pub finalized: bool,
    pub winner: u8,
    pub free_votes_hash: [u8; 32],
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Ballot {
    pub count: u16,
}

#[derive(Accounts)]
#[instruction(match_id: [u8; 16], window: u8)]
pub struct InitRound<'info> {
    #[account(init, payer = authority, space = 8 + VoteRound::INIT_SPACE, seeds = [b"round", match_id.as_ref(), &[window]], bump)]
    pub round: Account<'info, VoteRound>,
    #[account(mut)]
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct CastVote<'info> {
    #[account(mut)]
    pub round: Account<'info, VoteRound>,
    #[account(init_if_needed, payer = voter, space = 8 + Ballot::INIT_SPACE, seeds = [b"ballot", round.key().as_ref(), voter.key().as_ref()], bump)]
    pub ballot: Account<'info, Ballot>,
    #[account(mut)]
    pub voter: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Donate<'info> {
    #[account(mut)]
    pub donor: Signer<'info>,
    /// CHECK: kho bạc dự án; server đối chiếu với TREASURY_PUBKEY khi đọc sự kiện
    #[account(mut)]
    pub treasury: UncheckedAccount<'info>,
    /// CHECK: ví host/streamer (tuỳ chọn); server đối chiếu với ví host của phòng
    #[account(mut)]
    pub host: Option<UncheckedAccount<'info>>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Finalize<'info> {
    #[account(mut, has_one = authority)]
    pub round: Account<'info, VoteRound>,
    pub authority: Signer<'info>,
}

#[derive(Accounts)]
pub struct Withdraw<'info> {
    #[account(mut, has_one = authority)]
    pub round: Account<'info, VoteRound>,
    pub authority: Signer<'info>,
    /// CHECK: kho bạc nhận phí (Squads vault khi lên mainnet)
    #[account(mut)]
    pub treasury: UncheckedAccount<'info>,
}

#[event]
pub struct VoteCast { pub round: Pubkey, pub voter: Pubkey, pub option: u8, pub qty: u16, pub cost: u64 }
#[event]
pub struct Donated { pub match_id: [u8; 16], pub donor: Pubkey, pub pack: u8, pub nonce: [u8; 8], pub host: Pubkey, pub treasury: Pubkey, pub host_amt: u64, pub treasury_amt: u64 }
#[event]
pub struct RoundFinalized { pub round: Pubkey, pub winner: u8 }

#[error_code]
pub enum VoteError {
    #[msg("Số lựa chọn không hợp lệ")] BadOptions,
    #[msg("Vòng vote đã chốt")] Finalized,
    #[msg("Chưa chốt vòng vote")] NotFinalized,
    #[msg("Hết thời gian vote")] Closed,
    #[msg("Vượt trần phiếu trả phí mỗi ví")] Cap,
    #[msg("Gói donate không hợp lệ")] BadPack,
    #[msg("Tỉ lệ chia phải từ 0 đến 100")] BadPct,
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn quadratic() {
        assert_eq!(quadratic_cost(0, 3), 14 * UNIT_LAMPORTS);
        assert_eq!(quadratic_cost(3, 1), 16 * UNIT_LAMPORTS);
    }
    #[test]
    fn donate_split_sums() {
        for &t in DONATE_PACKS.iter() { for pct in [0u8, 30, 70, 100, 200] { let (h, tr) = donate_split(t, pct, true); assert_eq!(h + tr, t); } }
        assert_eq!(donate_split(1001, 70, true), (700, 301));
        assert_eq!(donate_split(1000, 70, false), (0, 1000));
    }
}
