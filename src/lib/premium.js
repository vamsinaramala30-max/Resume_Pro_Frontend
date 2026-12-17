export function normalizeRole(role) {
  const r = String(role || 'user').trim().toLowerCase();
  if (r === 'admin') return 'admin';
  return 'user';
}

export function isFounderUser(user) {
  if (!user) return false;
  if (user.isFounderLifetime === true || user.isFounder === true) return true;
  const tier = String(user.entitlementTier || '').trim().toUpperCase();
  if (tier === 'FOUNDER') return true;
  const plan = String(user.plan || '').trim().toUpperCase();
  return plan === 'FOUNDER';
}

// Backward-compatible alias: strictly checks Founder product entitlement, NEVER admin privileges.
export function isOwnerUser(user) {
  return isFounderUser(user);
}

export function isAdminUser(user) {
  return normalizeRole(user?.role) === 'admin';
}

export function normalizePlan(plan) {
  if (!plan) return 'FREE';
  const normalized = String(plan).trim().toUpperCase();
  if (normalized === 'FOUNDER') return 'FOUNDER';
  if (normalized === 'PREMIUM' || normalized === 'PRO_MONTHLY' || normalized === 'PRO_YEARLY') {
    return 'PRO';
  }
  return normalized;
}

export function getEffectivePlan(user) {
  if (!user) return 'FREE';
  if (isFounderUser(user)) return 'FOUNDER';
  return normalizePlan(user.plan);
}

export function getEffectiveSubscriptionStatus(user) {
  if (!user) return 'inactive';
  if (isFounderUser(user)) return 'active';
  return String(user.subscriptionStatus || 'inactive').trim().toLowerCase();
}

export function isPremiumUser(user) {
  if (!user) return false;
  if (user.accountStatus && String(user.accountStatus).trim().toLowerCase() !== 'active') {
    return false;
  }
  if (isFounderUser(user)) return true;

  const plan = getEffectivePlan(user);
  const status = getEffectiveSubscriptionStatus(user);
  if (['PRO', 'TEAM'].includes(plan) && ['active', 'canceled'].includes(status)) {
    if (user.subscriptionEndDate) {
      const end = new Date(user.subscriptionEndDate);
      if (Number.isNaN(end.getTime())) return false;
      return end.getTime() > Date.now();
    }
    return status === 'active';
  }

  return false;
}
