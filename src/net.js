// Lớp kết nối mạng cho multiplayer. Hai kiểu "đường truyền" cùng một giao diện:
//  - supabase: Supabase Realtime (presence = ai đang trong hang, broadcast = vị trí + chat)
//  - local:    BroadcastChannel giữa các tab cùng trình duyệt — để thử khi chưa có Supabase (?net=local)
//
// handlers: { status(s), presence(list), joined(meta), left(meta), message(event, payload) }
// trả về:   { track(meta), untrack(), send(event, payload), close(), ready }

import { SUPABASE_URL, SUPABASE_KEY, ROOM } from './config.js';

export function netMode() {
  const q = new URLSearchParams(location.search).get('net');
  if (q === 'off' || q === 'local') return q;
  return SUPABASE_URL && SUPABASE_KEY ? 'supabase' : 'off';
}

export async function connectNet(mode, myId, h) {
  if (mode === 'supabase') return connectSupabase(myId, h);
  if (mode === 'local') return connectLocal(myId, h);
  return null;
}

async function connectSupabase(myId, h) {
  // tải thư viện lúc cần thôi để trang mở nhanh
  const { createClient } = await import('@supabase/supabase-js');
  const client = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    realtime: { params: { eventsPerSecond: 20 } },
  });
  const ch = client.channel(ROOM, {
    config: { broadcast: { self: false, ack: false }, presence: { key: myId } },
  });
  let meta = null;
  let ready = false;
  const list = () => Object.values(ch.presenceState()).map((arr) => arr[0]).filter(Boolean);
  const quiet = (p) => p?.catch?.(() => {});

  ch.on('presence', { event: 'sync' }, () => h.presence(list()))
    .on('presence', { event: 'join' }, ({ newPresences, currentPresences }) => {
      // currentPresences khác rỗng = người cũ chỉ cập nhật thông tin (đổi áo...), không phải mới vào
      if (!currentPresences?.length) newPresences.forEach((p) => h.joined(p));
    })
    .on('presence', { event: 'leave' }, ({ leftPresences, currentPresences }) => {
      if (!currentPresences?.length) leftPresences.forEach((p) => h.left(p));
    })
    .on('broadcast', { event: 'st' }, ({ payload }) => h.message('st', payload))
    .on('broadcast', { event: 'chat' }, ({ payload }) => h.message('chat', payload))
    .subscribe((status) => {
      ready = status === 'SUBSCRIBED';
      h.status(ready ? 'online' : status === 'CLOSED' ? 'offline' : 'retrying');
      if (ready && meta) quiet(ch.track(meta));
    });

  return {
    get ready() {
      return ready;
    },
    track(m) {
      meta = m;
      if (ready) quiet(ch.track(m));
    },
    untrack() {
      meta = null;
      if (ready) quiet(ch.untrack());
    },
    send(event, payload) {
      // chỉ gửi qua WebSocket khi đã vào phòng (tránh thư viện tự gửi qua HTTP)
      if (ready) quiet(ch.send({ type: 'broadcast', event, payload }));
    },
    close() {
      ready = false;
      quiet(client.removeChannel(ch));
    },
  };
}

function connectLocal(myId, h) {
  const bc = new BroadcastChannel(`${ROOM}-local`);
  const peers = new Map(); // id -> { meta, seen }
  let meta = null;
  const post = (msg) => bc.postMessage({ ...msg, from: myId });
  const emit = () => h.presence([...(meta ? [meta] : []), ...[...peers.values()].map((p) => p.meta)]);

  bc.onmessage = ({ data: d }) => {
    if (!d || d.from === myId) return;
    if (d.k === 'p') {
      const fresh = !peers.has(d.from);
      peers.set(d.from, { meta: d.meta, seen: Date.now() });
      if (fresh) {
        h.joined(d.meta);
        if (meta) post({ k: 'p', meta }); // chào lại để người mới thấy mình ngay
      }
      emit();
    } else if (d.k === 'x') {
      const p = peers.get(d.from);
      if (p) {
        peers.delete(d.from);
        h.left(p.meta);
        emit();
      }
    } else if (d.k === 'b') {
      h.message(d.event, d.payload);
    }
  };
  const timer = setInterval(() => {
    if (meta) post({ k: 'p', meta });
    const now = Date.now();
    for (const [id, p] of peers) {
      if (now - p.seen > 6000) {
        peers.delete(id);
        h.left(p.meta);
        emit();
      }
    }
  }, 1500);
  setTimeout(() => h.status('online'), 30);

  return {
    ready: true,
    track(m) {
      meta = m;
      post({ k: 'p', meta });
      emit();
    },
    untrack() {
      meta = null;
      post({ k: 'x' });
      emit();
    },
    send(event, payload) {
      post({ k: 'b', event, payload });
    },
    close() {
      post({ k: 'x' });
      clearInterval(timer);
      bc.close();
    },
  };
}
