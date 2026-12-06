import type { UserSession } from '@twinforge/shared-types';
import { resolveRoleFromCognitoGroups } from '../admin/rbac';

export interface CognitoConfig {
  region: string;
  userPoolId: string;
  clientId: string;
  domain?: string;
}

interface CognitoJwtPayload {
  sub?: string;
  email?: string;
  'cognito:username'?: string;
  'cognito:groups'?: string[];
  exp?: number;
}

const STORAGE_KEY = 'twinforge.cognito.session';

export function getCognitoConfig(): CognitoConfig | null {
  const region = (import.meta.env.VITE_COGNITO_REGION ?? '').trim();
  const userPoolId = (import.meta.env.VITE_COGNITO_USER_POOL_ID ?? '').trim();
  const clientId = (import.meta.env.VITE_COGNITO_CLIENT_ID ?? '').trim();
  const domain = (import.meta.env.VITE_COGNITO_DOMAIN ?? '').trim() || undefined;

  if (!region || !userPoolId || !clientId) {
    return null;
  }
  return { region, userPoolId, clientId, domain };
}

export function getCognitoConfigError(): string | null {
  const cfg = getCognitoConfig();
  if (cfg) return null;
  return 'Amazon Cognito is not configured. Set VITE_COGNITO_REGION, VITE_COGNITO_USER_POOL_ID, and VITE_COGNITO_CLIENT_ID in apps/web/.env.';
}

function decodeBase64Url(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=');
  if (typeof atob === 'function') {
    return atob(padded);
  }
  return Buffer.from(padded, 'base64').toString('utf-8');
}

export function decodeCognitoIdToken(idToken: string): CognitoJwtPayload {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid Cognito ID token format.');
  }
  const json = decodeBase64Url(parts[1]);
  return JSON.parse(json) as CognitoJwtPayload;
}

export function sessionFromCognitoTokens(idToken: string, accessToken?: string): UserSession {
  const claims = decodeCognitoIdToken(idToken);
  if (claims.exp && claims.exp * 1000 <= Date.now()) {
    throw new Error('Cognito session has expired. Please sign in again.');
  }

  const username = claims['cognito:username'] ?? claims.email ?? claims.sub ?? 'cognito-user';
  const role = resolveRoleFromCognitoGroups(claims['cognito:groups']);

  return {
    username,
    email: claims.email,
    role,
    authProvider: 'COGNITO',
    idToken,
    accessToken,
    authenticated: true,
  };
}

export function loadPersistedCognitoSession(): UserSession | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { idToken?: string; accessToken?: string };
    if (!parsed.idToken) return null;
    return sessionFromCognitoTokens(parsed.idToken, parsed.accessToken);
  } catch {
    clearPersistedCognitoSession();
    return null;
  }
}

export function persistCognitoSession(session: UserSession): void {
  try {
    if (session.authenticated && session.idToken) {
      window.sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ idToken: session.idToken, accessToken: session.accessToken })
      );
    }
  } catch {
    // Ignore storage quota / SSR errors
  }
}

export function clearPersistedCognitoSession(): void {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Authenticates directly against Amazon Cognito User Pool (`USER_PASSWORD_AUTH`).
 * Requires an App Client with `ALLOW_USER_PASSWORD_AUTH` enabled and no client secret.
 */
export async function signInWithCognito(username: string, password: string): Promise<UserSession> {
  const cfg = getCognitoConfig();
  if (!cfg) {
    throw new Error(getCognitoConfigError() ?? 'Amazon Cognito configuration missing.');
  }

  const endpoint = `https://cognito-idp.${cfg.region}.amazonaws.com/`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-amz-json-1.1',
      'X-Amz-Target': 'AWSCognitoIdentityProviderService.InitiateAuth',
    },
    body: JSON.stringify({
      AuthFlow: 'USER_PASSWORD_AUTH',
      ClientId: cfg.clientId,
      AuthParameters: {
        USERNAME: username.trim(),
        PASSWORD: password,
      },
    }),
  });

  const data = (await response.json()) as {
    AuthenticationResult?: { IdToken?: string; AccessToken?: string };
    ChallengeName?: string;
    message?: string;
    __type?: string;
  };

  if (!response.ok) {
    throw new Error(data.message ?? `Cognito authentication failed (${response.status}).`);
  }

  if (data.ChallengeName) {
    throw new Error(`Cognito auth challenge required: ${data.ChallengeName}. Complete challenge in Hosted UI.`);
  }

  const idToken = data.AuthenticationResult?.IdToken;
  if (!idToken) {
    throw new Error('Cognito did not return an ID token.');
  }

  const session = sessionFromCognitoTokens(idToken, data.AuthenticationResult?.AccessToken);
  persistCognitoSession(session);
  return session;
}

export function getCognitoHostedUiLoginUrl(redirectUri: string): string | null {
  const cfg = getCognitoConfig();
  if (!cfg?.domain) return null;
  const domain = cfg.domain.replace(/^https?:\/\//, '').replace(/\/$/, '');
  const params = new URLSearchParams({
    client_id: cfg.clientId,
    response_type: 'token',
    scope: 'email openid profile',
    redirect_uri: redirectUri,
  });
  return `https://${domain}/login?${params.toString()}`;
}
