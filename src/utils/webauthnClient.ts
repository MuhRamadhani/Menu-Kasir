import {
  startRegistration,
  startAuthentication,
  browserSupportsWebAuthn,
  platformAuthenticatorIsAvailable,
} from '@simplewebauthn/browser';
import {
  getStoredBrowserCredentials,
  saveStoredBrowserCredential,
  updateStoredBrowserCredentialCounter,
  clearStoredBrowserCredentials,
  hasStoredBrowserBiometrics,
} from './webauthnStorage.ts';

export interface BiometricStatus {
  supported: boolean;
  platformAuthenticator: boolean;
  hasRegisteredBiometrics: boolean;
  storedInBrowser: boolean;
  authenticated: boolean;
}

export const SESSION_STORAGE_KEY = 'paymentIn.session.token';

export function getStoredSessionToken(): string | null {
  try {
    return sessionStorage.getItem(SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredSessionToken(token: string) {
  try {
    sessionStorage.setItem(SESSION_STORAGE_KEY, token);
  } catch (err) {
    console.warn('Failed to save session token in sessionStorage:', err);
  }
}

export function clearStoredSessionToken() {
  try {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch (err) {
    console.warn('Failed to remove session token:', err);
  }
}

export async function checkBiometricSupport(): Promise<{
  supported: boolean;
  platformAuthenticator: boolean;
}> {
  const supported = browserSupportsWebAuthn();
  let platformAuthenticator = false;
  if (supported) {
    try {
      platformAuthenticator = await platformAuthenticatorIsAvailable();
    } catch {
      platformAuthenticator = false;
    }
  }
  return { supported, platformAuthenticator };
}

export async function fetchAuthStatus(): Promise<BiometricStatus> {
  const { supported, platformAuthenticator } = await checkBiometricSupport();
  const storedInBrowser = hasStoredBrowserBiometrics();
  const token = getStoredSessionToken();

  try {
    const res = await fetch(`/api/auth/status${token ? `?token=${encodeURIComponent(token)}` : ''}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      cache: 'no-store',
    });
    if (!res.ok) throw new Error('Status error');
    const data = await res.json();
    return {
      supported,
      platformAuthenticator,
      hasRegisteredBiometrics: storedInBrowser || Boolean(data.hasRegisteredBiometrics),
      storedInBrowser,
      authenticated: Boolean(data.authenticated),
    };
  } catch (err) {
    console.warn('Failed to fetch auth status:', err);
    return {
      supported,
      platformAuthenticator,
      hasRegisteredBiometrics: storedInBrowser,
      storedInBrowser,
      authenticated: false,
    };
  }
}

export async function registerBiometricPasskey(): Promise<{
  success: boolean;
  message?: string;
  error?: string;
}> {
  const supported = browserSupportsWebAuthn();
  if (!supported) {
    return {
      success: false,
      error: 'Perangkat atau browser tidak mendukung autentikasi biometrik WebAuthn.',
    };
  }

  try {
    // 1. Get options from backend
    const optRes = await fetch('/api/auth/webauthn/register-options', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    if (!optRes.ok) throw new Error('Gagal mendapatkan challenge dari server');
    const optData = await optRes.json();
    if (!optData.success || !optData.options) {
      throw new Error(optData.error || 'Opsi pendaftaran tidak valid');
    }

    // 2. Prompt Android / Device biometric passkey dialog
    const attResp = await startRegistration({ optionsJSON: optData.options });

    // 3. Verify with backend
    const verifyRes = await fetch('/api/auth/webauthn/register-verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        challengeId: optData.challengeId,
        response: attResp,
      }),
    });

    const verifyData = await verifyRes.json();
    if (!verifyRes.ok || !verifyData.verified) {
      throw new Error(verifyData.error || 'Verifikasi pendaftaran sidik jari gagal di server');
    }

    // Persist credential metadata in this browser's localStorage so it never disappears
    if (verifyData.credential) {
      saveStoredBrowserCredential(verifyData.credential);
    }

    if (verifyData.sessionToken) {
      setStoredSessionToken(verifyData.sessionToken);
    }

    return {
      success: true,
      message: 'Sidik jari berhasil didaftarkan & disimpan di browser ini!',
    };
  } catch (err: any) {
    console.error('Biometric registration error:', err);
    const msg =
      err.name === 'NotAllowedError'
        ? 'Pendaftaran sidik jari dibatalkan atau waktu habis.'
        : err.message || 'Gagal mendaftarkan sidik jari pada perangkat.';
    return { success: false, error: msg };
  }
}

export async function authenticateWithBiometrics(): Promise<{
  success: boolean;
  message?: string;
  error?: string;
}> {
  const supported = browserSupportsWebAuthn();
  if (!supported) {
    return {
      success: false,
      error: 'Biometrik tidak didukung pada browser ini. Silakan gunakan PIN.',
    };
  }

  const browserCredentials = getStoredBrowserCredentials();

  try {
    // 1. Get auth options with challenge from backend (include browser-saved credentials)
    const optRes = await fetch('/api/auth/webauthn/auth-options', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        browserCredentialIds: browserCredentials.map((c) => c.credentialId),
        browserCredentials,
      }),
    });
    if (!optRes.ok) throw new Error('Gagal mengambil challenge autentikasi');
    const optData = await optRes.json();
    if (!optData.success || !optData.options) {
      throw new Error(optData.error || 'Opsi autentikasi tidak valid');
    }

    if (!optData.hasCredentials && browserCredentials.length === 0) {
      return {
        success: false,
        error: 'Belum ada sidik jari yang terdaftar di perangkat ini. Daftarkan terlebih dahulu di Setting atau gunakan PIN.',
      };
    }

    // 2. Trigger native Android / Device biometric fingerprint prompt
    const assertionResp = await startAuthentication({ optionsJSON: optData.options });

    // 3. Send response + browser-saved credentials to backend for verification
    const verifyRes = await fetch('/api/auth/webauthn/auth-verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        challengeId: optData.challengeId,
        response: assertionResp,
        browserCredentials,
      }),
    });

    const verifyData = await verifyRes.json();
    if (!verifyRes.ok || !verifyData.verified) {
      throw new Error(verifyData.error || 'Sidik jari tidak cocok atau verifikasi gagal.');
    }

    if (typeof verifyData.newCounter === 'number' && verifyData.credentialId) {
      updateStoredBrowserCredentialCounter(verifyData.credentialId, verifyData.newCounter);
    }

    if (verifyData.sessionToken) {
      setStoredSessionToken(verifyData.sessionToken);
    }

    return {
      success: true,
      message: 'Sidik jari berhasil diverifikasi!',
    };
  } catch (err: any) {
    console.error('Biometric auth error:', err);
    const msg =
      err.name === 'NotAllowedError'
        ? 'Verifikasi sidik jari dibatalkan oleh pengguna.'
        : err.message || 'Verifikasi biometrik gagal.';
    return { success: false, error: msg };
  }
}

export async function resetBiometricPasskey(): Promise<{ success: boolean; error?: string }> {
  clearStoredBrowserCredentials();
  try {
    const res = await fetch('/api/auth/webauthn/reset', { method: 'POST' });
    if (!res.ok) {
      return { success: false, error: 'Gagal menghapus sidik jari di server.' };
    }
    return { success: true };
  } catch {
    return { success: false, error: 'Gagal terhubung ke server.' };
  }
}

export async function unlockWithPinSession(): Promise<void> {
  try {
    const res = await fetch('/api/auth/pin-unlock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    if (res.ok) {
      const data = await res.json();
      if (data.sessionToken) {
        setStoredSessionToken(data.sessionToken);
      }
    }
  } catch (err) {
    console.warn('PIN session error:', err);
  }
}
