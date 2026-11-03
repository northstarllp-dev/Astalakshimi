/**
 * Quota / contact-unlock / checkout E2E fixtures.
 *
 * Seeds throwaway members directly in the dev DB (same pattern as
 * match-fixtures) and mints BFF cookies with the local JWT_SECRET.
 *
 * Two independent scenarios:
 *   1. seedContactUnlockPair() — mutual pair with FULL Free quota, for the
 *      real quota-unlock happy path.
 *   2. seedExhaustedMember() — Free member with 3/3 contact unlocks used
 *      this month and 30/30 interests used in the current cycle, plus one
 *      unlocked-not-yet mutual target, for the real paywall path.
 *
 * All rows cascade from `users`, so cleanup deletes by phone.
 */
import { resolve } from 'node:path';
import { mintAccessToken, getFixtureDb, closeFixtureDb } from './match-fixtures';

export const UNLOCK_MEMBER_PHONE = '9100000066';
export const UNLOCK_TARGET_PHONE = '9100000067';
export const QUOTA_MEMBER_PHONE = '9100000061';
export const QUOTA_TARGET_PHONE = '9100000062';
export const QUOTA_UNLOCK_FILLER_PHONES = ['9100000063', '9100000064', '9100000065'];
export const CHECKOUT_MEMBER_PHONE = '9100000068';

/** 30 interest receivers (9100000021…9100000050) — a range no other e2e fixture uses. */
const INTEREST_FILLER_PHONES = Array.from(
  { length: 30 },
  (_, i) => `91000000${21 + i}`,
);
const ALL_PHONES = [
  UNLOCK_MEMBER_PHONE,
  UNLOCK_TARGET_PHONE,
  QUOTA_MEMBER_PHONE,
  QUOTA_TARGET_PHONE,
  CHECKOUT_MEMBER_PHONE,
  ...QUOTA_UNLOCK_FILLER_PHONES,
  ...INTEREST_FILLER_PHONES,
];

export const UNLOCK_MEMBER_NAME = 'E2E Unlock Member';
export const UNLOCK_TARGET_NAME = 'E2E Unlock Target';
export const QUOTA_MEMBER_NAME = 'E2E Quota Member';
export const QUOTA_TARGET_NAME = 'E2E Quota Target';

export interface SeededMember {
  userId: string;
  profileId: string;
  phone: string;
  token: string;
}

async function seedMember(opts: {
  phone: string;
  fullName: string;
  gender: 'Male' | 'Female';
  dob: string;
}) {
  const dbi = getFixtureDb();
  const [user] = await dbi`
    INSERT INTO users (phone, is_phone_verified, consent_accepted, consent_timestamp, role, status)
    VALUES (${opts.phone}, true, true, NOW(), 'member', 'active')
    RETURNING id, phone, role
  `;

  const [profile] = await dbi`
    INSERT INTO profiles (
      user_id, created_by, profile_for, full_name, gender, dob, marital_status,
      height_cm, about_me, city, state, country, city_slug,
      religion, caste, community_slug, mother_tongue,
      education_level, degree, college_name, employment_status, profession, company_name, company_sector, annual_income,
      photo_privacy, required_complete
    ) VALUES (
      ${user.id}, 'self', 'Myself', ${opts.fullName}, ${opts.gender}, ${opts.dob}, 'Never Married',
      168, 'E2E quota fixture profile.', 'Chennai', 'Tamil Nadu', 'India', 'chennai-tamil-nadu',
      'Hindu', 'Brahmin', 'hindu-brahmin', 'Tamil',
      'Bachelors', 'B.Tech', 'E2E Institute', 'Employed', 'Engineer', 'E2E Corp', 'Private', '₹10 – 15 Lakh',
      'visible', true
    )
    RETURNING id
  `;

  await dbi`
    INSERT INTO profile_photos (profile_id, s3_key, is_primary, display_order, status)
    VALUES (${profile.id}, ${`e2e/${user.id}/primary.webp`}, true, 0, 'approved')
  `;
  await dbi`
    INSERT INTO user_settings (user_id, photo_blur)
    VALUES (${user.id}, 'never')
  `;
  await dbi`
    INSERT INTO verifications (profile_id, method, status)
    VALUES (${profile.id}, 'selfie', 'verified')
  `;

  return {
    userId: user.id as string,
    profileId: profile.id as string,
    phone: opts.phone,
    token: mintAccessToken(user as { id: string; phone: string; role: string }),
  };
}

async function seedBareProfile(phone: string) {
  const dbi = getFixtureDb();
  const [user] = await dbi`
    INSERT INTO users (phone, is_phone_verified, consent_accepted, consent_timestamp, role, status)
    VALUES (${phone}, true, true, NOW(), 'member', 'active')
    RETURNING id
  `;
  const [profile] = await dbi`
    INSERT INTO profiles (
      user_id, created_by, profile_for, full_name, gender, dob, marital_status,
      height_cm, city, state, country, city_slug,
      religion, caste, community_slug, mother_tongue,
      education_level, employment_status, profession,
      photo_privacy, required_complete
    ) VALUES (
      ${user.id}, 'self', 'Myself', ${`E2E Filler ${phone}`}, 'Female', '1997-05-20', 'Never Married',
      160, 'Chennai', 'Tamil Nadu', 'India', 'chennai-tamil-nadu',
      'Hindu', 'Brahmin', 'hindu-brahmin', 'Tamil',
      'Bachelors', 'Employed', 'Engineer',
      'visible', true
    )
    RETURNING id
  `;
  return { userId: user.id as string, profileId: profile.id as string };
}

export async function cleanupQuotaFixtures() {
  const dbi = getFixtureDb();
  for (const phone of ALL_PHONES) {
    await dbi`DELETE FROM users WHERE phone = ${phone}`;
  }
}

export async function closeQuotaFixtures() {
  await closeFixtureDb();
}

/** Mutual pair (accepted interest viewer → target) with untouched Free quota. */
export async function seedContactUnlockPair() {
  await cleanupQuotaFixtures();
  const dbi = getFixtureDb();

  const member = await seedMember({
    phone: UNLOCK_MEMBER_PHONE,
    fullName: UNLOCK_MEMBER_NAME,
    gender: 'Male',
    dob: '1996-04-12',
  });
  const target = await seedMember({
    phone: UNLOCK_TARGET_PHONE,
    fullName: UNLOCK_TARGET_NAME,
    gender: 'Female',
    dob: '1998-03-10',
  });

  await dbi`
    INSERT INTO interests (sender_profile_id, receiver_profile_id, status, responded_at)
    VALUES (${member.profileId}, ${target.profileId}, 'accepted', NOW())
  `;

  return { member, target };
}

/**
 * Free member whose quotas are genuinely exhausted: 3 quota contact unlocks
 * this month + 30 interests inside the current 30-day cycle, plus one
 * unlocked-not-yet mutual target.
 */
export async function seedExhaustedMember() {
  await cleanupQuotaFixtures();
  const dbi = getFixtureDb();

  const member = await seedMember({
    phone: QUOTA_MEMBER_PHONE,
    fullName: QUOTA_MEMBER_NAME,
    gender: 'Male',
    dob: '1996-04-12',
  });
  const target = await seedMember({
    phone: QUOTA_TARGET_PHONE,
    fullName: QUOTA_TARGET_NAME,
    gender: 'Female',
    dob: '1998-03-10',
  });

  // Mutual match that has NOT been unlocked yet → the profile page must offer
  // the ₹29 paywall, not a quota credit.
  await dbi`
    INSERT INTO interests (sender_profile_id, receiver_profile_id, status, responded_at)
    VALUES (${member.profileId}, ${target.profileId}, 'accepted', NOW())
  `;

  // 30 distinct receivers → 30/30 interests used in the current cycle.
  for (const phone of INTEREST_FILLER_PHONES) {
    const filler = await seedBareProfile(phone);
    await dbi`
      INSERT INTO interests (sender_profile_id, receiver_profile_id, status)
      VALUES (${member.profileId}, ${filler.profileId}, 'pending')
    `;
  }

  // 3 quota contact unlocks this month (payment_id NULL) → 3/3 used.
  for (const phone of QUOTA_UNLOCK_FILLER_PHONES) {
    const filler = await seedBareProfile(phone);
    await dbi`
      INSERT INTO unlocked_contacts (unlocker_profile_id, unlocked_profile_id, payment_id)
      VALUES (${member.profileId}, ${filler.profileId}, NULL)
    `;
  }

  return { member, target };
}

/** Verified member for checkout browser flows (gateway mocked at the network boundary). */
export async function seedCheckoutMember() {
  await cleanupQuotaFixtures();
  const member = await seedMember({
    phone: CHECKOUT_MEMBER_PHONE,
    fullName: 'E2E Checkout Member',
    gender: 'Male',
    dob: '1996-06-06',
  });
  return { member };
}

/** BFF auth cookies for a minted member token. */
export function authCookiesFor(token: string, baseUrl: string) {
  return [
    { name: 'astalakshimi.auth_token', value: token, url: baseUrl, httpOnly: true, sameSite: 'Lax' as const },
    { name: 'astalakshimi.refresh_token', value: token, url: baseUrl, httpOnly: true, sameSite: 'Lax' as const },
    { name: 'astalakshimi.has_profile', value: '1', url: baseUrl, httpOnly: true, sameSite: 'Lax' as const },
  ];
}
