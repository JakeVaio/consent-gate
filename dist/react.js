"use client";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, } from "react";
import { allChoices, clearCookies, isAllowed, readConsentCookie, writeConsentCookie, } from "./consent.js";
const ConsentContext = createContext(null);
export function ConsentProvider({ children, config, initialState, onSave }) {
    const [state, setState] = useState(initialState ?? { status: "loading" });
    const [settingsOpen, setSettingsOpen] = useState(false);
    useEffect(() => {
        if (state.status === "loading")
            setState(readConsentCookie(config));
    }, [state.status, config]);
    const save = useCallback((choices) => {
        const withdrawn = config.categories.filter(({ id }) => isAllowed(state, id) && choices[id] !== true);
        writeConsentCookie(choices, config);
        setState({ status: "decided", choices });
        setSettingsOpen(false);
        onSave?.(choices);
        if (withdrawn.length > 0) {
            clearCookies(withdrawn);
            // A script that is already running cannot be unloaded, so start again.
            window.location.reload();
        }
    }, [config, state, onSave]);
    const value = useMemo(() => ({
        config,
        state,
        has: (category) => isAllowed(state, category),
        save,
        acceptAll: () => save(allChoices(config, true)),
        rejectAll: () => save(allChoices(config, false)),
        settingsOpen,
        openSettings: () => setSettingsOpen(true),
        closeSettings: () => setSettingsOpen(false),
    }), [config, state, save, settingsOpen]);
    return _jsx(ConsentContext.Provider, { value: value, children: children });
}
export function useConsent() {
    const context = useContext(ConsentContext);
    if (!context)
        throw new Error("useConsent must be used inside <ConsentProvider>");
    return context;
}
/** Renders its children only once this category has been allowed. */
export function ConsentGate({ category, children, fallback = null, }) {
    return _jsx(_Fragment, { children: useConsent().has(category) ? children : fallback });
}
/** Put this in your footer. People must be able to change their mind. */
export function ConsentSettingsButton({ children = "Cookie settings", ...props }) {
    const { openSettings } = useConsent();
    return (_jsx("button", { ...props, type: "button", onClick: openSettings, children: children }));
}
const DEFAULT_TEXT = {
    title: "Your cookie preferences",
    description: "We use essential cookies to make this site work. With your permission we would also like to use optional cookies. You can change your mind at any time.",
    policyLink: "Read our cookie policy",
    necessaryTitle: "Strictly necessary",
    necessaryDescription: "Needed for the site to work, so these are always on.",
    acceptAll: "Accept all",
    rejectAll: "Reject all",
    save: "Save my choices",
    close: "Close",
};
export function ConsentDialog({ policyHref, text, firstVisit = "banner", paused = false, className, }) {
    const { state, settingsOpen } = useConsent();
    const asking = state.status === "undecided" && !paused;
    if (!settingsOpen && !asking)
        return null;
    const modal = settingsOpen || firstVisit === "modal";
    return (_jsx(OpenDialog
    // A new key per kind, because an open <dialog> cannot switch to modal.
    , { modal: modal, canClose: settingsOpen, policyHref: policyHref, text: { ...DEFAULT_TEXT, ...text }, className: className }, modal ? "modal" : "banner"));
}
function OpenDialog({ modal, canClose, policyHref, text, className, }) {
    const { config, state, save, acceptAll, rejectAll, closeSettings } = useConsent();
    const ref = useRef(null);
    const id = useId();
    const [draft, setDraft] = useState(() => state.status === "decided" ? state.choices : allChoices(config, false));
    useEffect(() => {
        const dialog = ref.current;
        if (!dialog)
            return;
        if (modal) {
            dialog.showModal();
            // Start on the dialog itself, so a small screen opens at the title.
            dialog.focus();
        }
        // Not show(), which would move focus away from what the visitor is doing.
        else
            dialog.setAttribute("open", "");
        return () => {
            if (dialog.open)
                dialog.close();
        };
    }, [modal]);
    return (_jsxs("dialog", { ref: ref, className: ["consent", `consent--${modal ? "modal" : "banner"}`, className]
            .filter(Boolean)
            .join(" "), "aria-labelledby": `${id}-title`, "aria-describedby": `${id}-description`, tabIndex: -1, onCancel: (event) => {
            // Escape. Without a saved choice there is nothing to go back to.
            event.preventDefault();
            if (canClose)
                closeSettings();
        }, onClose: () => {
            // The event arrives late. In development, React has opened it again by now.
            if (!ref.current || ref.current.open)
                return;
            // Some browsers let a second Escape close a dialog regardless.
            if (canClose)
                closeSettings();
            else if (modal)
                ref.current.showModal();
        }, children: [_jsxs("div", { className: "consent__body", children: [_jsx("h2", { id: `${id}-title`, className: "consent__title", children: text.title }), _jsxs("p", { id: `${id}-description`, className: "consent__description", children: [text.description, " ", _jsx("a", { href: policyHref, children: text.policyLink })] }), _jsxs("ul", { className: "consent__list", children: [_jsx(Row, { title: text.necessaryTitle, description: text.necessaryDescription, checked: true, disabled: true }), config.categories.map((category) => (_jsx(Row, { title: category.title, description: category.description, checked: draft[category.id] === true, onChange: (checked) => setDraft((current) => ({ ...current, [category.id]: checked })) }, category.id)))] })] }), _jsxs("div", { className: "consent__actions", children: [_jsx("button", { type: "button", className: "consent__button", onClick: rejectAll, children: text.rejectAll }), _jsx("button", { type: "button", className: "consent__button", onClick: acceptAll, children: text.acceptAll }), _jsx("button", { type: "button", className: "consent__button consent__button--quiet", onClick: () => save(draft), children: text.save })] }), canClose ? (_jsx("button", { type: "button", className: "consent__close", "aria-label": text.close, onClick: closeSettings, children: _jsx("span", { "aria-hidden": "true", children: "\u00D7" }) })) : null] }));
}
function Row({ title, description, checked, disabled, onChange, }) {
    const id = useId();
    return (_jsxs("li", { className: "consent__row", children: [_jsxs("div", { children: [_jsx("label", { htmlFor: id, className: "consent__label", children: title }), _jsx("p", { id: `${id}-description`, className: "consent__hint", children: description })] }), _jsx("input", { id: id, type: "checkbox", role: "switch", className: "consent__switch", checked: checked, disabled: disabled, "aria-describedby": `${id}-description`, onChange: (event) => onChange?.(event.target.checked) })] }));
}
