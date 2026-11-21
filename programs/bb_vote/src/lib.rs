//! bb_vote: VoteRound PDA cho mỗi cửa sổ Sự kiện Hỗn loạn.
//! - Server (authority) mở vòng vote với N lựa chọn.
//! - Khán giả cast_vote(option, qty): trả phí quadratic (Σ n², n = 1..qty) vào PDA, cộng phiếu.
//!   Mỗi ví có trần phiếu trả phí / vòng (chống cá voi).
//! - Server finalize: cộng phiếu miễn phí (off-chain) + ghi hash danh sách phiếu miễn phí để kiểm chứng.
//! - Server withdraw: rút phí về kho bạc (Squads multisig khi lên mainnet).
use anchor_lang::prelude::*;
use anchor_lang::system_program::{transfer, Transfer};

declare_id!("HEGTerpvuc4cmGgatfbHTjYFnrCPm9BQFGMEpCaxYLL1");

pub const MAX_OPTIONS: usize = 4;
pub const MAX_PAID_PER_WALLET: u16 = 10;
pub const UNIT_LAMPORTS: u64 = 1_000_000; // 0.001 SOL devnet

pub fn quadratic_cost(already: u16, qty: u16) -> u64 {
    // phiếu thứ n tốn n² đơn vị, tính tiếp từ số phiếu ví đã mua trong vòng này
    (already + 1..=already + qty).map(|n| (n as u64) * (n as u64)).sum::<u64>() * UNIT_LAMPORTS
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
pub struct RoundFinalized { pub round: Pubkey, pub winner: u8 }

#[error_code]
pub enum VoteError {
    #[msg("Số lựa chọn không hợp lệ")] BadOptions,
    #[msg("Vòng vote đã chốt")] Finalized,
    #[msg("Chưa chốt vòng vote")] NotFinalized,
    #[msg("Hết thời gian vote")] Closed,
    #[msg("Vượt trần phiếu trả phí mỗi ví")] Cap,
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn quadratic() {
        assert_eq!(quadratic_cost(0, 3), 14 * UNIT_LAMPORTS);
        assert_eq!(quadratic_cost(3, 1), 16 * UNIT_LAMPORTS);
    }
}
