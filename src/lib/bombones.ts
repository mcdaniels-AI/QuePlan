const STORAGE_KEY = 'queplan.bombones.v1';
const CLAIMED_KEY = 'queplan.bombones.claimed.v1';

function readNumber(key: string): number {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return 0;
    const value = JSON.parse(raw);
    return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : 0;
  } catch {
    return 0;
  }
}

function writeNumber(key: string, value: number): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* noop */
  }
}

function readClaimed(): Set<string> {
  try {
    const raw = window.localStorage.getItem(CLAIMED_KEY);
    if (!raw) return new Set();
    const value = JSON.parse(raw);
    return Array.isArray(value) ? new Set(value.filter((v) => typeof v === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function writeClaimed(claimed: Set<string>): void {
  try {
    window.localStorage.setItem(CLAIMED_KEY, JSON.stringify([...claimed]));
  } catch {
    /* noop */
  }
}

export function getBombonesBalance(): number {
  if (typeof window === 'undefined') return 0;
  return readNumber(STORAGE_KEY);
}

export function earnBombones(amount: number): number {
  if (typeof window === 'undefined' || amount <= 0) return getBombonesBalance();
  const next = getBombonesBalance() + amount;
  writeNumber(STORAGE_KEY, next);
  return next;
}

export function hasClaimedMission(itemId: string): boolean {
  if (typeof window === 'undefined') return false;
  return readClaimed().has(itemId);
}

export function claimMission(
  itemId: string,
  reward: number,
): { claimed: boolean; balance: number } {
  if (typeof window === 'undefined') return { claimed: false, balance: 0 };
  const claimed = readClaimed();
  if (claimed.has(itemId)) return { claimed: false, balance: getBombonesBalance() };
  claimed.add(itemId);
  writeClaimed(claimed);
  const balance = earnBombones(reward);
  return { claimed: true, balance };
}
