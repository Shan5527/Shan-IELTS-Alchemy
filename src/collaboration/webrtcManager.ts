import {
  decodeSignalPacket,
  encodeSignalPacket,
  generatePeerId,
  isWebRtcSupported,
  WEBRTC_ICE_CONFIG,
  type GuestAnswerSignal,
  type HostOfferSignal,
} from './signalling';
import type { PeerConnectionStatus, WireMessage } from './types';

export const MAX_COLLABORATORS = 5;

/**
 * Waits for RTCPeerConnection ICE gathering to finish (or hits a safe timeout
 * once at least one local/host candidate is collected) so the full SDP can be
 * exchanged serverlessly via copy/paste or QR code without trickle signalling.
 */
function waitForIceGathering(
  pc: RTCPeerConnection,
  timeoutMs = 2600
): Promise<void> {
  if (pc.iceGatheringState === 'complete') {
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      pc.removeEventListener('icegatheringstatechange', onState);
      pc.removeEventListener('icecandidate', onCandidate);
      window.clearTimeout(timer);
      resolve();
    };
    const onState = () => {
      if (pc.iceGatheringState === 'complete') finish();
    };
    const onCandidate = (e: RTCPeerConnectionIceEvent) => {
      if (!e.candidate) finish();
    };
    const timer = window.setTimeout(finish, timeoutMs);
    pc.addEventListener('icegatheringstatechange', onState);
    pc.addEventListener('icecandidate', onCandidate);
  });
}

export interface PendingInviteSlot {
  inviteId: string;
  offerCode: string;
  createdAt: number;
  status: 'awaiting-answer' | 'connecting' | 'connected';
  peerId?: string;
  displayName?: string;
}

interface HostPeerRecord {
  inviteId: string;
  peerId: string | null;
  displayName: string;
  pc: RTCPeerConnection;
  dc: RTCDataChannel;
  status: PeerConnectionStatus;
}

export interface HostHubCallbacks {
  onPeerConnected: (peerId: string, displayName: string) => void;
  onPeerStatusChange: (peerId: string, status: PeerConnectionStatus) => void;
  onPeerDisconnected: (peerId: string) => void;
  onMessage: (peerId: string, msg: WireMessage) => void;
}

/**
 * Genuine Multi-Peer WebRTC Host Hub (Star Topology).
 * Each invited collaborator gets an independent RTCPeerConnection + RTCDataChannel
 * coordinated directly by the Host browser with zero central server.
 */
export class HostPeerHub {
  private readonly roomId: string;
  private roomName: string;
  private readonly hostName: string;
  private readonly callbacks: HostHubCallbacks;
  private readonly slotsByInviteId = new Map<string, HostPeerRecord>();
  private readonly peerToInviteId = new Map<string, string>();
  private heartbeatTimer: number | null = null;
  private closed = false;

  constructor(
    roomId: string,
    roomName: string,
    hostName: string,
    callbacks: HostHubCallbacks
  ) {
    if (!isWebRtcSupported()) {
      throw new Error(
        'WebRTC is not supported in this browser. Live peer-to-peer collaboration requires Chrome, Edge, Firefox, or Safari.'
      );
    }
    this.roomId = roomId;
    this.roomName = roomName;
    this.hostName = hostName;
    this.callbacks = callbacks;

    this.heartbeatTimer = window.setInterval(() => {
      this.broadcast({ kind: 'ping', ts: Date.now() });
    }, 5000);
  }

  public setRoomName(nextName: string): void {
    this.roomName = nextName;
  }

  public getConnectedPeerCount(): number {
    let count = 0;
    for (const rec of this.slotsByInviteId.values()) {
      if (rec.dc.readyState === 'open') count++;
    }
    return count;
  }

  /**
   * Creates a fresh independent RTCPeerConnection + RTCDataChannel slot and
   * returns an encoded serverless WebRTC Offer Code for one collaborator.
   */
  public async createInviteOffer(): Promise<PendingInviteSlot> {
    if (this.closed) {
      throw new Error('This collaboration room has already been closed.');
    }
    if (this.getConnectedPeerCount() >= MAX_COLLABORATORS) {
      throw new Error(
        `Maximum of ${MAX_COLLABORATORS} simultaneous collaborators reached.`
      );
    }

    const inviteId = generatePeerId('inv');
    const pc = new RTCPeerConnection(WEBRTC_ICE_CONFIG);
    const dc = pc.createDataChannel('leximotion-sync', { ordered: true });

    const rec: HostPeerRecord = {
      inviteId,
      peerId: null,
      displayName: 'Connecting…',
      pc,
      dc,
      status: 'connecting',
    };
    this.slotsByInviteId.set(inviteId, rec);

    dc.onopen = () => {
      if (this.closed) return;
      rec.status = 'online';
      if (rec.peerId) {
        this.callbacks.onPeerConnected(rec.peerId, rec.displayName);
      }
    };

    dc.onmessage = (event: MessageEvent) => {
      if (this.closed || typeof event.data !== 'string') return;
      try {
        const msg = JSON.parse(event.data) as WireMessage;
        if (msg.kind === 'ping') {
          this.sendToRecord(rec, { kind: 'pong', ts: msg.ts });
          return;
        }
        if (msg.kind === 'pong') return;
        if (msg.kind === 'hello' && !rec.peerId) {
          rec.peerId = msg.peerId;
          rec.displayName = msg.displayName;
          this.peerToInviteId.set(msg.peerId, inviteId);
          this.callbacks.onPeerConnected(msg.peerId, msg.displayName);
        }
        if (rec.peerId) {
          this.callbacks.onMessage(rec.peerId, msg);
        }
      } catch {
        // Ignore malformed packets
      }
    };

    dc.onclose = () => {
      if (this.closed) return;
      rec.status = 'offline';
      if (rec.peerId) {
        this.callbacks.onPeerDisconnected(rec.peerId);
      }
    };

    pc.onconnectionstatechange = () => {
      if (this.closed || !rec.peerId) return;
      const st = pc.connectionState;
      if (st === 'connected') {
        rec.status = 'online';
        this.callbacks.onPeerStatusChange(rec.peerId, 'online');
      } else if (st === 'disconnected') {
        rec.status = 'reconnecting';
        this.callbacks.onPeerStatusChange(rec.peerId, 'reconnecting');
      } else if (st === 'failed' || st === 'closed') {
        rec.status = 'offline';
        this.callbacks.onPeerDisconnected(rec.peerId);
      }
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await waitForIceGathering(pc);

    const localSdp = pc.localDescription?.sdp;
    if (!localSdp) {
      this.disposeSlot(inviteId);
      throw new Error('Failed to gather WebRTC SDP offer.');
    }

    const packet: HostOfferSignal = {
      v: 1,
      kind: 'offer',
      roomId: this.roomId,
      roomName: this.roomName,
      inviteId,
      hostName: this.hostName,
      sdp: localSdp,
    };

    return {
      inviteId,
      offerCode: encodeSignalPacket(packet),
      createdAt: Date.now(),
      status: 'awaiting-answer',
    };
  }

  /**
   * Completes the serverless WebRTC handshake using the joiner's Answer Code.
   */
  public async acceptJoinerAnswer(
    answerCode: string
  ): Promise<{ peerId: string; displayName: string; inviteId: string }> {
    const decoded = decodeSignalPacket(answerCode);
    if (decoded.kind !== 'answer') {
      throw new Error(
        'Expected a collaborator Response Code (LM-ANSWER), not a Host Offer.'
      );
    }
    if (decoded.roomId !== this.roomId) {
      throw new Error(
        `This response code belongs to room "${decoded.roomId}", not this room ("${this.roomId}").`
      );
    }

    const rec = this.slotsByInviteId.get(decoded.inviteId);
    if (!rec) {
      throw new Error(
        'No matching pending invitation found for that response code. Generate a fresh invite slot first.'
      );
    }

    rec.peerId = decoded.peerId;
    rec.displayName = decoded.displayName;
    this.peerToInviteId.set(decoded.peerId, decoded.inviteId);

    await rec.pc.setRemoteDescription({
      type: 'answer',
      sdp: decoded.sdp,
    });

    // If DataChannel is already open immediately on loopback/LAN
    if (rec.dc.readyState === 'open') {
      rec.status = 'online';
      this.callbacks.onPeerConnected(rec.peerId, rec.displayName);
    }

    return {
      peerId: decoded.peerId,
      displayName: decoded.displayName,
      inviteId: decoded.inviteId,
    };
  }

  private sendToRecord(rec: HostPeerRecord, msg: WireMessage): boolean {
    if (rec.dc.readyState !== 'open') return false;
    try {
      rec.dc.send(JSON.stringify(msg));
      return true;
    } catch {
      return false;
    }
  }

  public sendToPeer(peerId: string, msg: WireMessage): boolean {
    const invId = this.peerToInviteId.get(peerId);
    if (!invId) return false;
    const rec = this.slotsByInviteId.get(invId);
    if (!rec) return false;
    return this.sendToRecord(rec, msg);
  }

  public broadcast(msg: WireMessage, excludePeerId?: string): void {
    for (const rec of this.slotsByInviteId.values()) {
      if (excludePeerId && rec.peerId === excludePeerId) continue;
      this.sendToRecord(rec, msg);
    }
  }

  public kickPeer(peerId: string, reason = 'Removed by room Host.'): void {
    this.sendToPeer(peerId, { kind: 'peer:kicked', reason });
    const invId = this.peerToInviteId.get(peerId);
    if (invId) {
      window.setTimeout(() => this.disposeSlot(invId), 120);
    }
  }

  private disposeSlot(inviteId: string): void {
    const rec = this.slotsByInviteId.get(inviteId);
    if (!rec) return;
    if (rec.peerId) {
      this.peerToInviteId.delete(rec.peerId);
    }
    this.slotsByInviteId.delete(inviteId);
    try {
      rec.dc.close();
    } catch {
      // ignore
    }
    try {
      rec.pc.close();
    } catch {
      // ignore
    }
  }

  public endSession(reason = 'The Host ended this collaboration session.'): void {
    if (this.closed) return;
    this.broadcast({ kind: 'session:ended', reason });
    this.closed = true;
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    const ids = Array.from(this.slotsByInviteId.keys());
    window.setTimeout(() => {
      ids.forEach((id) => this.disposeSlot(id));
    }, 150);
  }
}

export interface GuestClientCallbacks {
  onConnected: () => void;
  onMessage: (msg: WireMessage) => void;
  onConnectionStateChange: (state: 'connecting' | 'connected' | 'reconnecting' | 'closed') => void;
}

/**
 * Genuine WebRTC Collaborator Client connecting directly to the Host Browser.
 */
export class GuestPeerClient {
  public readonly peerId: string;
  public readonly displayName: string;
  public readonly roomId: string;
  public readonly roomName: string;
  public readonly hostName: string;
  private readonly pc: RTCPeerConnection;
  private dc: RTCDataChannel | null = null;
  private readonly callbacks: GuestClientCallbacks;
  private closed = false;
  private reconnectDeadlineTimer: number | null = null;
  private readonly reconnectGraceMs: number;

  constructor(
    offer: HostOfferSignal,
    displayName: string,
    callbacks: GuestClientCallbacks,
    reconnectGraceMs = 12000
  ) {
    if (!isWebRtcSupported()) {
      throw new Error('WebRTC is not supported in this browser.');
    }
    this.peerId = generatePeerId('guest');
    this.displayName = displayName.trim() || 'Collaborator';
    this.roomId = offer.roomId;
    this.roomName = offer.roomName;
    this.hostName = offer.hostName;
    this.callbacks = callbacks;
    this.reconnectGraceMs = reconnectGraceMs;
    this.pc = new RTCPeerConnection(WEBRTC_ICE_CONFIG);

    this.pc.ondatachannel = (event: RTCDataChannelEvent) => {
      if (this.closed) return;
      const channel = event.channel;
      this.dc = channel;

      channel.onopen = () => {
        if (this.closed) return;
        this.clearReconnectTimer();
        this.send({
          kind: 'hello',
          peerId: this.peerId,
          displayName: this.displayName,
        });
        this.callbacks.onConnectionStateChange('connected');
        this.callbacks.onConnected();
      };

      channel.onmessage = (msgEv: MessageEvent) => {
        if (this.closed || typeof msgEv.data !== 'string') return;
        try {
          const msg = JSON.parse(msgEv.data) as WireMessage;
          if (msg.kind === 'ping') {
            this.send({ kind: 'pong', ts: msg.ts });
            return;
          }
          if (msg.kind === 'pong') return;
          this.callbacks.onMessage(msg);
        } catch {
          // ignore
        }
      };

      channel.onclose = () => {
        if (this.closed) return;
        this.beginReconnectGrace();
      };
    };

    this.pc.onconnectionstatechange = () => {
      if (this.closed) return;
      const st = this.pc.connectionState;
      if (st === 'connected') {
        this.clearReconnectTimer();
        this.callbacks.onConnectionStateChange('connected');
      } else if (st === 'disconnected') {
        this.beginReconnectGrace();
      } else if (st === 'failed' || st === 'closed') {
        this.clearReconnectTimer();
        this.callbacks.onConnectionStateChange('closed');
      }
    };
  }

  private clearReconnectTimer(): void {
    if (this.reconnectDeadlineTimer !== null) {
      window.clearTimeout(this.reconnectDeadlineTimer);
      this.reconnectDeadlineTimer = null;
    }
  }

  private beginReconnectGrace(): void {
    if (this.closed || this.reconnectDeadlineTimer !== null) return;
    this.callbacks.onConnectionStateChange('reconnecting');
    try {
      this.pc.restartIce();
    } catch {
      // restartIce optional in some browsers
    }
    this.reconnectDeadlineTimer = window.setTimeout(() => {
      if (this.closed) return;
      if (this.pc.connectionState !== 'connected' || this.dc?.readyState !== 'open') {
        this.callbacks.onConnectionStateChange('closed');
      }
    }, this.reconnectGraceMs);
  }

  /**
   * Accepts the Host Offer SDP and produces a compact serverless Response Code
   * for the Host to paste and confirm.
   */
  public async buildAnswerCode(offer: HostOfferSignal): Promise<string> {
    await this.pc.setRemoteDescription({
      type: 'offer',
      sdp: offer.sdp,
    });
    const answer = await this.pc.createAnswer();
    await this.pc.setLocalDescription(answer);
    await waitForIceGathering(this.pc);

    const localSdp = this.pc.localDescription?.sdp;
    if (!localSdp) {
      throw new Error('Failed to generate WebRTC response SDP.');
    }

    const packet: GuestAnswerSignal = {
      v: 1,
      kind: 'answer',
      roomId: offer.roomId,
      inviteId: offer.inviteId,
      peerId: this.peerId,
      displayName: this.displayName,
      sdp: localSdp,
    };

    return encodeSignalPacket(packet);
  }

  public send(msg: WireMessage): boolean {
    if (!this.dc || this.dc.readyState !== 'open') return false;
    try {
      this.dc.send(JSON.stringify(msg));
      return true;
    } catch {
      return false;
    }
  }

  public close(): void {
    if (this.closed) return;
    this.closed = true;
    this.clearReconnectTimer();
    try {
      this.dc?.close();
    } catch {
      // ignore
    }
    try {
      this.pc.close();
    } catch {
      // ignore
    }
    this.dc = null;
  }
}
