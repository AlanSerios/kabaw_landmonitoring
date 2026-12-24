import {
  useAppStore,
  type AuthAccount,
  type MonitoredBase,
  type SavedObservation,
  type Waypoint,
} from "@/store";

export type AccountWorkspaceSnapshot = {
  version: 1;
  profileName: string;
  farmerLanguage: "en" | "ceb";
  monitoredBases: MonitoredBase[];
  primaryBaseId: string | null;
  waypoints: Waypoint[];
  savedObservations: SavedObservation[];
};

type LocalVaultRecord = {
  identifier: string;
  name: string;
  pwSalt: string;
  pwHash: string;
  pinSalt: string;
  pinHash: string;
  workspace: AccountWorkspaceSnapshot;
  updatedAt: string;
};

const LOCAL_VAULT_KEY = "kabaw:accounts-vault";

function getApiBase() {
  return process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";
}

function normalizeIdentifier(raw: string): string {
  return raw.trim().toLowerCase();
}

export function buildWorkspaceSnapshot(): AccountWorkspaceSnapshot {
  const state = useAppStore.getState();
  return {
    version: 1,
    profileName: state.profileName,
    farmerLanguage: state.farmerLanguage,
    monitoredBases: state.monitoredBases,
    primaryBaseId: state.primaryBaseId,
    waypoints: state.waypoints,
    savedObservations: state.savedObservations,
  };
}

export function applyWorkspaceSnapshot(
  account: AuthAccount,
  rawWorkspace?: Partial<AccountWorkspaceSnapshot> | null,
) {
  const bases = Array.isArray(rawWorkspace?.monitoredBases) ? rawWorkspace.monitoredBases : [];
  const primary =
    bases.find((b) => b.id === rawWorkspace?.primaryBaseId) ?? bases[0] ?? null;
  const lang =
    rawWorkspace?.farmerLanguage === "ceb" || rawWorkspace?.farmerLanguage === "en"
      ? rawWorkspace.farmerLanguage
      : "en";

  useAppStore.setState({
    authAccount: account,
    profileName: account.name || rawWorkspace?.profileName || "",
    farmerLanguage: lang,
    hasCompletedOnboarding: bases.length > 0,
    monitoredBases: bases,
    primaryBaseId: primary?.id ?? null,
    mainLocation: primary ? { lat: primary.lat, lng: primary.lng, name: primary.name } : null,
    waypoints: Array.isArray(rawWorkspace?.waypoints) ? rawWorkspace.waypoints : [],
    savedObservations: Array.isArray(rawWorkspace?.savedObservations)
      ? rawWorkspace.savedObservations
      : [],
    selectedLocation: primary ? { lat: primary.lat, lng: primary.lng } : null,
    mapCenter: primary ? { lat: primary.lat, lng: primary.lng } : null,
    locationName: primary?.name ?? "",
    scanResult: null,
    isPlottingMainLocation: false,
    farmDraft: null,
    farmPin: null,
    activeTab: "today",
  });
}

// ---------------------------------------------------------------------------
// Offline Web Crypto PBKDF2-SHA256 fallback mirror
// ---------------------------------------------------------------------------
function readVault(): Record<string, LocalVaultRecord> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(LOCAL_VAULT_KEY) || "{}");
  } catch {
    return {};
  }
}

function writeVault(vault: Record<string, LocalVaultRecord>) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LOCAL_VAULT_KEY, JSON.stringify(vault));
  } catch {}
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function hexToBytes(hex: string): Uint8Array {
  const arr = new Uint8Array(hex.length / 2);
  for (let i = 0; i < arr.length; i++) {
    arr[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return arr;
}

async function deriveHash(secret: string, saltHex?: string): Promise<{ salt: string; hash: string }> {
  const salt = saltHex ? hexToBytes(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey("raw", enc.encode(secret), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: salt as BufferSource, iterations: 100_000, hash: "SHA-256" },
    keyMaterial,
    256,
  );
  return { salt: bytesToHex(salt), hash: bytesToHex(new Uint8Array(bits)) };
}

async function mirrorLocalAccount(params: {
  identifier: string;
  name: string;
  password: string;
  pin: string;
  workspace: AccountWorkspaceSnapshot;
}) {
  const ident = normalizeIdentifier(params.identifier);
  const pw = await deriveHash(params.password);
  const pin = await deriveHash(params.pin);
  const vault = readVault();
  vault[ident] = {
    identifier: ident,
    name: params.name.trim(),
    pwSalt: pw.salt,
    pwHash: pw.hash,
    pinSalt: pin.salt,
    pinHash: pin.hash,
    workspace: params.workspace,
    updatedAt: new Date().toISOString(),
  };
  writeVault(vault);
}

function isNetworkFailure(err: unknown): boolean {
  if (err instanceof TypeError) return true;
  const msg = err instanceof Error ? err.message : "";
  return /failed to fetch|networkerror|load failed/i.test(msg);
}

// ---------------------------------------------------------------------------
// Public Auth API (Backend SQLite primary + Local Web Crypto fallback)
// ---------------------------------------------------------------------------
export async function checkIdentifierAvailable(identifier: string): Promise<boolean> {
  const ident = normalizeIdentifier(identifier);
  if (ident.length < 3) return false;
  try {
    const res = await fetch(`${getApiBase()}/api/auth/check-identifier`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: ident }),
    });
    if (res.ok) {
      const data = (await res.json()) as { available: boolean };
      return data.available;
    }
  } catch (err) {
    if (!isNetworkFailure(err)) throw err;
  }
  const vault = readVault();
  return !vault[ident];
}

export async function registerFarmerAccount(params: {
  identifier: string;
  name: string;
  password: string;
  pin: string;
  workspace: AccountWorkspaceSnapshot;
}): Promise<AuthAccount> {
  const ident = normalizeIdentifier(params.identifier);
  try {
    const res = await fetch(`${getApiBase()}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        identifier: ident,
        name: params.name.trim(),
        password: params.password,
        pin: params.pin,
        workspace: params.workspace,
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(
        typeof data?.detail === "string" ? data.detail : "Unable to create account.",
      );
    }
    await mirrorLocalAccount(params);
    return {
      identifier: data.account.identifier,
      name: data.account.name,
      token: data.token,
    };
  } catch (err) {
    if (!isNetworkFailure(err)) throw err;
    const vault = readVault();
    if (vault[ident]) {
      throw new Error("An account with that email or username already exists on this device.");
    }
    await mirrorLocalAccount(params);
    return { identifier: ident, name: params.name.trim(), token: `local:${ident}` };
  }
}

export async function loginFarmerAccount(params: {
  identifier: string;
  password: string;
}): Promise<{ account: AuthAccount; workspace: Partial<AccountWorkspaceSnapshot> }> {
  const ident = normalizeIdentifier(params.identifier);
  try {
    const res = await fetch(`${getApiBase()}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: ident, password: params.password }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(
        typeof data?.detail === "string" ? data.detail : "Incorrect email/username or password.",
      );
    }
    return {
      account: {
        identifier: data.account.identifier,
        name: data.account.name,
        token: data.token,
      },
      workspace: data.workspace ?? {},
    };
  } catch (err) {
    if (!isNetworkFailure(err)) throw err;
    const vault = readVault();
    const record = vault[ident];
    if (!record) throw new Error("Incorrect email/username or password.");
    const candidate = await deriveHash(params.password, record.pwSalt);
    if (candidate.hash !== record.pwHash) {
      throw new Error("Incorrect email/username or password.");
    }
    return {
      account: { identifier: record.identifier, name: record.name, token: `local:${ident}` },
      workspace: record.workspace,
    };
  }
}

export async function resetPasswordWithPin(params: {
  identifier: string;
  pin: string;
  newPassword: string;
}): Promise<{ account: AuthAccount; workspace: Partial<AccountWorkspaceSnapshot> }> {
  const ident = normalizeIdentifier(params.identifier);
  try {
    const res = await fetch(`${getApiBase()}/api/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        identifier: ident,
        pin: params.pin,
        new_password: params.newPassword,
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(
        typeof data?.detail === "string"
          ? data.detail
          : "Incorrect email/username or 4-digit recovery PIN.",
      );
    }
    // Keep local mirror updated if present
    const vault = readVault();
    if (vault[ident]) {
      const nextPw = await deriveHash(params.newPassword);
      vault[ident] = { ...vault[ident], pwSalt: nextPw.salt, pwHash: nextPw.hash };
      writeVault(vault);
    }
    return {
      account: {
        identifier: data.account.identifier,
        name: data.account.name,
        token: data.token,
      },
      workspace: data.workspace ?? {},
    };
  } catch (err) {
    if (!isNetworkFailure(err)) throw err;
    const vault = readVault();
    const record = vault[ident];
    if (!record) throw new Error("Incorrect email/username or 4-digit recovery PIN.");
    const candidatePin = await deriveHash(params.pin, record.pinSalt);
    if (candidatePin.hash !== record.pinHash) {
      throw new Error("Incorrect email/username or 4-digit recovery PIN.");
    }
    const nextPw = await deriveHash(params.newPassword);
    vault[ident] = {
      ...record,
      pwSalt: nextPw.salt,
      pwHash: nextPw.hash,
      updatedAt: new Date().toISOString(),
    };
    writeVault(vault);
    return {
      account: { identifier: record.identifier, name: record.name, token: `local:${ident}` },
      workspace: record.workspace,
    };
  }
}

export async function updateRecoveryPin(params: {
  password: string;
  newPin: string;
}): Promise<void> {
  const auth = useAppStore.getState().authAccount;
  if (!auth) throw new Error("Not signed in.");
  const ident = normalizeIdentifier(auth.identifier);

  if (auth.token && !auth.token.startsWith("local:")) {
    try {
      const res = await fetch(`${getApiBase()}/api/auth/update-pin`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${auth.token}`,
        },
        body: JSON.stringify({ password: params.password, new_pin: params.newPin }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          typeof data?.detail === "string" ? data.detail : "Unable to update recovery PIN.",
        );
      }
      const vault = readVault();
      if (vault[ident]) {
        const nextPin = await deriveHash(params.newPin);
        vault[ident] = { ...vault[ident], pinSalt: nextPin.salt, pinHash: nextPin.hash };
        writeVault(vault);
      }
      return;
    } catch (err) {
      if (!isNetworkFailure(err)) throw err;
    }
  }

  const vault = readVault();
  const record = vault[ident];
  if (!record) throw new Error("Account record unavailable offline.");
  const candidatePw = await deriveHash(params.password, record.pwSalt);
  if (candidatePw.hash !== record.pwHash) throw new Error("Current password is incorrect.");
  const nextPin = await deriveHash(params.newPin);
  vault[ident] = { ...record, pinSalt: nextPin.salt, pinHash: nextPin.hash };
  writeVault(vault);
}

export async function syncAccountWorkspace(): Promise<void> {
  const state = useAppStore.getState();
  const auth = state.authAccount;
  if (!auth) return;

  const snapshot = buildWorkspaceSnapshot();
  const ident = normalizeIdentifier(auth.identifier);
  const vault = readVault();
  if (vault[ident]) {
    vault[ident] = {
      ...vault[ident],
      name: state.profileName || vault[ident].name,
      workspace: snapshot,
      updatedAt: new Date().toISOString(),
    };
    writeVault(vault);
  }

  if (auth.token && !auth.token.startsWith("local:")) {
    try {
      await fetch(`${getApiBase()}/api/auth/workspace`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${auth.token}`,
        },
        body: JSON.stringify({
          name: state.profileName || auth.name,
          workspace: snapshot,
        }),
      });
    } catch {}
  }
}
