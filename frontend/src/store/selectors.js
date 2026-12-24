import { useCallback } from 'react';
import { categoryKey } from '../lib/categories';
import { useStore } from './store';

/** Returns `(categoryName) => stableKey` for the current category list. */
export function useCatKey() {
  const categories = useStore((s) => s.categories);
  return useCallback((name) => categoryKey(categories, name), [categories]);
}

export const useFeature = (name) => useStore((s) => !!s.settings[name]);

/** True only for a Google-verified signed-in user (required for reviews and selling). */
export const isVerifiedUser = (user) => !!(user && user.verified === true && user.via === 'google' && user.email);

export const useVerifiedUser = () => useStore((s) => (isVerifiedUser(s.loggedInUser) ? s.loggedInUser : null));

export function pendingCounts(state) {
  const pendingServices = state.listings.filter((l) => l.status === 'pending').length;
  const pendingJobs = state.jobSeekers.filter((j) => j.status === 'pending').length;
  return { pendingServices, pendingJobs, total: pendingServices + pendingJobs };
}
