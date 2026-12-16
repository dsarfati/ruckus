import type { Trace } from './api';

export function createTrace(enabled: boolean): Trace {
  if (!enabled) return () => {};
  const traceId = crypto.randomUUID();
  let events: string[] = [];
  let timer: number | undefined;

  function flush() {
    window.clearTimeout(timer);
    timer = undefined;
    const body = JSON.stringify({ traceId, events });
    events = [];
    // A logging outage should never interrupt play or scoring.
    void fetch('/__lab/trace', {
      method: 'POST', credentials: 'omit', keepalive: true,
      headers: { 'Content-Type': 'application/json' }, body
    }).catch(() => {});
  }

  return line => {
    events.push(line.slice(0, 300));
    if (events.length === 8) flush();
    else timer ??= window.setTimeout(flush, 300);
  };
}
