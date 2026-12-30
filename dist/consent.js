export const DEFAULT_COOKIE_NAME = "consent";
const UNDECIDED = { status: "undecided" };
export function allChoices(config, value) {
    return Object.fromEntries(config.categories.map(({ id }) => [id, value]));
}
/**
 * Reads the cookie's value. A value that is broken, from another version, or
 * missing one of today's categories counts as undecided, never as a yes.
 */
export function parseConsent(value, config) {
    if (!value)
        return UNDECIDED;
    try {
        // Next's cookies() has already decoded the value. document.cookie has not.
        const data = JSON.parse(value.startsWith("{") ? value : decodeURIComponent(value));
        if (typeof data !== "object" || data === null)
            return UNDECIDED;
        const { v, c } = data;
        if (v !== (config.version ?? 1) || typeof c !== "object" || c === null)
            return UNDECIDED;
        const saved = new Map(Object.entries(c));
        const choices = {};
        for (const { id } of config.categories) {
            const choice = saved.get(id);
            if (typeof choice !== "boolean")
                return UNDECIDED;
            choices[id] = choice;
        }
        return { status: "decided", choices };
    }
    catch {
        return UNDECIDED;
    }
}
export function serializeConsent(choices, config, now = Date.now()) {
    const c = Object.fromEntries(config.categories.map(({ id }) => [id, choices[id] === true]));
    return encodeURIComponent(JSON.stringify({ v: config.version ?? 1, c, t: Math.floor(now / 1000) }));
}
export function isAllowed(state, category) {
    return state.status === "decided" && state.choices[category] === true;
}
// Browser only from here.
export function readConsentCookie(config) {
    const prefix = `${config.cookieName ?? DEFAULT_COOKIE_NAME}=`;
    const cookie = document.cookie.split("; ").find((part) => part.startsWith(prefix));
    return parseConsent(cookie?.slice(prefix.length), config);
}
export function writeConsentCookie(choices, config) {
    const { hostname, protocol } = window.location;
    const domain = config.cookieDomain?.replace(/^\./, "").toLowerCase();
    // A browser drops a cookie for a domain it is not on, such as localhost or a
    // preview URL, so there the cookie is for that one host instead.
    const onDomain = domain && (hostname === domain || hostname.endsWith(`.${domain}`));
    document.cookie = [
        `${config.cookieName ?? DEFAULT_COOKIE_NAME}=${serializeConsent(choices, config)}`,
        "Path=/",
        `Max-Age=${(config.maxAgeDays ?? 180) * 86_400}`,
        "SameSite=Lax",
        ...(onDomain ? [`Domain=${domain}`] : []),
        ...(protocol === "https:" ? ["Secure"] : []),
    ].join("; ");
}
/** Deletes the cookies listed for these categories, on this host and its parent domains. */
export function clearCookies(categories) {
    const patterns = categories.flatMap(({ cookies = [] }) => cookies);
    if (patterns.length === 0)
        return;
    const labels = window.location.hostname.split(".");
    // For a.shop.example.com: a.shop.example.com, shop.example.com, example.com.
    const domains = labels.slice(0, -1).map((_, index) => labels.slice(index).join("."));
    for (const part of document.cookie.split("; ")) {
        const name = part.split("=")[0];
        const matches = patterns.some((pattern) => pattern.endsWith("*") ? name.startsWith(pattern.slice(0, -1)) : name === pattern);
        if (!matches)
            continue;
        const expired = `${name}=; Path=/; Max-Age=0`;
        document.cookie = expired;
        for (const domain of domains)
            document.cookie = `${expired}; Domain=${domain}`;
    }
}
