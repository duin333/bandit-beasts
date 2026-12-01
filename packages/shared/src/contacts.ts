export interface FriendsSnapshot {
  friends: { wallet: string; online: boolean }[];
  incoming: string[];
  outgoing: string[];
}
export type VoiceSignal =
  | { description: { type: 'offer' | 'answer'; sdp: string } }
  | { candidate: { candidate: string; sdpMid: string | null; sdpMLineIndex: number | null; usernameFragment?: string | null } };
export interface VoiceIceServer { urls: string[]; username?: string; credential?: string }
export type ContactsC2S =
  | { t: 'friendsGet' }
  | { t: 'friendRequest' | 'friendAccept' | 'friendRemove'; wallet: string }
  | { t: 'siwsLogout' }
  | { t: 'voiceJoin'; on: boolean }
  | { t: 'voiceSignal'; to: string; signal: VoiceSignal };
export type ContactsS2C =
  | { t: 'friendsState'; wallet: string | null; state: FriendsSnapshot }
  | { t: 'voicePeers'; self: string; room: string | null; peers: string[]; iceServers: VoiceIceServer[] }
  | { t: 'voiceSignal'; from: string; signal: VoiceSignal };
