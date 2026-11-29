/**
 * Serverless WebRTC Signalling Helpers
 *
 * External STUN configuration:
 * Uses Google's lightweight public STUN endpoints solely for NAT candidate discovery.
 * TURN relay servers are intentionally omitted by default to avoid mandatory
 * external relay infrastructure; symmetric NATs or strict corporate firewalls may
 * block direct peer-to-peer connections unless peers share a permissive network.
 */
export const WEBRTC_ICE_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export interface HostOfferSignal {
  v: 1;
  kind: 'offer';
  roomId: string;
  roomName: string;
  inviteId: string;
  hostName: string;
  sdp: string;
}

export interface GuestAnswerSignal {
  v: 1;
  kind: 'answer';
  roomId: string;
  inviteId: string;
  peerId: string;
  displayName: string;
  sdp: string;
}

export type SignalPacket = HostOfferSignal | GuestAnswerSignal;

function utf8ToBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUtf8(b64url: string): string {
  const clean = b64url.trim().replace(/-/g, '+').replace(/_/g, '/');
  const pad = clean.length % 4 === 0 ? '' : '='.repeat(4 - (clean.length % 4));
  const binary = atob(clean + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeSignalPacket(packet: SignalPacket): string {
  const prefix = packet.kind === 'offer' ? 'LM-OFFER:' : 'LM-ANSWER:';
  return prefix + utf8ToBase64Url(JSON.stringify(packet));
}

export function decodeSignalPacket(rawInput: string): SignalPacket {
  let trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('Connection code is empty.');
  }

  // Also allow pasting a full invitation URL containing ?invite=...
  if (trimmed.includes('invite=')) {
    try {
      const url = new URL(trimmed);
      const param = url.searchParams.get('invite');
      if (param) trimmed = param.trim();
    } catch {
      const match = trimmed.match(/invite=([^&\s]+)/);
      if (match?.[1]) trimmed = decodeURIComponent(match[1]);
    }
  }

  let body = trimmed;
  if (body.startsWith('LM-OFFER:')) {
    body = body.slice('LM-OFFER:'.length);
  } else if (body.startsWith('LM-ANSWER:')) {
    body = body.slice('LM-ANSWER:'.length);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(base64UrlToUtf8(body));
  } catch {
    throw new Error(
      'Invalid WebRTC connection code. Ensure you copied the entire offer or response code.'
    );
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Malformed WebRTC signalling payload.');
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.v !== 1 || typeof obj.roomId !== 'string' || typeof obj.sdp !== 'string') {
    throw new Error('Unsupported or corrupted WebRTC signalling code.');
  }

  if (obj.kind === 'offer') {
    if (
      typeof obj.roomName !== 'string' ||
      typeof obj.inviteId !== 'string' ||
      typeof obj.hostName !== 'string'
    ) {
      throw new Error('Incomplete host invitation offer.');
    }
    return {
      v: 1,
      kind: 'offer',
      roomId: obj.roomId,
      roomName: obj.roomName,
      inviteId: obj.inviteId,
      hostName: obj.hostName,
      sdp: obj.sdp,
    };
  }

  if (obj.kind === 'answer') {
    if (
      typeof obj.inviteId !== 'string' ||
      typeof obj.peerId !== 'string' ||
      typeof obj.displayName !== 'string'
    ) {
      throw new Error('Incomplete collaborator response code.');
    }
    return {
      v: 1,
      kind: 'answer',
      roomId: obj.roomId,
      inviteId: obj.inviteId,
      peerId: obj.peerId,
      displayName: obj.displayName,
      sdp: obj.sdp,
    };
  }

  throw new Error('Unknown signalling packet type.');
}

export function buildInvitationUrl(offerCode: string): string {
  if (typeof window === 'undefined') return `?invite=${encodeURIComponent(offerCode)}`;
  const url = new URL(window.location.href);
  url.searchParams.set('invite', offerCode);
  return url.toString();
}

export function generateRoomId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'ALCH-';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function generatePeerId(prefix = 'peer'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function isWebRtcSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.RTCPeerConnection === 'function'
  );
}
