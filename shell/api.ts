export type Release = {
  gameId: string;
  releaseId: string;
  releaseVersion: string;
  title: string;
  engineVersion: string;
  runtimeVersion: string;
  protocolVersion: number;
  playerUrl: string;
  engineUrl: string;
  entryUrl: string;
  rules: { pointsPerHit: number; maxHits: number };
};

export type Config = { apiOrigin: string; cdnOrigin: string; allowSelection: boolean; logEvents: boolean };
export type Edition = {
  id: string;
  gameId: string;
  releaseVersion: string;
  opensAt: number;
  closesAt: number;
  release: Release;
};
export type Standing = { playerId: string; score: number };
export type Stats = { remaining: number; best: number | null; leaderboard: Standing[] };
export type Today = Stats & { edition: Edition };
export type Score = { score: number; evidence: number[] };
export type Reservation = { attemptId: string; remaining: number };
export type Trace = (line: string) => void;
export type Api = <T>(path: string, body?: object) => Promise<T>;

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function client(config: Config, trace: Trace): Api {
  return async <T>(path: string, body?: object): Promise<T> => {
    const method = body ? 'POST' : 'GET';
    trace(`${method} ${path.split('?')[0]}`);
    const response = await fetch(config.apiOrigin + path, {
      method, credentials: 'omit', signal: AbortSignal.timeout(8000),
      ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    });
    trace(`↳ ${response.status} ${method} ${path.split('?')[0]}`);
    const data = await response.json();
    if (!response.ok) throw new ApiError(response.status, data.error);
    return data;
  };
}

export async function retryNetwork<T>(action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch (error) {
    if (!(error instanceof TypeError) && !(error instanceof DOMException && error.name === 'TimeoutError') &&
        !(error instanceof ApiError && error.status >= 500)) throw error;
    return action();
  }
}
