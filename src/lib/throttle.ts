// Failed-attempt limiter for passwords / PINs. Shared by all callers of a key (not per IP, which can be faked),
// with inside and outside the shop counted apart so outsiders cannot lock the shop out.
const WINDOW = 15 * 60 * 1000;
const MAX = 10;
const failures = new Map<string, number[]>();

const recent = (key: string) => (failures.get(key) || []).filter(t => Date.now() - t < WINDOW);

export const isLocked = (key: string) => recent(key).length >= MAX;
export const recordFailure = (key: string) => failures.set(key, [...recent(key), Date.now()]);
export const LOCKED_MESSAGE = "ใส่ผิดหลายครั้งเกินไป กรุณารอ 15 นาที";
