import { NextRequest } from 'next/server';
import { expect, it, vi } from 'vitest';
import { proxy } from './proxy';

vi.mock('@/lib/env', () => ({ isSupabaseConfigured: () => true, getPublicEnv: () => ({}) }));
vi.mock('@supabase/ssr', () => ({
  createServerClient: () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }),
}));

it('redirects anonymous workspace requests before rendering', async () => {
  const response = await proxy(new NextRequest('https://example.org/workspaces'));
  expect(response.status).toBe(307);
  const location = new URL(response.headers.get('location')!);
  expect(location.pathname).toBe('/login');
  expect(location.searchParams.get('next')).toBe('/workspaces');
});
