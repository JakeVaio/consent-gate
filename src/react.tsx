"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import {
  allChoices,
  clearCookies,
  isAllowed,
  readConsentCookie,
  writeConsentCookie,
  type Choices,
  type ConsentConfig,
  type ConsentState,
} from "./consent.js";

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

const ConsentContext = createContext<ConsentContextValue | null>(null);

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

export function ConsentProvider({ children, config, initialState, onSave }: ConsentProviderProps) {
  const [state, setState] = useState<ConsentState>(initialState ?? { status: "loading" });
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    if (state.status === "loading") setState(readConsentCookie(config));
  }, [state.status, config]);

  const save = useCallback(
    (choices: Choices) => {
      const withdrawn = config.categories.filter(
        ({ id }) => isAllowed(state, id) && choices[id] !== true,
      );
      writeConsentCookie(choices, config);
      setState({ status: "decided", choices });
      setSettingsOpen(false);
      onSave?.(choices);
      if (withdrawn.length > 0) {
        clearCookies(withdrawn);
        // A script that is already running cannot be unloaded, so start again.
        window.location.reload();
      }
    },
    [config, state, onSave],
  );

  const value = useMemo<ConsentContextValue>(
    () => ({
      config,
      state,
      has: (category) => isAllowed(state, category),
      save,
      acceptAll: () => save(allChoices(config, true)),
      rejectAll: () => save(allChoices(config, false)),
      settingsOpen,
      openSettings: () => setSettingsOpen(true),
      closeSettings: () => setSettingsOpen(false),
    }),
    [config, state, save, settingsOpen],
  );
  return <ConsentContext.Provider value={value}>{children}</ConsentContext.Provider>;
}

export function useConsent(): ConsentContextValue {
  const context = useContext(ConsentContext);
  if (!context) throw new Error("useConsent must be used inside <ConsentProvider>");
  return context;
}

/** Renders its children only once this category has been allowed. */
export function ConsentGate({
  category,
  children,
  fallback = null,
}: {
  category: string;
  children: ReactNode;
  /** Shown instead, for example in place of a blocked video. */
  fallback?: ReactNode;
}) {
  return <>{useConsent().has(category) ? children : fallback}</>;
}

/** Put this in your footer. People must be able to change their mind. */
export function ConsentSettingsButton({
  children = "Cookie settings",
  ...props
}: Omit<ComponentPropsWithoutRef<"button">, "onClick" | "type">) {
  const { openSettings } = useConsent();
  return (
    <button {...props} type="button" onClick={openSettings}>
      {children}
    </button>
  );
}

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

const DEFAULT_TEXT: ConsentText = {
  title: "Your cookie preferences",
  description:
    "We use essential cookies to make this site work. With your permission we would also like to use optional cookies. You can change your mind at any time.",
  policyLink: "Read our cookie policy",
  necessaryTitle: "Strictly necessary",
  necessaryDescription: "Needed for the site to work, so these are always on.",
  acceptAll: "Accept all",
  rejectAll: "Reject all",
  save: "Save my choices",
  close: "Close",
};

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

export function ConsentDialog({
  policyHref,
  text,
  firstVisit = "banner",
  paused = false,
  className,
}: ConsentDialogProps) {
  const { state, settingsOpen } = useConsent();
  const asking = state.status === "undecided" && !paused;
  if (!settingsOpen && !asking) return null;
  const modal = settingsOpen || firstVisit === "modal";
  return (
    <OpenDialog
      // A new key per kind, because an open <dialog> cannot switch to modal.
      key={modal ? "modal" : "banner"}
      modal={modal}
      canClose={settingsOpen}
      policyHref={policyHref}
      text={{ ...DEFAULT_TEXT, ...text }}
      className={className}
    />
  );
}

function OpenDialog({
  modal,
  canClose,
  policyHref,
  text,
  className,
}: {
  modal: boolean;
  canClose: boolean;
  policyHref: string;
  text: ConsentText;
  className: string | undefined;
}) {
  const { config, state, save, acceptAll, rejectAll, closeSettings } = useConsent();
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [draft, setDraft] = useState<Choices>(() =>
    state.status === "decided" ? state.choices : allChoices(config, false),
  );

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (modal) {
      dialog.showModal();
      // Start on the dialog itself, so a small screen opens at the title.
      dialog.focus();
    }
    // Not show(), which would move focus away from what the visitor is doing.
    else dialog.setAttribute("open", "");
    return () => {
      if (dialog.open) dialog.close();
    };
  }, [modal]);

  return (
    <dialog
      ref={ref}
      className={["consent", `consent--${modal ? "modal" : "banner"}`, className]
        .filter(Boolean)
        .join(" ")}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description`}
      tabIndex={-1}
      onCancel={(event) => {
        // Escape. Without a saved choice there is nothing to go back to.
        event.preventDefault();
        if (canClose) closeSettings();
      }}
      onClose={() => {
        // The event arrives late. In development, React has opened it again by now.
        if (!ref.current || ref.current.open) return;
        // Some browsers let a second Escape close a dialog regardless.
        if (canClose) closeSettings();
        else if (modal) ref.current.showModal();
      }}
    >
      <div className="consent__body">
        <h2 id={`${id}-title`} className="consent__title">
          {text.title}
        </h2>
        <p id={`${id}-description`} className="consent__description">
          {text.description} <a href={policyHref}>{text.policyLink}</a>
        </p>
        <ul className="consent__list">
          <Row title={text.necessaryTitle} description={text.necessaryDescription} checked disabled />
          {config.categories.map((category) => (
            <Row
              key={category.id}
              title={category.title}
              description={category.description}
              checked={draft[category.id] === true}
              onChange={(checked) =>
                setDraft((current) => ({ ...current, [category.id]: checked }))
              }
            />
          ))}
        </ul>
      </div>
      <div className="consent__actions">
        {/* Same class on both: saying no must be as easy as saying yes. */}
        <button type="button" className="consent__button" onClick={rejectAll}>
          {text.rejectAll}
        </button>
        <button type="button" className="consent__button" onClick={acceptAll}>
          {text.acceptAll}
        </button>
        <button
          type="button"
          className="consent__button consent__button--quiet"
          onClick={() => save(draft)}
        >
          {text.save}
        </button>
      </div>
      {canClose ? (
        <button
          type="button"
          className="consent__close"
          aria-label={text.close}
          onClick={closeSettings}
        >
          <span aria-hidden="true">×</span>
        </button>
      ) : null}
    </dialog>
  );
}

function Row({
  title,
  description,
  checked,
  disabled,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange?: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <li className="consent__row">
      <div>
        <label htmlFor={id} className="consent__label">
          {title}
        </label>
        <p id={`${id}-description`} className="consent__hint">
          {description}
        </p>
      </div>
      <input
        id={id}
        type="checkbox"
        role="switch"
        className="consent__switch"
        checked={checked}
        disabled={disabled}
        aria-describedby={`${id}-description`}
        onChange={(event) => onChange?.(event.target.checked)}
      />
    </li>
  );
}
