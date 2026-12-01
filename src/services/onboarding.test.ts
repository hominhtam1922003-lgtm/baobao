import { describe, expect, it } from 'vitest';
import type { SyncState } from './cloudSync';
import { deriveTrack, shouldShowOnboarding } from './onboarding';
import type { LearnerGoal, LearnerLevel, OnboardingRecord } from './db';

const readyState: SyncState = {
  kind: 'ready',
  user: { uid: 'u1', email: 'a@example.com', displayName: 'An', emailVerified: true },
  lastSyncAt: null,
};

const doneOnboarding: OnboardingRecord = {
  name: 'An',
  level: 'chua-biet',
  goal: 'giao-tiep',
  track: 'co-ban',
  doneAt: '2026-12-01T00:00:00.000Z',
};

describe('deriveTrack — bảng suy ra tầng giáo trình', () => {
  it('mục tiêu thương mại → bct ở mọi trình độ', () => {
    const levels: LearnerLevel[] = ['chua-biet', 'co-ban', 'gioi'];
    for (const level of levels) {
      expect(deriveTrack(level, 'thuong-mai')).toBe('bct');
    }
  });

  it('chưa biết gì → co-ban (trừ khi mục tiêu thương mại)', () => {
    const goals: LearnerGoal[] = ['giao-tiep', 'luyen-thi'];
    for (const goal of goals) {
      expect(deriveTrack('chua-biet', goal)).toBe('co-ban');
    }
  });

  it('đã có nền / khá giỏi + mục tiêu thường → nang-cao', () => {
    expect(deriveTrack('co-ban', 'giao-tiep')).toBe('nang-cao');
    expect(deriveTrack('co-ban', 'luyen-thi')).toBe('nang-cao');
    expect(deriveTrack('gioi', 'giao-tiep')).toBe('nang-cao');
    expect(deriveTrack('gioi', 'luyen-thi')).toBe('nang-cao');
  });
});

describe('shouldShowOnboarding — chỉ hiện sau đăng nhập, 1 lần', () => {
  it('ready + chưa có onboarding → hiện', () => {
    expect(shouldShowOnboarding(readyState, { onboarding: null })).toBe(true);
    expect(shouldShowOnboarding(readyState, { onboarding: undefined })).toBe(true);
    expect(shouldShowOnboarding(readyState, null)).toBe(true);
  });

  it('ready + đã có onboarding → không hiện lại', () => {
    expect(shouldShowOnboarding(readyState, { onboarding: doneOnboarding })).toBe(false);
  });

  it('khách và các trạng thái chưa đăng nhập xong → không hiện', () => {
    const states: SyncState[] = [
      { kind: 'signed-out' },
      { kind: 'loading' },
      { kind: 'syncing', user: readyState.user },
      { kind: 'error', message: 'x' },
      { kind: 'unconfigured' },
    ];
    for (const s of states) {
      expect(shouldShowOnboarding(s, { onboarding: null })).toBe(false);
    }
  });
});
