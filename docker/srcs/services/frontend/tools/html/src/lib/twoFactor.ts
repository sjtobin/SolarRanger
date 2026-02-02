'use client';

import { User } from '@/types/user';

// Mock mode - set to false when backend is ready
const USE_MOCK = true;

// Mock secret key for demo
const MOCK_SECRET = 'ECOSCOUT2FA123456';
const MOCK_QR_URL = 'https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=otpauth://totp/SolarScout:user@example.com?secret=ECOSCOUT2FA123456&issuer=SolarScout';

// Storage keys
const PENDING_2FA_USER_KEY = 'pending_2fa_user';
const USERS_KEY = 'ecoscout_users';
const CURRENT_USER_KEY = 'ecoscout_current_user';

// Types
export interface TwoFactorSecret {
  secret: string;
  qrCodeUrl: string;
  manualEntryKey: string;
}

export interface BackupCodes {
  codes: string[];
  createdAt: string;
}

// Generate backup codes
const generateBackupCodes = (): string[] => {
  const codes: string[] = [];
  for (let i = 0; i < 10; i++) {
    const code = Math.random().toString(36).substring(2, 6).toUpperCase() + 
                 '-' + 
                 Math.random().toString(36).substring(2, 6).toUpperCase();
    codes.push(code);
  }
  return codes;
};

// Delay to simulate API
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const twoFactor = {
  /**
   * Generate a new 2FA secret for setup
   */
  async generateSecret(): Promise<TwoFactorSecret> {
    await delay(500);

    if (USE_MOCK) {
      return {
        secret: MOCK_SECRET,
        qrCodeUrl: MOCK_QR_URL,
        manualEntryKey: 'ECO-SCT-2FA-123',
      };
    }

    // TODO: Call backend API
    // const response = await fetch('/api/auth/2fa/generate', { method: 'POST' });
    // return response.json();
    throw new Error('Backend not implemented');
  },

  /**
   * Verify a 6-digit TOTP code
   * Mock: codes starting with "123" pass
   */
  async verifyCode(code: string): Promise<boolean> {
    await delay(300);

    if (USE_MOCK) {
      // Mock validation: codes starting with 123 pass
      return code.startsWith('123') && code.length === 6;
    }

    // TODO: Call backend API
    // const response = await fetch('/api/auth/2fa/verify', {
    //   method: 'POST',
    //   body: JSON.stringify({ code }),
    // });
    // return response.ok;
    throw new Error('Backend not implemented');
  },

  /**
   * Enable 2FA for a user after successful verification
   */
  async enable2FA(userId: string): Promise<BackupCodes> {
    await delay(500);

    if (USE_MOCK) {
      // Update user in localStorage
      const users = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
      const userIndex = users.findIndex((u: User) => u.id === userId);
      
      if (userIndex !== -1) {
        users[userIndex].totpEnabled = true;
        localStorage.setItem(USERS_KEY, JSON.stringify(users));
        
        // Also update current user session
        const currentUserStr = localStorage.getItem(CURRENT_USER_KEY);
        if (currentUserStr) {
          const currentUser = JSON.parse(currentUserStr);
          if (currentUser.id === userId) {
            currentUser.totpEnabled = true;
            localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(currentUser));
          }
        }
      }

      // Generate and return backup codes
      const codes = generateBackupCodes();
      return {
        codes,
        createdAt: new Date().toISOString(),
      };
    }

    // TODO: Call backend API
    throw new Error('Backend not implemented');
  },

  /**
   * Disable 2FA for a user (requires password confirmation)
   */
  async disable2FA(userId: string, password: string): Promise<boolean> {
    await delay(500);

    if (USE_MOCK) {
      // Verify password (mock: any non-empty password works)
      if (!password) {
        throw new Error('Password required');
      }

      // Update user in localStorage
      const users = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
      const userIndex = users.findIndex((u: User) => u.id === userId);
      
      if (userIndex !== -1) {
        users[userIndex].totpEnabled = false;
        localStorage.setItem(USERS_KEY, JSON.stringify(users));
        
        // Also update current user session
        const currentUserStr = localStorage.getItem(CURRENT_USER_KEY);
        if (currentUserStr) {
          const currentUser = JSON.parse(currentUserStr);
          if (currentUser.id === userId) {
            currentUser.totpEnabled = false;
            localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(currentUser));
          }
        }
        
        return true;
      }

      return false;
    }

    // TODO: Call backend API
    throw new Error('Backend not implemented');
  },

  /**
   * Store pending 2FA user for verification flow
   */
  setPending2FAUser(user: User): void {
    sessionStorage.setItem(PENDING_2FA_USER_KEY, JSON.stringify(user));
  },

  /**
   * Get pending 2FA user
   */
  getPending2FAUser(): User | null {
    const userStr = sessionStorage.getItem(PENDING_2FA_USER_KEY);
    return userStr ? JSON.parse(userStr) : null;
  },

  /**
   * Clear pending 2FA user after successful verification
   */
  clearPending2FAUser(): void {
    sessionStorage.removeItem(PENDING_2FA_USER_KEY);
  },

  /**
   * Check if user has 2FA enabled
   */
  async is2FAEnabled(userId: string): Promise<boolean> {
    if (USE_MOCK) {
      const users = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
      const user = users.find((u: User) => u.id === userId);
      return user?.totpEnabled || false;
    }

    // TODO: Call backend API
    throw new Error('Backend not implemented');
  },
};
