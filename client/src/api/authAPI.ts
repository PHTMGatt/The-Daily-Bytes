import type { UserLogin } from '../interfaces/UserLogin';
import { buildDemoAuthRequest } from '../utils/authRequest';
import Auth from '../utils/auth';
import { fetchWithTimeout } from '../utils/requestTimeout.js';

const readAuthResponse = async (response: Response) => {
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || 'Authentication request failed.');
  }

  return data as { token: string; verificationRequired?: boolean };
};

const postAuth = async (path: 'login' | 'register', userInfo: UserLogin, guestPass = '') => {
  const response = await fetchWithTimeout(`/api/auth/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(guestPass ? { Authorization: `Bearer ${guestPass}` } : {}) },
    body: JSON.stringify({
      username: userInfo.username?.trim(),
      email: userInfo.email?.trim(),
      password: userInfo.password,
    }),
  });

  return readAuthResponse(response);
};

export const login = (userInfo: UserLogin) => postAuth('login', userInfo);
/** A guest's pass goes along, so the stories saved with it move to the new account. */
export const signUp = (userInfo: UserLogin) => postAuth('register', userInfo, Auth.isGuest() ? Auth.getToken() : '');
export const demoLogin = async () => {
  const request = buildDemoAuthRequest();
  return readAuthResponse(await fetchWithTimeout(request.path, request.init));
};
