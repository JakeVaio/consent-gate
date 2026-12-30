# consent-gate

Cookie consent for React and Next.js. Wrap a script in `<ConsentGate>` and it does not load until the visitor says yes.

![The cookie banner over a shop, with Reject all and Accept all given equal weight.](docs/consent-gate.png)

- **Off until yes.** Optional scripts are not on the page at all until they are allowed.
- **Reject is as easy as accept.** Both buttons look the same and take one click. Optional switches start off.
- **Changing your mind works.** Turning a category off deletes its cookies and reloads the page, so scripts that were running stop.
- **Asks again when it should.** A new category, a new version or a damaged cookie never counts as a yes.
- **Accessible.** A native `<dialog>`, real switches, and full keyboard support.
- **No dependencies, no account, no outside service.**

## Install with your coding agent

Paste this into Claude Code, Cursor, Codex or similar:

```text
Add cookie consent to this site using the @jakevaio/consent-gate package.

1. Install it with this project's package manager:
     npm install github:JakeVaio/consent-gate#v0.1.0
   npm 12 and later block GitHub packages by default. If npm refuses, add the
   line allow-git=root to .npmrc in the project root and try again. Tell me if
   you did this.
2. Read node_modules/@jakevaio/consent-gate/README.md before writing code.
3. Search the project for everything that sets cookies, uses browser storage or
   calls another company: analytics, tag managers, pixels, chat widgets,
   embedded videos and maps, A/B tests, heatmaps. Show me the list, with the
   category you would put each in. Treat a tool as optional if you are unsure.
4. Create one config file with only the categories this site needs. Under
   cookies, list the names each tool sets, from its own documentation.
5. Add ConsentProvider and ConsentDialog to the root layout. If the layout is
   already rendered per request, read the cookie on the server and pass
   initialState. If pages are static, leave initialState out.
6. Move every optional script inside a ConsentGate. Check for copies loaded
   elsewhere, such as in the document head or a tag manager.
7. Put ConsentSettingsButton in the footer. Point policyHref at the cookie
   policy. If there is no policy page, tell me. Do not write one yourself.
8. Set the --consent-* variables in styles.css to match this site.
9. If the site has a Content-Security-Policy, keep it working. Do not loosen it.
10. Check it in a browser with cookies cleared, watching the network tab:
    nothing optional loads before a choice, or after Reject all. It does load
    after Accept all. Turning it off again in the settings removes its cookies.

Finish by listing each tool, its category, and what you saw in step 10.
```

## Install by hand

```bash
npm install github:JakeVaio/consent-gate#v0.1.0
```

npm 12 and later block packages from GitHub unless your project allows them. If you see that error, add `allow-git=root` to your project's `.npmrc`.

## Use it

List your categories in one file, so the server and the browser share it:

```ts
// consent.ts
import type { ConsentConfig } from "@jakevaio/consent-gate";

export const consentConfig: ConsentConfig = {
  categories: [
    {
      id: "analytics",
      title: "Analytics",
      description: "Helps us see how the site is used.",
      cookies: ["_ga*"], // deleted if someone turns this off
    },
  ],
};
```

Then add it to your layout:

```tsx
// app/layout.tsx
import { cookies } from "next/headers";
import Script from "next/script";
import { DEFAULT_COOKIE_NAME, parseConsent } from "@jakevaio/consent-gate";
import {
  ConsentDialog,
  ConsentGate,
  ConsentProvider,
  ConsentSettingsButton,
} from "@jakevaio/consent-gate/react";
import "@jakevaio/consent-gate/styles.css";
import { consentConfig } from "../consent";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const saved = (await cookies()).get(DEFAULT_COOKIE_NAME)?.value;
  return (
    <html lang="en">
      <body>
        <ConsentProvider config={consentConfig} initialState={parseConsent(saved, consentConfig)}>
          {children}
          <footer>
            <ConsentSettingsButton />
          </footer>
          <ConsentGate category="analytics">
            <Script src="https://example.com/analytics.js" />
          </ConsentGate>
          <ConsentDialog policyHref="/cookie-policy" />
        </ConsentProvider>
      </body>
    </html>
  );
}
```

Reading a cookie makes Next.js render the page on each request. To keep pages static, leave out `initialState`. The choice is then read just after the page loads, and nothing optional runs before that.

A gate can wrap anything, not only scripts. Use `fallback` to explain what is missing:

```tsx
<ConsentGate category="video" fallback={<p>Allow video cookies to watch this.</p>}>
  <iframe title="Product tour" src="https://example.com/embed/tour" />
</ConsentGate>
```

## Options

| Config | Default | |
| --- | --- | --- |
| `categories` | | `id`, `title`, `description`, and `cookies` to delete when it is turned off. End a name with `*` to match the start |
| `version` | `1` | Raise it to ask everyone again |
| `cookieDomain` | this host only | Set `"example.com"` to share the choice across subdomains |
| `cookieName` | `"consent"` | |
| `maxAgeDays` | `180` | |

| `ConsentDialog` prop | Default | |
| --- | --- | --- |
| `policyHref` | | Link to your cookie policy |
| `firstVisit` | `"banner"` | `"modal"` blocks the page until they choose |
| `paused` | `false` | Hides the first question, for example on the policy page |
| `text` | English | Replace any of the words |

`ConsentProvider` also takes `onSave(choices)`, for example to keep a record. `useConsent()` gives you `state`, `has(category)`, `save`, `acceptAll`, `rejectAll` and `openSettings` if you want to build your own dialog.

To restyle the dialog, set the `--consent-*` variables at the top of [`styles.css`](src/styles.css).

## Good to know

- Only JavaScript-readable cookies on your own domain can be deleted. Cookies that a tool sets on its own domain, or marks `HttpOnly`, stay until they expire.
- This gives you the mechanism. Which cookies you use, how you describe them and whether that meets the law where you trade is still up to you.

Tested with Next.js 15 and 16, and React 19.

## Licence

MIT
