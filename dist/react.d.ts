import { type ComponentPropsWithoutRef, type ReactNode } from "react";
import { type Choices, type ConsentConfig, type ConsentState } from "./consent.js";
interface ConsentContextValue {
    config: ConsentConfig;
    state: ConsentState;
    has: (category: string) => boolean;
    save: (choices: Choices) => void;
    acceptAll: () => void;
    rejectAll: () => void;
    settingsOpen: boolean;
    openSettings: () => void;
    closeSettings: () => void;
}
export interface ConsentProviderProps {
    children: ReactNode;
    /** Define this once, outside a component, and share it with the server. */
    config: ConsentConfig;
    /**
     * The saved choice, read on the server with parseConsent. Leave it out on
     * static pages and it is read from the cookie just after the page loads.
     */
    initialState?: ConsentState;
    /** Called each time someone saves a choice, for example to log it. */
    onSave?: (choices: Choices) => void;
}
export declare function ConsentProvider({ children, config, initialState, onSave }: ConsentProviderProps): import("react").JSX.Element;
export declare function useConsent(): ConsentContextValue;
/** Renders its children only once this category has been allowed. */
export declare function ConsentGate({ category, children, fallback, }: {
    category: string;
    children: ReactNode;
    /** Shown instead, for example in place of a blocked video. */
    fallback?: ReactNode;
}): import("react").JSX.Element;
/** Put this in your footer. People must be able to change their mind. */
export declare function ConsentSettingsButton({ children, ...props }: Omit<ComponentPropsWithoutRef<"button">, "onClick" | "type">): import("react").JSX.Element;
export interface ConsentText {
    title: string;
    description: string;
    policyLink: string;
    necessaryTitle: string;
    necessaryDescription: string;
    acceptAll: string;
    rejectAll: string;
    save: string;
    close: string;
}
export interface ConsentDialogProps {
    policyHref: string;
    text?: Partial<ConsentText>;
    /**
     * How first-time visitors are asked. "banner" sits at the bottom and leaves
     * the page usable. "modal" blocks the page until they choose. Default "banner".
     */
    firstVisit?: "banner" | "modal";
    /** Hides the first-visit question, for example on the cookie policy page. */
    paused?: boolean;
    className?: string;
}
export declare function ConsentDialog({ policyHref, text, firstVisit, paused, className, }: ConsentDialogProps): import("react").JSX.Element | null;
export {};
