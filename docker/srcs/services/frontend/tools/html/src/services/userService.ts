import { type UserResponse } from '@/types/user';

// Base URL — strips /auth suffix if present in NEXT_PUBLIC_API_URL
const API_URL = (process.env.NEXT_PUBLIC_AUTH_API_URL || '/api/v1/auth').replace(/\/auth$/, '');

export const userService = {
  /**
   * Update profile fields (fullName and/or locale)
   * PATCH /api/v1/users/me
   */
  async updateProfile(data: { fullName?: string; locale?: 'en' | 'de' | 'fr' }): Promise<UserResponse> {
    const response = await fetch(`${API_URL}/users/me`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      credentials: 'include',
    });

    if (!response.ok) {
      const error = await response.json();
      const message = typeof error.detail === 'object' ? error.detail.message : (error.detail || error.message);
      throw new Error(message || 'Failed to update profile');
    }

    return response.json();
  },

  /**
   * Upload avatar image
   * POST /api/v1/users/me/avatar
   * Accepted: image/jpeg, image/png, image/webp (max ~5MB)
   */
  async uploadAvatar(file: File): Promise<{ avatarUrl: string }> {
    const formData = new FormData();
    formData.append('avatar', file);

    const response = await fetch(`${API_URL}/users/me/avatar`, {
      method: 'POST',
      body: formData,
      credentials: 'include',
      // Note: Do NOT set Content-Type header — browser sets it with boundary automatically
    });

    if (!response.ok) {
      const error = await response.json();
      const message = typeof error.detail === 'object' ? error.detail.message : (error.detail || error.message);
      throw new Error(message || 'Failed to upload avatar');
    }

    return response.json(); // { avatarUrl: "..." }
  },

  /**
   * Remove avatar and revert to default initials
   * DELETE /api/v1/users/me/avatar
   */
  async removeAvatar(): Promise<void> {
    const response = await fetch(`${API_URL}/users/me/avatar`, {
      method: 'DELETE',
      credentials: 'include',
    });

    if (!response.ok) {
      const error = await response.json();
      const message = typeof error.detail === 'object' ? error.detail.message : (error.detail || error.message);
      throw new Error(message || 'Failed to remove avatar');
    }
  },


  /**
   * Delete user account
   * DELETE /api/v1/users/me
   */
  async deleteAccount(confirmation: string): Promise<void> {
    // const response = await fetch(`${API_URL}/users/me`, {
	// REPLACE /me with $API_URL and add NEXT_PUBLIC_AUTH_API_URL to .env
	// NEXT_PUBLIC_AUTH_API_URL now defaults to /me in .yaml 
    const response = await fetch(`/api/me`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmation }),
      credentials: 'include',
    });

    if (!response.ok) {
      const error = await response.json();
      const message = typeof error.detail === 'object' ? error.detail.message : (error.detail || error.message);
      throw new Error(message || 'Failed to delete account');
    }

    // Clear client-side auth state
    document.cookie = 'auth_token=; Max-Age=0; path=/;';
  },
};
