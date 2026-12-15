export function getJwtExpiryMs(token) {
    try {
        const payload = String(token || '').split('.')[1];
        if (!payload) return null;
        const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(payload.length / 4) * 4, '='));
        const exp = JSON.parse(json)?.exp;
        return typeof exp === 'number' ? exp * 1000 : null;
    } catch {
        return null;
    }
}

export function isJwtExpired(token, { skewMs = 30_000, now = Date.now() } = {}) {
    const expiry = getJwtExpiryMs(token);
    return expiry !== null && expiry - skewMs <= now;
}