import { cookies } from 'next/headers';
import type { User } from '@/lib/types';
import {
  DEMO_ACCOUNT,
  DEFAULT_PREFERENCES,
  DEMO_USERS_COOKIE_NAME,
  hashPassword,
} from './session';

export interface ServerUserRecord {
  user: User;
  passwordHash: string;
}

const globalForAuth = globalThis as unknown as {
  __chanakyaUsers?: Map<string, ServerUserRecord>;
};

function getMemoryRegistry(): Map<string, ServerUserRecord> {
  if (!globalForAuth.__chanakyaUsers) {
    globalForAuth.__chanakyaUsers = new Map();
  }
  return globalForAuth.__chanakyaUsers;
}

export async function getRegistryMap(): Promise<Map<string, ServerUserRecord>> {
  const map = getMemoryRegistry();
  const demoEmail = DEMO_ACCOUNT.email;
  if (!map.has(demoEmail)) {
    map.set(demoEmail, {
      user: DEMO_ACCOUNT.user,
      passwordHash: await hashPassword(DEMO_ACCOUNT.password),
    });
  }

  // Hydrate any cookie-persisted demo registrations so server reloads retain created accounts
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(DEMO_USERS_COOKIE_NAME)?.value;
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, ServerUserRecord>;
      for (const [email, rec] of Object.entries(parsed)) {
        if (email !== demoEmail && rec?.user?.id && rec.passwordHash && !map.has(email)) {
          map.set(email, rec);
        }
      }
    }
  } catch {
    // Ignore malformed cookie
  }

  return map;
}

export function serializeNonDemoUsers(map: Map<string, ServerUserRecord>): string {
  const obj: Record<string, ServerUserRecord> = {};
  for (const [email, rec] of map.entries()) {
    if (email !== DEMO_ACCOUNT.email) {
      obj[email] = rec;
    }
  }
  return JSON.stringify(obj);
}

export function createNewUser(fullName: string, email: string): User {
  return {
    id: `user_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
    fullName: fullName.trim(),
    email: email.trim().toLowerCase(),
    createdAt: new Date().toISOString(),
    preferences: { ...DEFAULT_PREFERENCES },
  };
}
