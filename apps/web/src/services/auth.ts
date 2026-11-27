// Tầng xác thực tài khoản sẵn sàng cho Database (hiện chạy chế độ Khách cục bộ; tự kết nối /api/auth/* khi bật DB).
export interface AccountSession {
  mode: "guest" | "account";
  username?: string;
  token?: string;
  createdAt?: number;
}

export interface AuthResult {
  ok: boolean;
  session?: AccountSession;
  message: string;
  dbUnavailable?: boolean;
}

const KEY = "bb.account";

function loadSession(): AccountSession {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (raw && raw.mode === "account" && typeof raw.username === "string") return raw as AccountSession;
  } catch { /* bỏ qua */ }
  return { mode: "guest" };
}

let current: AccountSession = loadSession();

const saveSession = (s: AccountSession) => {
  current = s;
  try {
    if (s.mode === "account") localStorage.setItem(KEY, JSON.stringify(s));
    else localStorage.removeItem(KEY);
  } catch { /* riêng tư */ }
  dispatchEvent(new CustomEvent("bb:account", { detail: s }));
};

export const getAccount = (): AccountSession => current;

export function validateCredentials(username: string, password: string, confirm?: string): string | null {
  const u = username.trim();
  if (!/^[a-zA-Z0-9_.-]{3,20}$/.test(u)) return "Tên đăng nhập 3–20 ký tự (chữ, số, _ . -)";
  if (password.length < 6 || password.length > 64) return "Mật khẩu cần 6–64 ký tự";
  if (confirm !== undefined && password !== confirm) return "Mật khẩu nhập lại không khớp";
  return null;
}

async function postAuth(path: string, body: Record<string, string>): Promise<AuthResult> {
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.status === 404 || res.status === 501) {
      return { ok: false, dbUnavailable: true, message: "Hệ thống tài khoản DB chưa được bật trên server — bạn vẫn có thể chơi ở chế độ Khách." };
    }
    const data = await res.json().catch(() => ({})) as { ok?: boolean; username?: string; token?: string; message?: string; error?: string };
    if (!res.ok) return { ok: false, message: data.message ?? data.error ?? "Đăng nhập thất bại" };
    const session: AccountSession = { mode: "account", username: data.username ?? body.username, token: data.token, createdAt: Date.now() };
    saveSession(session);
    return { ok: true, session, message: "Đăng nhập thành công" };
  } catch {
    return { ok: false, dbUnavailable: true, message: "Không thể kết nối máy chủ tài khoản — tiếp tục ở chế độ Khách." };
  }
}

export async function loginAccount(username: string, password: string): Promise<AuthResult> {
  const err = validateCredentials(username, password);
  if (err) return { ok: false, message: err };
  return postAuth("/api/auth/login", { username: username.trim(), password });
}

export async function registerAccount(username: string, password: string, confirm: string, displayName: string): Promise<AuthResult> {
  const err = validateCredentials(username, password, confirm);
  if (err) return { ok: false, message: err };
  return postAuth("/api/auth/register", { username: username.trim(), password, displayName: displayName.trim() });
}

export function logoutAccount() {
  saveSession({ mode: "guest" });
}
