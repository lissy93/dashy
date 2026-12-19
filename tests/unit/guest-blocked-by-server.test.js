import {
  describe, it, expect, vi, afterEach,
} from 'vitest';
import { isGuestBlockedByServer } from '@/utils/auth/Auth';

let mockAuth = {};
let mockTokenOk = false;

vi.mock('@/utils/config/ConfigAccumalator', () => ({
  default: class { appConfig() { return { auth: mockAuth }; } },
}));
vi.mock('@/utils/auth/OidcAuth', () => ({ isOidcEnabled: () => !!mockAuth.enableOidc }));
vi.mock('@/utils/auth/KeycloakAuth', () => ({ isKeycloakEnabled: () => !!mockAuth.enableKeycloak }));
vi.mock('@/utils/auth/getApiAuthHeader', () => ({
  default: () => null,
  getApiAuthState: () => ({ ok: mockTokenOk }),
}));
vi.mock('@/utils/logging/ErrorHandler', () => ({ default: vi.fn() }));

const oidc = { endpoint: 'https://idp.example.com', clientId: 'dashy' };
const users = [{ user: 'alicia', hash: 'everythingisstupid' }];

afterEach(() => {
  mockAuth = {};
  mockTokenOk = false;
  delete localStorage.username;
});

describe('isGuestBlockedByServer', () => {
  it.each([
    ['OIDC', { enableOidc: true, oidc }, true],
    ['Keycloak', { enableKeycloak: true, keycloak: {} }, true],
    ['header auth', { enableHeaderAuth: true, headerAuth: {}, users }, true],
    ['OIDC with disableServerSideCheck', { enableOidc: true, oidc: { ...oidc, disableServerSideCheck: true } }, false],
    ['client-side built-in auth', { users }, false],
  ])('guest under %s', (_label, auth, expected) => {
    mockAuth = { enableGuestAccess: true, ...auth };
    expect(isGuestBlockedByServer()).toBe(expected);
  });

  it('false when guest access is off', () => {
    mockAuth = { enableOidc: true, oidc };
    expect(isGuestBlockedByServer()).toBe(false);
  });

  it('false for a signed-in OIDC user', () => {
    mockAuth = { enableGuestAccess: true, enableOidc: true, oidc };
    localStorage.username = 'alicia';
    mockTokenOk = true;
    expect(isGuestBlockedByServer()).toBe(false);
  });
});
