'use client';

import { Peer } from 'peerjs';
import type { DataConnection, PeerError } from 'peerjs';
import type { AttackKind, RemoteSnapshot } from '@/store/game';

export type NetPacket =
  | { type: 'state'; state: RemoteSnapshot }
  | { type: 'ready'; nickname: string }
  | { type: 'hit'; kind: AttackKind; damage: number; combo: number }
  | { type: 'rematch' };

type StatusHandler = (status: 'waiting' | 'connected' | 'error', message: string, peerId?: string) => void;
type PacketHandler = (packet: NetPacket) => void;

let peer: Peer | null = null;
let connection: DataConnection | null = null;

function wireConnection(conn: DataConnection, onStatus: StatusHandler, onPacket: PacketHandler) {
  connection = conn;
  conn.on('open', () => onStatus('connected', 'Peer-to-peer data channel connected.'));
  conn.on('data', (payload) => {
    if (!payload || typeof payload !== 'object' || !('type' in payload)) return;
    onPacket(payload as NetPacket);
  });
  conn.on('close', () => {
    connection = null;
    onStatus('waiting', 'Opponent disconnected. Room is still open.');
  });
  conn.on('error', (error) => onStatus('error', error.message));
}

function makePeer(onStatus: StatusHandler, onPacket: PacketHandler): Peer {
  const instance = new Peer(undefined, {
    debug: 1,
    config: {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun.cloudflare.com:3478' },
      ],
    },
  });
  peer = instance;
  instance.on('connection', (conn) => wireConnection(conn, onStatus, onPacket));
  instance.on('error', (error: PeerError) => onStatus('error', error.message));
  return instance;
}

export function createOnlineRoom(onStatus: StatusHandler, onPacket: PacketHandler) {
  closeOnline();
  const instance = makePeer(onStatus, onPacket);
  instance.on('open', (id) => onStatus('waiting', 'Share your room code with a challenger.', id));
}

export function joinOnlineRoom(remoteId: string, onStatus: StatusHandler, onPacket: PacketHandler) {
  closeOnline();
  const instance = makePeer(onStatus, onPacket);
  instance.on('open', () => {
    onStatus('waiting', 'Calling opponent…');
    const conn = instance.connect(remoteId.trim(), { reliable: true, serialization: 'json' });
    wireConnection(conn, onStatus, onPacket);
  });
}

export function sendOnline(packet: NetPacket) {
  if (connection?.open) connection.send(packet);
}

export function closeOnline() {
  if (connection) { connection.close(); connection = null; }
  if (peer && !peer.destroyed) peer.destroy();
  peer = null;
}
