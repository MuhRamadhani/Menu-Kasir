export interface PinStatusResult {
  hasMasterPin: boolean;
}

export interface PinVerifyResult {
  success: boolean;
  verified?: boolean;
  locked?: boolean;
  lockRemainingSeconds?: number;
  remainingAttempts?: number;
  error?: string;
  sessionToken?: string;
}

export async function fetchPinStatus(): Promise<PinStatusResult> {
  try {
    const res = await fetch(`/api/auth/pin-status?_t=${Date.now()}`, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
    });
    if (!res.ok) throw new Error('Failed to fetch PIN status');
    const data = await res.json();
    return { hasMasterPin: Boolean(data.hasMasterPin) };
  } catch (err) {
    console.warn('PIN status network check failed, fallback to local:', err);
    const local = localStorage.getItem('paymentIn.pin.v1');
    return { hasMasterPin: Boolean(local) };
  }
}

export async function setupPinOnServer(pin: string): Promise<{ success: boolean; error?: string; sessionToken?: string }> {
  try {
    const res = await fetch('/api/auth/pin-setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      return { success: false, error: data.error || 'Gagal menyimpan PIN di server.' };
    }
    return { success: true, sessionToken: data.sessionToken };
  } catch (err: any) {
    return { success: false, error: err.message || 'Gagal terhubung ke server.' };
  }
}

export async function verifyPinOnServer(pin: string): Promise<PinVerifyResult> {
  try {
    const res = await fetch('/api/auth/pin-verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin }),
    });
    const data = await res.json();

    if (res.status === 429 || data.locked) {
      return {
        success: false,
        locked: true,
        lockRemainingSeconds: data.lockRemainingSeconds || 30,
        error: data.error || 'Terlalu banyak percobaan. Akses dikunci 30 detik.',
      };
    }

    if (!res.ok || !data.verified) {
      return {
        success: false,
        verified: false,
        remainingAttempts: data.remainingAttempts,
        error: data.error || 'PIN tidak cocok.',
      };
    }

    return {
      success: true,
      verified: true,
      sessionToken: data.sessionToken,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Gagal memverifikasi PIN.',
    };
  }
}

export async function changePinOnServer(currentPin: string, newPin: string): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await fetch('/api/auth/pin-change', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPin, newPin }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      return { success: false, error: data.error || 'Gagal mengubah PIN.' };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || 'Gagal mengubah PIN di server.' };
  }
}

export async function resetPinOnServer(): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await fetch('/api/auth/pin-reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    const data = await res.json();
    try {
      localStorage.removeItem('paymentIn.pin.v1');
      localStorage.removeItem('paymentIn.pinAttempts.v1');
    } catch {
      // ignore
    }
    if (!res.ok || !data.success) {
      return { success: false, error: data.error || 'Gagal mereset PIN.' };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || 'Gagal mereset PIN di server.' };
  }
}

