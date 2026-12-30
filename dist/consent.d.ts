export type Choices = Readonly<Record<string, boolean>>;
export type ConsentState = 
/** The saved choice has not been read yet. Nothing is allowed. */
{
    status: "loading";
}
/** Nobody has chosen, or the saved choice is out of date. Nothing is allowed. */
 | {
    status: "undecided";
} | {
    status: "decided";
    choices: Choices;
};
export interface ConsentCategory {
    /** Saved in the cookie, for example "analytics". */
    id: string;
    title: string;
    description: string;
    /**
     * Cookies to delete when someone turns this category off. End a name with *
     * to match the start, for example "_ga*".
     */
    cookies?: readonly string[];
}
export interface ConsentConfig {
    categories: readonly ConsentCategory[];
    /** Raise this to ask everyone again, for example after adding a new tool. */
    version?: number;
    cookieName?: string;
    /** Share the choice across subdomains, for example "example.com". */
    cookieDomain?: string;
    /** How long to remember the choice. Default 180 days. */
    maxAgeDays?: number;
}
export declare const DEFAULT_COOKIE_NAME = "consent";
export declare function allChoices(config: ConsentConfig, value: boolean): Choices;
/**
 * Reads the cookie's value. A value that is broken, from another version, or
 * missing one of today's categories counts as undecided, never as a yes.
 */
export declare function parseConsent(value: string | null | undefined, config: ConsentConfig): ConsentState;
export declare function serializeConsent(choices: Choices, config: ConsentConfig, now?: number): string;
export declare function isAllowed(state: ConsentState, category: string): boolean;
export declare function readConsentCookie(config: ConsentConfig): ConsentState;
export declare function writeConsentCookie(choices: Choices, config: ConsentConfig): void;
/** Deletes the cookies listed for these categories, on this host and its parent domains. */
export declare function clearCookies(categories: readonly ConsentCategory[]): void;
