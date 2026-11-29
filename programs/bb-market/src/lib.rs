use crate::program::BbMarket;
use anchor_lang::prelude::*;
use anchor_lang::system_program::{transfer, Transfer};
use mpl_core::{
    accounts::BaseAssetV1,
    instructions::TransferV1CpiBuilder,
    types::{Key as CoreKey, UpdateAuthority},
};

declare_id!("6bfuqxsYX7Vgg3TAc91PE5TDcAEvnes3kviQiGryqBB6");
pub const FEE_BPS: u64 = 350;
pub const RESELL_COOLDOWN_SEC: i64 = 300;
pub const REFERRAL_TTL_SEC: i64 = 30 * 86_400;

pub fn split_proceeds(gross: u64, has_affiliate: bool) -> (u64, u64, u64) {
    let fee = (gross as u128 * FEE_BPS as u128 / 10_000) as u64;
    let affiliate = if has_affiliate { fee / 2 } else { 0 };
    (gross - fee, fee - affiliate, affiliate)
}
pub fn minimum_bid(start: u64, highest: u64) -> Result<u64> {
    if highest == 0 {
        return Ok(start);
    }
    let step = ((highest as u128 * 5 + 99) / 100) as u64;
    highest
        .checked_add(step.max(5_000_000))
        .ok_or(error!(MarketError::Arithmetic))
}
pub fn extend_auction(original: i64, current: i64, now: i64) -> Result<i64> {
    if now >= current || current.saturating_sub(now) > 60 {
        return Ok(current);
    }
    let cap = original
        .checked_add(600)
        .ok_or(error!(MarketError::Arithmetic))?;
    Ok(current
        .checked_add(60)
        .ok_or(error!(MarketError::Arithmetic))?
        .min(cap))
}
fn floor(rarity: u8) -> Result<u64> {
    [4_000_000, 10_000_000, 25_000_000, 60_000_000, 150_000_000]
        .get(rarity as usize)
        .copied()
        .ok_or(error!(MarketError::BadAsset))
}
fn read_asset(asset: &AccountInfo) -> Result<BaseAssetV1> {
    require_keys_eq!(*asset.owner, mpl_core::ID, MarketError::BadAsset);
    let a = BaseAssetV1::try_from(asset).map_err(|_| error!(MarketError::BadAsset))?;
    require!(a.key == CoreKey::AssetV1, MarketError::BadAsset);
    Ok(a)
}
fn check_cooldown(state: &AssetState, now: i64) -> Result<()> {
    require!(
        state.last_sold_at == 0
            || now
                >= state
                    .last_sold_at
                    .checked_add(RESELL_COOLDOWN_SEC)
                    .ok_or(error!(MarketError::Arithmetic))?,
        MarketError::Cooldown
    );
    Ok(())
}
fn checked_affiliate(
    config: &MarketConfig,
    buyer: Pubkey,
    affiliate: Pubkey,
    referral: &AccountInfo,
    now: i64,
) -> Result<bool> {
    // Canonical PDA is mandatory even when uninitialized: a caller cannot omit an existing referral to bypass it.
    let expected = if *referral.owner == crate::ID {
        let data = referral.try_borrow_data()?;
        let mut bytes: &[u8] = &data;
        let r = Referral::try_deserialize(&mut bytes)
            .map_err(|_| error!(MarketError::WrongAffiliate))?;
        require_keys_eq!(r.buyer, buyer, MarketError::WrongAffiliate);
        if r.expires_at > now && r.creator != buyer {
            r.creator
        } else {
            config.treasury
        }
    } else {
        require!(
            *referral.owner == anchor_lang::system_program::ID && referral.data_is_empty(),
            MarketError::WrongAffiliate
        );
        config.treasury
    };
    require_keys_eq!(affiliate, expected, MarketError::WrongAffiliate);
    Ok(expected != config.treasury && expected != buyer)
}
fn transfer_asset<'info>(
    core: &AccountInfo<'info>,
    asset: &AccountInfo<'info>,
    payer: &AccountInfo<'info>,
    authority: &AccountInfo<'info>,
    new_owner: &AccountInfo<'info>,
    system: &AccountInfo<'info>,
    seeds: &[&[&[u8]]],
) -> Result<()> {
    TransferV1CpiBuilder::new(core)
        .asset(asset)
        .payer(payer)
        .authority(Some(authority))
        .new_owner(new_owner)
        .system_program(Some(system))
        .invoke_signed(seeds)?;
    Ok(())
}
fn send_sol<'info>(
    from: &AccountInfo<'info>,
    to: &AccountInfo<'info>,
    system: &AccountInfo<'info>,
    amount: u64,
) -> Result<()> {
    if amount > 0 {
        transfer(
            CpiContext::new(
                system.clone(),
                Transfer {
                    from: from.clone(),
                    to: to.clone(),
                },
            ),
            amount,
        )?;
    }
    Ok(())
}
fn escrow_pay(from: &AccountInfo, to: &AccountInfo, amount: u64) -> Result<()> {
    if amount == 0 {
        return Ok(());
    }
    require_keys_neq!(from.key(), to.key(), MarketError::InvalidAmount);
    let balance = from
        .lamports()
        .checked_sub(amount)
        .ok_or(error!(MarketError::Arithmetic))?;
    let received = to
        .lamports()
        .checked_add(amount)
        .ok_or(error!(MarketError::Arithmetic))?;
    **from.try_borrow_mut_lamports()? = balance;
    **to.try_borrow_mut_lamports()? = received;
    Ok(())
}
fn record_sale(
    state: &mut AssetState,
    asset: Pubkey,
    seller: Pubkey,
    buyer: Pubkey,
    gross: u64,
    affiliate: Pubkey,
    fees: (u64, u64, u64),
    kind: u8,
    now: i64,
) -> Result<()> {
    state.last_sold_at = now;
    state.sale_seq = state
        .sale_seq
        .checked_add(1)
        .ok_or(error!(MarketError::Arithmetic))?;
    emit!(TradeSettled {
        asset,
        seller,
        buyer,
        gross,
        seller_net: fees.0,
        platform_fee: fees.1,
        affiliate_fee: fees.2,
        affiliate,
        kind,
        sale_seq: state.sale_seq,
        timestamp: now
    });
    Ok(())
}

#[program]
pub mod bb_market {
    use super::*;
    pub fn init_config(ctx: Context<InitConfig>, metadata_base: String) -> Result<()> {
        require!(
            metadata_base.len() <= 128
                && (metadata_base.starts_with("https://")
                    || metadata_base.starts_with("http://127.0.0.1:")
                    || metadata_base.starts_with("http://localhost:")),
            MarketError::BadAsset
        );
        require!(
            ctx.accounts.treasury.key() != Pubkey::default(),
            MarketError::InvalidAmount
        );
        let config = &mut ctx.accounts.config;
        config.authority = ctx.accounts.authority.key();
        config.treasury = ctx.accounts.treasury.key();
        config.metadata_base = metadata_base.trim_end_matches('/').to_owned();
        Ok(())
    }
    pub fn register_asset(ctx: Context<RegisterAsset>, args: RegisterAssetArgs) -> Result<()> {
        let a = read_asset(&ctx.accounts.asset)?;
        require!(
            a.update_authority == UpdateAuthority::Address(ctx.accounts.config.authority),
            MarketError::BadAsset
        );
        require!(
            !args.item_id.is_empty()
                && args.item_id.len() <= 32
                && args
                    .item_id
                    .bytes()
                    .all(|b| b.is_ascii_alphanumeric() || b == b'_'),
            MarketError::BadAsset
        );
        require!(
            !args.instance_id.is_empty()
                && args.instance_id.len() <= 40
                && args
                    .instance_id
                    .bytes()
                    .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_'),
            MarketError::BadAsset
        );
        require!(
            !args.season_id.is_empty()
                && args.season_id.len() <= 8
                && args.serial_no > 0
                && (args.max_supply == 0 || args.serial_no <= args.max_supply as u64),
            MarketError::BadAsset
        );
        floor(args.rarity)?;
        let expected_uri = format!(
            "{}/meta/loot/{}.json?inst={}",
            ctx.accounts.config.metadata_base, args.item_id, args.instance_id
        );
        require!(a.uri == expected_uri, MarketError::BadAsset);
        let state = &mut ctx.accounts.asset_state;
        state.asset = ctx.accounts.asset.key();
        state.item_id = args.item_id;
        state.instance_id = args.instance_id;
        state.rarity = args.rarity;
        state.serial_no = args.serial_no;
        state.max_supply = args.max_supply;
        state.season_id = args.season_id;
        state.last_sold_at = 0;
        state.sale_seq = 0;
        emit!(AssetRegistered {
            asset: state.asset,
            item_id: state.item_id.clone(),
            instance_id: state.instance_id.clone(),
            rarity: state.rarity,
            serial_no: state.serial_no,
            max_supply: state.max_supply,
            season_id: state.season_id.clone()
        });
        Ok(())
    }
    pub fn register_creator(ctx: Context<RegisterCreator>, code: String) -> Result<()> {
        require!(
            (3..=16).contains(&code.len())
                && code
                    .bytes()
                    .all(|b| b.is_ascii_uppercase() || b.is_ascii_digit() || b == b'_'),
            MarketError::BadAsset
        );
        let creator = &mut ctx.accounts.creator;
        require!(
            creator.wallet == Pubkey::default()
                || (creator.wallet == ctx.accounts.wallet.key() && creator.code == code),
            MarketError::Unauthorized
        );
        creator.wallet = ctx.accounts.wallet.key();
        creator.code = code;
        Ok(())
    }
    pub fn bind_referral(ctx: Context<BindReferral>) -> Result<()> {
        require_keys_neq!(
            ctx.accounts.buyer.key(),
            ctx.accounts.creator.wallet,
            MarketError::SelfTrade
        );
        let referral = &mut ctx.accounts.referral;
        referral.buyer = ctx.accounts.buyer.key();
        referral.creator = ctx.accounts.creator.wallet;
        referral.expires_at = Clock::get()?
            .unix_timestamp
            .checked_add(REFERRAL_TTL_SEC)
            .ok_or(error!(MarketError::Arithmetic))?;
        Ok(())
    }
    pub fn list_item(
        ctx: Context<ListItem>,
        price: u64,
        kind: u8,
        duration_sec: u32,
    ) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require_keys_eq!(
            read_asset(&ctx.accounts.asset)?.owner,
            ctx.accounts.seller.key(),
            MarketError::NotOwner
        );
        check_cooldown(&ctx.accounts.asset_state, now)?;
        require!(
            price >= floor(ctx.accounts.asset_state.rarity)?,
            MarketError::FloorPrice
        );
        require!(kind <= 1, MarketError::WrongKind);
        require!(
            (kind == 0 && duration_sec == 0)
                || (kind == 1 && [300, 1800, 7200, 21600, 86400].contains(&duration_sec)),
            MarketError::InvalidDuration
        );
        let ends = if kind == 1 {
            now.checked_add(duration_sec as i64)
                .ok_or(error!(MarketError::Arithmetic))?
        } else {
            0
        };
        let l = &mut ctx.accounts.listing;
        l.asset = ctx.accounts.asset.key();
        l.seller = ctx.accounts.seller.key();
        l.kind = kind;
        l.price = price;
        l.highest_bid = 0;
        l.highest_bidder = Pubkey::default();
        l.affiliate = ctx.accounts.config.treasury;
        l.ends_at = ends;
        l.original_ends_at = ends;
        l.created_at = now;
        l.bump = ctx.bumps.listing;
        transfer_asset(
            &ctx.accounts.core_program,
            &ctx.accounts.asset,
            &ctx.accounts.seller,
            &ctx.accounts.seller,
            &l.to_account_info(),
            &ctx.accounts.system_program,
            &[],
        )?;
        emit!(ListingChanged {
            listing: l.key(),
            asset: l.asset,
            seller: l.seller,
            kind,
            price,
            ends_at: ends,
            status: 0,
            timestamp: now
        });
        Ok(())
    }
    pub fn cancel_listing(ctx: Context<CancelListing>) -> Result<()> {
        let l = &ctx.accounts.listing;
        require!(l.highest_bid == 0, MarketError::HasBids);
        let seeds: &[&[u8]] = &[b"listing", l.asset.as_ref(), &[l.bump]];
        transfer_asset(
            &ctx.accounts.core_program,
            &ctx.accounts.asset,
            &ctx.accounts.seller,
            &l.to_account_info(),
            &ctx.accounts.seller,
            &ctx.accounts.system_program,
            &[seeds],
        )?;
        emit!(ListingChanged {
            listing: l.key(),
            asset: l.asset,
            seller: l.seller,
            kind: l.kind,
            price: l.price,
            ends_at: l.ends_at,
            status: 1,
            timestamp: Clock::get()?.unix_timestamp
        });
        Ok(())
    }
    pub fn buy_now(ctx: Context<BuyNow>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let l = &ctx.accounts.listing;
        require!(l.kind == 0, MarketError::WrongKind);
        require_keys_neq!(l.seller, ctx.accounts.buyer.key(), MarketError::SelfTrade);
        check_cooldown(&ctx.accounts.asset_state, now)?;
        let affiliate = ctx.accounts.affiliate.key();
        let has_affiliate = checked_affiliate(
            &ctx.accounts.config,
            ctx.accounts.buyer.key(),
            affiliate,
            &ctx.accounts.referral,
            now,
        )?;
        let fees = split_proceeds(l.price, has_affiliate);
        send_sol(
            &ctx.accounts.buyer,
            &ctx.accounts.seller,
            &ctx.accounts.system_program,
            fees.0,
        )?;
        send_sol(
            &ctx.accounts.buyer,
            &ctx.accounts.treasury,
            &ctx.accounts.system_program,
            fees.1,
        )?;
        send_sol(
            &ctx.accounts.buyer,
            &ctx.accounts.affiliate,
            &ctx.accounts.system_program,
            fees.2,
        )?;
        let seeds: &[&[u8]] = &[b"listing", l.asset.as_ref(), &[l.bump]];
        transfer_asset(
            &ctx.accounts.core_program,
            &ctx.accounts.asset,
            &ctx.accounts.buyer,
            &l.to_account_info(),
            &ctx.accounts.buyer,
            &ctx.accounts.system_program,
            &[seeds],
        )?;
        record_sale(
            &mut ctx.accounts.asset_state,
            l.asset,
            l.seller,
            ctx.accounts.buyer.key(),
            l.price,
            affiliate,
            fees,
            0,
            now,
        )?;
        Ok(())
    }
    pub fn place_bid(ctx: Context<PlaceBid>, amount: u64) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let l = &mut ctx.accounts.listing;
        require!(l.kind == 1, MarketError::WrongKind);
        require!(now < l.ends_at, MarketError::Closed);
        require_keys_neq!(l.seller, ctx.accounts.bidder.key(), MarketError::SelfTrade);
        require!(
            amount >= minimum_bid(l.price, l.highest_bid)?,
            MarketError::LowBid
        );
        checked_affiliate(
            &ctx.accounts.config,
            ctx.accounts.bidder.key(),
            ctx.accounts.affiliate.key(),
            &ctx.accounts.referral,
            now,
        )?;
        if l.highest_bid > 0 {
            require_keys_eq!(
                ctx.accounts.previous_bidder.key(),
                l.highest_bidder,
                MarketError::Unauthorized
            );
        }
        send_sol(
            &ctx.accounts.bidder,
            &l.to_account_info(),
            &ctx.accounts.system_program,
            amount,
        )?;
        escrow_pay(
            &l.to_account_info(),
            &ctx.accounts.previous_bidder,
            l.highest_bid,
        )?;
        l.highest_bid = amount;
        l.highest_bidder = ctx.accounts.bidder.key();
        l.affiliate = ctx.accounts.affiliate.key();
        l.ends_at = extend_auction(l.original_ends_at, l.ends_at, now)?;
        emit!(BidPlaced {
            listing: l.key(),
            asset: l.asset,
            bidder: l.highest_bidder,
            amount,
            affiliate: l.affiliate,
            ends_at: l.ends_at,
            timestamp: now
        });
        Ok(())
    }
    pub fn settle_auction(ctx: Context<SettleAuction>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let l = &ctx.accounts.listing;
        require!(l.kind == 1, MarketError::WrongKind);
        require!(now >= l.ends_at, MarketError::StillOpen);
        let seeds: &[&[u8]] = &[b"listing", l.asset.as_ref(), &[l.bump]];
        if l.highest_bid == 0 {
            transfer_asset(
                &ctx.accounts.core_program,
                &ctx.accounts.asset,
                &ctx.accounts.keeper,
                &l.to_account_info(),
                &ctx.accounts.seller,
                &ctx.accounts.system_program,
                &[seeds],
            )?;
            emit!(ListingChanged {
                listing: l.key(),
                asset: l.asset,
                seller: l.seller,
                kind: 1,
                price: l.price,
                ends_at: l.ends_at,
                status: 3,
                timestamp: now
            });
        } else {
            require_keys_eq!(
                ctx.accounts.buyer.key(),
                l.highest_bidder,
                MarketError::Unauthorized
            );
            require_keys_eq!(
                ctx.accounts.affiliate.key(),
                l.affiliate,
                MarketError::WrongAffiliate
            );
            check_cooldown(&ctx.accounts.asset_state, now)?;
            let has_affiliate =
                l.affiliate != ctx.accounts.config.treasury && l.affiliate != l.highest_bidder;
            let fees = split_proceeds(l.highest_bid, has_affiliate);
            // Finish CPI before direct lamport mutations; Core does not receive every payout account.
            transfer_asset(
                &ctx.accounts.core_program,
                &ctx.accounts.asset,
                &ctx.accounts.keeper,
                &l.to_account_info(),
                &ctx.accounts.buyer,
                &ctx.accounts.system_program,
                &[seeds],
            )?;
            escrow_pay(&l.to_account_info(), &ctx.accounts.seller, fees.0)?;
            escrow_pay(&l.to_account_info(), &ctx.accounts.treasury, fees.1)?;
            escrow_pay(&l.to_account_info(), &ctx.accounts.affiliate, fees.2)?;
            record_sale(
                &mut ctx.accounts.asset_state,
                l.asset,
                l.seller,
                l.highest_bidder,
                l.highest_bid,
                l.affiliate,
                fees,
                1,
                now,
            )?;
        }
        Ok(())
    }
    pub fn make_offer(ctx: Context<MakeOffer>, price: u64, expires_at: i64) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require_keys_neq!(
            read_asset(&ctx.accounts.asset)?.owner,
            ctx.accounts.buyer.key(),
            MarketError::SelfTrade
        );
        require!(
            price >= floor(ctx.accounts.asset_state.rarity)?,
            MarketError::FloorPrice
        );
        require!(
            expires_at >= now.checked_add(60).ok_or(error!(MarketError::Arithmetic))?
                && expires_at
                    <= now
                        .checked_add(REFERRAL_TTL_SEC)
                        .ok_or(error!(MarketError::Arithmetic))?,
            MarketError::InvalidDuration
        );
        checked_affiliate(
            &ctx.accounts.config,
            ctx.accounts.buyer.key(),
            ctx.accounts.affiliate.key(),
            &ctx.accounts.referral,
            now,
        )?;
        let o = &mut ctx.accounts.offer;
        o.asset = ctx.accounts.asset.key();
        o.buyer = ctx.accounts.buyer.key();
        o.price = price;
        o.affiliate = ctx.accounts.affiliate.key();
        o.expires_at = expires_at;
        o.bump = ctx.bumps.offer;
        send_sol(
            &ctx.accounts.buyer,
            &o.to_account_info(),
            &ctx.accounts.system_program,
            price,
        )?;
        emit!(OfferChanged {
            offer: o.key(),
            asset: o.asset,
            buyer: o.buyer,
            price,
            affiliate: o.affiliate,
            expires_at,
            status: 0,
            timestamp: now
        });
        Ok(())
    }
    pub fn accept_offer(ctx: Context<AcceptOffer>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let o = &ctx.accounts.offer;
        require!(now < o.expires_at, MarketError::Closed);
        require_keys_neq!(ctx.accounts.seller.key(), o.buyer, MarketError::SelfTrade);
        require_keys_eq!(
            read_asset(&ctx.accounts.asset)?.owner,
            ctx.accounts.seller.key(),
            MarketError::NotOwner
        );
        check_cooldown(&ctx.accounts.asset_state, now)?;
        let fees = split_proceeds(
            o.price,
            o.affiliate != ctx.accounts.config.treasury && o.affiliate != o.buyer,
        );
        // Keep the Core CPI account balance snapshot balanced before releasing escrow.
        transfer_asset(
            &ctx.accounts.core_program,
            &ctx.accounts.asset,
            &ctx.accounts.seller,
            &ctx.accounts.seller,
            &ctx.accounts.buyer,
            &ctx.accounts.system_program,
            &[],
        )?;
        escrow_pay(&o.to_account_info(), &ctx.accounts.seller, fees.0)?;
        escrow_pay(&o.to_account_info(), &ctx.accounts.treasury, fees.1)?;
        escrow_pay(&o.to_account_info(), &ctx.accounts.affiliate, fees.2)?;
        record_sale(
            &mut ctx.accounts.asset_state,
            o.asset,
            ctx.accounts.seller.key(),
            o.buyer,
            o.price,
            o.affiliate,
            fees,
            2,
            now,
        )?;
        emit!(OfferChanged {
            offer: o.key(),
            asset: o.asset,
            buyer: o.buyer,
            price: o.price,
            affiliate: o.affiliate,
            expires_at: o.expires_at,
            status: 1,
            timestamp: now
        });
        Ok(())
    }
    pub fn cancel_offer(ctx: Context<CancelOffer>) -> Result<()> {
        let o = &ctx.accounts.offer;
        emit!(OfferChanged {
            offer: o.key(),
            asset: o.asset,
            buyer: o.buyer,
            price: o.price,
            affiliate: o.affiliate,
            expires_at: o.expires_at,
            status: 2,
            timestamp: Clock::get()?.unix_timestamp
        });
        Ok(())
    }
    pub fn expire_offer(ctx: Context<ExpireOffer>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let o = &ctx.accounts.offer;
        require!(now >= o.expires_at, MarketError::StillOpen);
        emit!(OfferChanged {
            offer: o.key(),
            asset: o.asset,
            buyer: o.buyer,
            price: o.price,
            affiliate: o.affiliate,
            expires_at: o.expires_at,
            status: 3,
            timestamp: now
        });
        Ok(())
    }
}

#[derive(Accounts)]
pub struct InitConfig<'info> {
    #[account(init, payer=authority, space=8+MarketConfig::INIT_SPACE, seeds=[b"config"], bump)]
    pub config: Account<'info, MarketConfig>,
    #[account(mut)]
    pub authority: Signer<'info>,
    /// CHECK: Fixed recipient selected by the verified upgrade authority; not read or debited.
    pub treasury: UncheckedAccount<'info>,
    #[account(constraint=program.programdata_address()? == Some(program_data.key()) @ MarketError::Unauthorized)]
    pub program: Program<'info, BbMarket>,
    #[account(constraint=program_data.upgrade_authority_address == Some(authority.key()) @ MarketError::Unauthorized)]
    pub program_data: Account<'info, ProgramData>,
    pub system_program: Program<'info, System>,
}
#[derive(Accounts)]
pub struct RegisterAsset<'info> {
    #[account(seeds=[b"config"], bump, has_one=authority)]
    pub config: Account<'info, MarketConfig>,
    #[account(mut)]
    pub authority: Signer<'info>,
    /// CHECK: Core owner and full BaseAssetV1 metadata are verified in the handler.
    #[account(owner=mpl_core::ID)]
    pub asset: UncheckedAccount<'info>,
    #[account(init, payer=authority, space=8+AssetState::INIT_SPACE, seeds=[b"asset", asset.key().as_ref()], bump)]
    pub asset_state: Account<'info, AssetState>,
    pub system_program: Program<'info, System>,
}
#[derive(Accounts)]
pub struct RegisterCreator<'info> {
    #[account(seeds=[b"config"], bump, has_one=authority)]
    pub config: Account<'info, MarketConfig>,
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(init_if_needed, payer=authority, space=8+Creator::INIT_SPACE, seeds=[b"creator", wallet.key().as_ref()], bump)]
    pub creator: Account<'info, Creator>,
    /// CHECK: Registry entry is attested by the server authority after SIWS.
    pub wallet: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}
#[derive(Accounts)]
pub struct BindReferral<'info> {
    #[account(seeds=[b"config"], bump, has_one=authority)]
    pub config: Account<'info, MarketConfig>,
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(seeds=[b"creator", creator.wallet.as_ref()], bump)]
    pub creator: Account<'info, Creator>,
    /// CHECK: Referral destination is server-attested, not a client-selected fee recipient.
    pub buyer: UncheckedAccount<'info>,
    #[account(init_if_needed, payer=authority, space=8+Referral::INIT_SPACE, seeds=[b"referral", buyer.key().as_ref()], bump)]
    pub referral: Account<'info, Referral>,
    pub system_program: Program<'info, System>,
}
#[derive(Accounts)]
pub struct ListItem<'info> {
    #[account(seeds=[b"config"], bump)]
    pub config: Account<'info, MarketConfig>,
    #[account(mut)]
    pub seller: Signer<'info>,
    /// CHECK: Core validates the asset and owner signer in TransferV1 CPI.
    #[account(mut, owner=mpl_core::ID)]
    pub asset: UncheckedAccount<'info>,
    #[account(seeds=[b"asset", asset.key().as_ref()], bump, has_one=asset)]
    pub asset_state: Account<'info, AssetState>,
    #[account(init, payer=seller, space=8+Listing::INIT_SPACE, seeds=[b"listing", asset.key().as_ref()], bump)]
    pub listing: Account<'info, Listing>,
    /// CHECK: Executable Core program at its fixed address.
    #[account(address=mpl_core::ID, executable)]
    pub core_program: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}
#[derive(Accounts)]
pub struct CancelListing<'info> {
    #[account(seeds=[b"config"], bump)]
    pub config: Account<'info, MarketConfig>,
    #[account(mut)]
    pub seller: Signer<'info>,
    /// CHECK: Core validates asset ownership by the canonical listing PDA during CPI.
    #[account(mut, owner=mpl_core::ID)]
    pub asset: UncheckedAccount<'info>,
    #[account(seeds=[b"asset", asset.key().as_ref()], bump, has_one=asset)]
    pub asset_state: Account<'info, AssetState>,
    #[account(mut, seeds=[b"listing", asset.key().as_ref()], bump=listing.bump, has_one=asset, has_one=seller, close=seller)]
    pub listing: Account<'info, Listing>,
    /// CHECK: Fixed executable Core program.
    #[account(address=mpl_core::ID, executable)]
    pub core_program: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}
#[derive(Accounts)]
pub struct BuyNow<'info> {
    #[account(seeds=[b"config"], bump, has_one=treasury)]
    pub config: Account<'info, MarketConfig>,
    #[account(mut)]
    pub buyer: Signer<'info>,
    /// CHECK: Stored seller, receives SOL and listing rent only.
    #[account(mut)]
    pub seller: UncheckedAccount<'info>,
    /// CHECK: Validated by Core transfer CPI; program owner fixed here.
    #[account(mut, owner=mpl_core::ID)]
    pub asset: UncheckedAccount<'info>,
    #[account(mut, seeds=[b"asset", asset.key().as_ref()], bump, has_one=asset)]
    pub asset_state: Account<'info, AssetState>,
    #[account(mut, seeds=[b"listing", asset.key().as_ref()], bump=listing.bump, has_one=asset, has_one=seller, close=seller)]
    pub listing: Account<'info, Listing>,
    /// CHECK: MarketConfig treasury, receives fees only.
    #[account(mut)]
    pub treasury: UncheckedAccount<'info>,
    /// CHECK: Must match the authenticated buyer's referral, or treasury when absent.
    #[account(mut)]
    pub affiliate: UncheckedAccount<'info>,
    /// CHECK: Canonical PDA, owner/discriminator/TTL checked by checked_affiliate; may be uninitialized.
    #[account(seeds=[b"referral", buyer.key().as_ref()], bump)]
    pub referral: UncheckedAccount<'info>,
    /// CHECK: Fixed executable Core program.
    #[account(address=mpl_core::ID, executable)]
    pub core_program: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}
#[derive(Accounts)]
pub struct PlaceBid<'info> {
    #[account(seeds=[b"config"], bump)]
    pub config: Account<'info, MarketConfig>,
    #[account(mut)]
    pub bidder: Signer<'info>,
    /// CHECK: Used to derive and constrain the already escrowed listing.
    #[account(owner=mpl_core::ID)]
    pub asset: UncheckedAccount<'info>,
    #[account(mut, seeds=[b"listing", asset.key().as_ref()], bump=listing.bump, has_one=asset)]
    pub listing: Account<'info, Listing>,
    /// CHECK: Handler checks exact previous winning bidder before any refund.
    #[account(mut)]
    pub previous_bidder: UncheckedAccount<'info>,
    /// CHECK: Validated against buyer referral before accepting escrow.
    pub affiliate: UncheckedAccount<'info>,
    /// CHECK: Canonical PDA, owner/discriminator/TTL checked by checked_affiliate; may be uninitialized.
    #[account(seeds=[b"referral", bidder.key().as_ref()], bump)]
    pub referral: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}
#[derive(Accounts)]
pub struct SettleAuction<'info> {
    #[account(seeds=[b"config"], bump, has_one=treasury)]
    pub config: Account<'info, MarketConfig>,
    #[account(mut)]
    pub keeper: Signer<'info>,
    /// CHECK: Stored listing seller; receives sale proceeds and remaining rent.
    #[account(mut)]
    pub seller: UncheckedAccount<'info>,
    /// CHECK: Handler checks winning bidder; no-bid auctions transfer to seller instead.
    #[account(mut)]
    pub buyer: UncheckedAccount<'info>,
    /// CHECK: Validated by Core transfer CPI.
    #[account(mut, owner=mpl_core::ID)]
    pub asset: UncheckedAccount<'info>,
    #[account(mut, seeds=[b"asset", asset.key().as_ref()], bump, has_one=asset)]
    pub asset_state: Account<'info, AssetState>,
    #[account(mut, seeds=[b"listing", asset.key().as_ref()], bump=listing.bump, has_one=asset, has_one=seller, close=seller)]
    pub listing: Account<'info, Listing>,
    /// CHECK: MarketConfig-bound fee recipient.
    #[account(mut)]
    pub treasury: UncheckedAccount<'info>,
    /// CHECK: Must match winning bid's stored affiliate; never client-substituted.
    #[account(mut)]
    pub affiliate: UncheckedAccount<'info>,
    /// CHECK: Fixed executable Core program.
    #[account(address=mpl_core::ID, executable)]
    pub core_program: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}
#[derive(Accounts)]
pub struct MakeOffer<'info> {
    #[account(seeds=[b"config"], bump)]
    pub config: Account<'info, MarketConfig>,
    #[account(mut)]
    pub buyer: Signer<'info>,
    /// CHECK: Handler reads Core asset and prevents offering to oneself.
    #[account(owner=mpl_core::ID)]
    pub asset: UncheckedAccount<'info>,
    #[account(seeds=[b"asset", asset.key().as_ref()], bump, has_one=asset)]
    pub asset_state: Account<'info, AssetState>,
    #[account(init, payer=buyer, space=8+Offer::INIT_SPACE, seeds=[b"offer", asset.key().as_ref(), buyer.key().as_ref()], bump)]
    pub offer: Account<'info, Offer>,
    /// CHECK: Must match the authenticated buyer's current referral.
    pub affiliate: UncheckedAccount<'info>,
    /// CHECK: Canonical PDA, owner/discriminator/TTL checked by checked_affiliate; may be uninitialized.
    #[account(seeds=[b"referral", buyer.key().as_ref()], bump)]
    pub referral: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}
#[derive(Accounts)]
pub struct AcceptOffer<'info> {
    #[account(seeds=[b"config"], bump, has_one=treasury)]
    pub config: Account<'info, MarketConfig>,
    #[account(mut)]
    pub seller: Signer<'info>,
    /// CHECK: Bound to offer buyer, receives NFT and unused rent only.
    #[account(mut)]
    pub buyer: UncheckedAccount<'info>,
    /// CHECK: Core CPI requires the current asset owner's signature.
    #[account(mut, owner=mpl_core::ID)]
    pub asset: UncheckedAccount<'info>,
    #[account(mut, seeds=[b"asset", asset.key().as_ref()], bump, has_one=asset)]
    pub asset_state: Account<'info, AssetState>,
    #[account(mut, seeds=[b"offer", asset.key().as_ref(), buyer.key().as_ref()], bump=offer.bump, has_one=asset, has_one=buyer, has_one=affiliate, close=buyer)]
    pub offer: Account<'info, Offer>,
    /// CHECK: MarketConfig-bound fee recipient.
    #[account(mut)]
    pub treasury: UncheckedAccount<'info>,
    /// CHECK: Bound to immutable offer affiliate.
    #[account(mut)]
    pub affiliate: UncheckedAccount<'info>,
    /// CHECK: Fixed executable Core program.
    #[account(address=mpl_core::ID, executable)]
    pub core_program: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}
#[derive(Accounts)]
pub struct CancelOffer<'info> {
    #[account(mut)]
    pub buyer: Signer<'info>,
    #[account(mut, seeds=[b"offer", offer.asset.as_ref(), buyer.key().as_ref()], bump=offer.bump, has_one=buyer, close=buyer)]
    pub offer: Account<'info, Offer>,
}
#[derive(Accounts)]
pub struct ExpireOffer<'info> {
    pub keeper: Signer<'info>,
    /// CHECK: Exact recorded buyer; all escrow and rent return to this account.
    #[account(mut)]
    pub buyer: UncheckedAccount<'info>,
    #[account(mut, seeds=[b"offer", offer.asset.as_ref(), buyer.key().as_ref()], bump=offer.bump, has_one=buyer, close=buyer)]
    pub offer: Account<'info, Offer>,
}
#[account]
#[derive(InitSpace)]
pub struct MarketConfig {
    pub authority: Pubkey,
    pub treasury: Pubkey,
    #[max_len(128)]
    pub metadata_base: String,
}
#[account]
#[derive(InitSpace)]
pub struct AssetState {
    pub asset: Pubkey,
    #[max_len(32)]
    pub item_id: String,
    #[max_len(40)]
    pub instance_id: String,
    pub rarity: u8,
    pub serial_no: u64,
    pub max_supply: u32,
    #[max_len(8)]
    pub season_id: String,
    pub last_sold_at: i64,
    pub sale_seq: u64,
}
#[account]
#[derive(InitSpace)]
pub struct Creator {
    pub wallet: Pubkey,
    #[max_len(16)]
    pub code: String,
}
#[account]
#[derive(InitSpace)]
pub struct Referral {
    pub buyer: Pubkey,
    pub creator: Pubkey,
    pub expires_at: i64,
}
#[account]
#[derive(InitSpace)]
pub struct Listing {
    pub asset: Pubkey,
    pub seller: Pubkey,
    pub kind: u8,
    pub price: u64,
    pub highest_bid: u64,
    pub highest_bidder: Pubkey,
    pub affiliate: Pubkey,
    pub ends_at: i64,
    pub original_ends_at: i64,
    pub created_at: i64,
    pub bump: u8,
}
#[account]
#[derive(InitSpace)]
pub struct Offer {
    pub asset: Pubkey,
    pub buyer: Pubkey,
    pub price: u64,
    pub affiliate: Pubkey,
    pub expires_at: i64,
    pub bump: u8,
}
#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct RegisterAssetArgs {
    pub item_id: String,
    pub instance_id: String,
    pub rarity: u8,
    pub serial_no: u64,
    pub max_supply: u32,
    pub season_id: String,
}
#[event]
pub struct AssetRegistered {
    pub asset: Pubkey,
    pub item_id: String,
    pub instance_id: String,
    pub rarity: u8,
    pub serial_no: u64,
    pub max_supply: u32,
    pub season_id: String,
}
#[event]
pub struct ListingChanged {
    pub listing: Pubkey,
    pub asset: Pubkey,
    pub seller: Pubkey,
    pub kind: u8,
    pub price: u64,
    pub ends_at: i64,
    pub status: u8,
    pub timestamp: i64,
}
#[event]
pub struct BidPlaced {
    pub listing: Pubkey,
    pub asset: Pubkey,
    pub bidder: Pubkey,
    pub amount: u64,
    pub affiliate: Pubkey,
    pub ends_at: i64,
    pub timestamp: i64,
}
#[event]
pub struct TradeSettled {
    pub asset: Pubkey,
    pub seller: Pubkey,
    pub buyer: Pubkey,
    pub gross: u64,
    pub seller_net: u64,
    pub platform_fee: u64,
    pub affiliate_fee: u64,
    pub affiliate: Pubkey,
    pub kind: u8,
    pub sale_seq: u64,
    pub timestamp: i64,
}
#[event]
pub struct OfferChanged {
    pub offer: Pubkey,
    pub asset: Pubkey,
    pub buyer: Pubkey,
    pub price: u64,
    pub affiliate: Pubkey,
    pub expires_at: i64,
    pub status: u8,
    pub timestamp: i64,
}
#[error_code]
pub enum MarketError {
    #[msg("Unauthorized authority or account")]
    Unauthorized,
    #[msg("Asset or metadata is not registered loot")]
    BadAsset,
    #[msg("Invalid amount or payout account")]
    InvalidAmount,
    #[msg("Price below rarity floor")]
    FloorPrice,
    #[msg("Asset cannot resell for five minutes after purchase")]
    Cooldown,
    #[msg("Signer is not the current Core owner")]
    NotOwner,
    #[msg("Wrong listing kind")]
    WrongKind,
    #[msg("Cannot cancel after a bid")]
    HasBids,
    #[msg("Auction or offer has ended")]
    Closed,
    #[msg("Auction or offer has not ended")]
    StillOpen,
    #[msg("Self-trading is forbidden")]
    SelfTrade,
    #[msg("Bid increment must be at least 5% or 0.005 SOL, whichever is larger")]
    LowBid,
    #[msg("Invalid duration")]
    InvalidDuration,
    #[msg("Affiliate does not match the verified referral")]
    WrongAffiliate,
    #[msg("Arithmetic overflow or insufficient escrow")]
    Arithmetic,
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn fees_conserve_every_lamport() {
        for gross in [0, 1, 28, 29, 57, 58, 9_999, 10_001, 200_000_000, u64::MAX] {
            for affiliate in [false, true] {
                let (seller, treasury, creator) = split_proceeds(gross, affiliate);
                assert_eq!(
                    seller as u128 + treasury as u128 + creator as u128,
                    gross as u128
                );
                let total = (gross as u128 * 350 / 10_000) as u64;
                assert_eq!(seller, gross - total);
                assert_eq!(creator, if affiliate { total / 2 } else { 0 });
            }
        }
    }
    #[test]
    fn bid_step_and_anti_snipe_boundaries() {
        assert_eq!(minimum_bid(100_000_000, 0).unwrap(), 100_000_000);
        assert_eq!(minimum_bid(100_000_000, 100_000_000).unwrap(), 105_000_000);
        assert_eq!(minimum_bid(1, 50_000_001).unwrap(), 55_000_001);
        assert_eq!(minimum_bid(1, 200_000_001).unwrap(), 210_000_002);
        assert!(minimum_bid(1, u64::MAX).is_err());
        assert_eq!(extend_auction(1000, 1000, 939).unwrap(), 1000);
        assert_eq!(extend_auction(1000, 1000, 940).unwrap(), 1060);
        assert_eq!(extend_auction(1000, 1540, 1500).unwrap(), 1600);
        assert_eq!(extend_auction(1000, 1600, 1550).unwrap(), 1600);
    }
}
