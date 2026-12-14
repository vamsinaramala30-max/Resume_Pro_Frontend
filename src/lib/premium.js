export function normalizeRole(role) {
  const r = String(role || 'user').trim().toLowerCase();
  if (r === 'owner' || r === 'admin') return r;
  return 'user';
}

export function isOwnerUser(user) {
  return normalizeRole(user?.role) === 'owner';
}

export function isAdminUser(user) {
  const r = normalizeRole(user?.role);
  return r === 'admin' || r === 'owner';
}

export function normalizePlan(plan) {
  if (!plan) return 'FREE';
  const normalized = String(plan).trim().toUpperCase();
  if (normalized === 'PREMIUM' || normalized === 'PRO_MONTHLY' || normalized === 'PRO_YEARLY') {
    return 'PRO';
  }
  return normalized;
}

export function getEffectivePlan(user) {
  if (!user) return 'FREE';
  if (isOwnerUser(user)) return 'PRO';
  return normalizePlan(user.plan);
}

export function getEffectiveSubscriptionStatus(user) {
  if (!user) return 'inactive';
  if (isOwnerUser(user)) return 'active';
  return String(user.subscriptionStatus || 'inactive').trim().toLowerCase();
}

export function isPremiumUser(user) {
  if (!user) return false;
  if (isOwnerUser(user)) return true;
  if (user.isPremium === true) return true;

  const plan = getEffectivePlan(user);
  const status = getEffectiveSubscriptionStatus(user);
  if (!['PRO', 'TEAM'].includes(plan) || status !== 'active') return false;

  if (user.subscriptionEndDate) {
    const end = new Date(user.subscriptionEndDate);
    if (Number.isNaN(end.getTime())) return false;
    return end.getTime() > Date.now();
  }

  return true;
}
