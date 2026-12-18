# First-time Setup & Onboarding Gate (`[02]` IT-02-FE-03)

A camper must finish setup before seeing any other camper page, and can't return to setup afterwards.

- **Route:** `src/app/(camper)/setup/page.tsx`
- **Flow:** `src/components/setup/` (`SetupFlow.tsx`, `setup-form.ts`)
- **Gate:** `src/components/auth/OnboardingGate.tsx` (decision logic in `OnboardingGate.rules.ts`), mounted by `src/app/(camper)/layout.tsx`
- **Tests:** `tests/setup.test.ts`
- **Depends on:** IT-02-FE-01 (`useProfile`, `useCompleteOnboarding`, mock), IT-01-FE-04 (route proxy; `/setup` is in its `camper` group), IT-02-BE-02 (real endpoint)

## The gate

Every page under `app/(camper)/` (including the public landing page at `/`) renders inside `OnboardingGate`:

| Who                                 | On `/setup`             | On `/`         | Elsewhere in `(camper)` |
| ----------------------------------- | ----------------------- | -------------- | ----------------------- |
| Auth or profile still loading       | loading screen          | loading screen | loading screen          |
| Camper, profile failed to load      | error + retry           | error + retry  | error + retry           |
| Camper, `onboardingCompleted=false` | setup flow              | → `/setup`     | → `/setup`              |
| Camper, `onboardingCompleted=true`  | → `/`                   | page           | page                    |
| Guest                               | → `/login?returnTo=...` | landing page   | → `/login?returnTo=...` |
| Admin                               | → `/403`                | landing page   | → `/403`                |

Redirects use `router.replace`, so Back never lands on a page the camper would be bounced from. The gate fails closed: no camper page renders until the profile says setup is done. The public `/` page renders for visitors; protected camper paths redirect to login in mock mode, while the route proxy protects real sessions.

New camper pages go in `app/(camper)/` to be gated automatically.

## The flow

Steps: **name → department → review**. Each step validates with the API's rules (`setup-form.ts`) before moving on:

- **Name:** required, ≤ 50 characters after trimming.
- **Department:** a dropdown with 15 options, "ยังไม่ทราบ" first, then the 14 departments in `src/config/departments.ts`. A choice is required. "ยังไม่ทราบ" is sent as `department: null`, and the other options are sent as their Thai name.

Only `displayName` and `department` are sent. Other fields (avatar, privacy notice, and anything else D3 decides) wait for the UXUI-02 design; the API leaves fields it isn't sent unchanged.

The flow uses the app's own colors. The house theme appears only on the house badge on the review step.

Submit calls `useCompleteOnboarding()`. On `VALIDATION_ERROR`, each field error is shown on its field (known API messages translated to Thai), and the flow jumps to the earliest step with an error. Form-level errors (`_body`, network, 5xx) show above the button. On success the profile cache updates, and the gate moves the camper to `/`.

### Resume

Progress (step and values) is saved to `localStorage` under `lg26:setup-draft:<camperId>` on every change, and removed on success. When the camper comes back, the flow restores the draft. With no draft, it prefills from the server profile, using the nickname as the display name. A department is prefilled only when it is in the list, because a stored `null` can't tell "ยังไม่ทราบ" from never answered. A draft saved before the department step keeps its name and asks for the department. The restored step is never later than the first invalid one.

## Trying it

```sh
NEXT_PUBLIC_AUTH_MOCK=camper NEXT_PUBLIC_CAMPER_MOCK=new pnpm dev
```

The mock keeps the profile in `localStorage` (`lg26:mock-profile:new`). Delete that key, and `lg26:setup-draft:*`, to start over.
