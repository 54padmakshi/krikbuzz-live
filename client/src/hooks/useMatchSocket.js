import { useEffect, useRef, useState } from 'react';

export function useMatchSocket(matchId = 'demo') {
  const [balls, setBalls] = useState([]);
  const [connected, setConnected] = useState(false);
  const lastSeqRef = useRef(0);

  useEffect(() => {
    let ws;
    let reconnectTimer;
    let active = true;

    const connect = () => {
      if (!active) return;
      const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
     const apiBase = import.meta.env.VITE_API_URL || '';
const wsUrl = apiBase
  ? `${apiBase.replace(/^http/, 'ws')}/ws?matchId=${matchId}&since=${lastSeqRef.current}`
  : `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/ws?matchId=${matchId}&since=${lastSeqRef.current}`;
ws = new WebSocket(wsUrl);

      ws.onopen = () => setConnected(true);

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.type === 'ball') {
          if (msg.seq <= lastSeqRef.current) return;
          lastSeqRef.current = msg.seq;
          setBalls((prev) => [...prev, msg]);
        }
      };

      ws.onclose = () => {
        setConnected(false);
        if (active) {
          reconnectTimer = setTimeout(connect, 1500);
        }
      };
    };

    connect();

    return () => {
      active = false;
      clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [matchId]);

  return { balls, connected };
}