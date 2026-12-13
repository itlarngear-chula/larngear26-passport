# House Theme (`[02]` IT-02-FE-02)

There is one mechanism for house colors. A component asks for a **semantic token** such as "house primary" and gets the signed-in camper's house color. Never hard-code a house hex value in a page or component.

- **Config:** `src/config/house-themes.ts` holds the 8 themes and the fallback.
- **Provider:** `src/components/providers/HouseThemeProvider.tsx`, mounted in `Providers.tsx`.
- **Hook:** `src/hooks/useHouseTheme.ts`
- **Tailwind mapping:** the `@theme inline` "House theme" block in `src/app/globals.css`
- **Tests:** `tests/house-themes.test.ts`
- **Depends on:** IT-02-UXUI-03 (token table, **not available yet**: see [Themes](#themes)), IT-02-FE-01 (`useProfile`, camper mock)

---

## Tokens

| Token       | CSS variable         | Tailwind color     | Use for                                                   |
| ----------- | -------------------- | ------------------ | --------------------------------------------------------- |
| `primary`   | `--house-primary`    | `house-primary`    | Brand fills: headers, primary buttons, badges, highlights |
| `onPrimary` | `--house-on-primary` | `house-on-primary` | Text and icons on `primary`                               |
| `soft`      | `--house-soft`       | `house-soft`       | Light tint: cards, chips, section backgrounds             |
| `onSoft`    | `--house-on-soft`    | `house-on-soft`    | Text and icons on `soft`; house-colored text on white     |

All four work with every Tailwind color utility (`bg-`, `text-`, `border-`, `ring-`, `fill-`, `from-` and others) and with opacity modifiers (`bg-house-primary/60`).

Each pair (`onPrimary` on `primary`, `onSoft` on `soft`, `onSoft` on white) must pass WCAG AA (4.5:1) in every theme. The tests enforce this.

## Themes

> **Status: no house theme colors yet.** IT-02-UXUI-03 hasn't defined the per-house colors, so this task ships the mechanism only: the tokens, provider, hook and Tailwind mapping.

Until the token table exists:

- Each of the 8 themes in `src/config/house-themes.ts` holds **placeholder** values: `primary` is the house's seeded `houses.color` (`data/houses-seed.json`), and the other tokens are derived from it. Don't treat them as design decisions, and don't copy them anywhere.
- Components should still use the tokens now. When the real colors arrive, only `house-themes.ts` changes, and every screen picks them up.
- The fallback (`#1F2A6A`, the global `background-500`) is used for campers with no house, admins and guests.

When UXUI-03 publishes the table, replace the values in `house-themes.ts`, add any extra tokens (see "Adding or changing a token") and add the final table here. If the design colors differ from `houses.color`, update the seed too, or drop the seed-match test.

## Usage

### In components (almost always)

Use the Tailwind colors:

```tsx
<header className="bg-house-primary text-house-on-primary">…</header>
<section className="bg-house-soft text-house-on-soft rounded-lg">…</section>
<p className="text-house-on-soft">House-colored text on a white page</p>
<div className="border-house-primary/40 border">…</div>
```

In plain CSS, gradients or inline styles, use the variables:

```tsx
<div
  style={{ background: "linear-gradient(var(--house-primary), transparent)" }}
/>
```

### Reading the theme in JS (rarely)

```tsx
const { theme, isFallback, houseThemeKey } = useHouseTheme();
```

Use `theme.tokens.primary` only where CSS can't reach, such as a canvas, a chart library that wants hex, or `<meta name="theme-color">`. `isFallback` is true while the profile loads, for admins and guests, and for campers with no house or an unknown `theme_key`.

### Showing another house's colors (for example, a house list)

Scope that house's variables to one subtree. The same token classes then pick up that house:

```tsx
import { houseThemeStyle } from "@/config/house-themes";

<li
  style={houseThemeStyle(house.themeKey)}
  className="bg-house-soft text-house-on-soft"
>
  {house.name}
</li>;
```

### Don't

- Don't write `bg-[#F43F5E]`, `style={{ color: house.color }}`, or a `switch (themeKey)` that picks colors. Use the tokens.
- Don't add house colors to the global `@theme` block. They belong in `house-themes.ts`.
- Don't branch on `house-1`…`house-8` in components. If a house needs something different, add a token.

## How it works

1. `layout.tsx` renders the fallback variables on `<html>`, so the first paint is themed and no page shows uncolored.
2. `HouseThemeProvider` reads `useProfile().data.house.themeKey`. A camper with no profile yet, or an admin, gets the fallback.
3. `getHouseTheme(themeKey)` resolves the theme. A null or unknown key returns `FALLBACK_HOUSE_THEME`.
4. The provider writes `--house-*` onto `document.documentElement` and sets `data-house="<key>"`. Because the variables sit on `<html>`, portals (toasts, modals) inherit them too.
5. Tailwind's `house-*` colors are `@theme inline` aliases of those variables. Changing a variable re-themes the page at once, with no reload and no re-render of themed components.

On logout, the profile query is cleared, so the theme returns to the fallback.

## Switching house in mock mode

With `NEXT_PUBLIC_AUTH_MOCK` or `NEXT_PUBLIC_CAMPER_MOCK` set (never in production), `useHouseTheme().previewHouse(key)` shows another house's theme without changing data or reloading. `previewHouse(null)` goes back to the camper's house. In real mode `previewHouse` is `null`.

`/component-preview` has a switcher for all 8 houses:

```sh
NEXT_PUBLIC_AUTH_MOCK=camper pnpm dev   # then open /component-preview
```

The `no-house` scenario (`NEXT_PUBLIC_CAMPER_MOCK=no-house`) shows the fallback.

## Adding or changing a token

1. Add it to `HouseThemeTokens` and give it a value in **every** theme and in the fallback. TypeScript enforces this.
2. Add its variable name to `HOUSE_CSS_VARS`.
3. Add `--color-house-<name>: var(--house-<name>);` to the House theme block in `globals.css`. A test checks that this mapping exists.
4. Update the tables above.

## Out of scope

Global design tokens (`globals.css` `@theme`) and the base components (`Button`, `TextField` and others) belong to the design system task. House-aware variants of those components belong to `[03]`, `[04]` and `[05]`, and they must use these tokens.
