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

## The page

One page, from the UXUI-02 design: **profile picture, display name, department**, then "เสร็จสิ้น".

- **Code:** `SetupFlow.tsx` (page), `AvatarPicker.tsx` (picture), `setup-form.ts` (logic, no React), `src/components/ui/SelectField.tsx` (dropdown)
- **Profile picture:** a carousel. Swipe, click, or use the arrow keys; the centred picture is the chosen one.
  - Order: the camper's upload (if any), then the 12 presets in `src/config/avatars.ts`. The first preset is also the default, shown when `avatarKey` is `null`.
  - The camera button uploads a photo. `prepareAvatarImage()` crops it to a centred square, scales it to at most 512 px, and encodes it as WebP (JPEG where WebP isn't supported) under 2 MB.
  - `POST /api/camper/avatar` saves the photo as the avatar straight away (docs/api/avatar.md). The page shows the local copy, then sends the returned key with the form. If the camper chooses a preset while the upload is running, the preset stays chosen. Finishing setup without the photo deletes it.
- **Display name:** required, 50 characters or fewer after trimming, as the API checks.
- **Department:** a dropdown with 20 options, "ยังไม่ทราบ" first, then the 19 choices in `src/config/departments.ts`. It starts on "ยังไม่ทราบ", which is sent as `department: null`. The other options are sent as their Thai name.
- **ข้าม:** finishes setup with the defaults: the display name falls back to the nickname, then the first name, then the LG ID; the department is `null`; the picture is the default one. The camper can change these later on the profile page.
- **Back:** hidden until there is a page before this one.
- **Colors:** the app's own. The house theme isn't used here.

"เสร็จสิ้น" and "ข้าม" call `useCompleteOnboarding()`. On `VALIDATION_ERROR`, each field error is shown on its field (known API messages translated to Thai). Form-level errors (`_body`, network, 5xx) show above the button. On success the profile cache updates, and the gate moves the camper to `/`.

### Resume

The form is saved to `localStorage` under `lg26:setup-draft:<camperId>` on every change, and removed on success. When the camper comes back, each field comes from the draft if it has one, otherwise from the server profile: the nickname as the display name, a department only if it is in the list, and an avatar only if the page offers it. Drafts from the earlier step-by-step flow still load.

## Trying it

```sh
NEXT_PUBLIC_AUTH_MOCK=camper NEXT_PUBLIC_CAMPER_MOCK=new pnpm dev
```

The mock keeps the profile in `localStorage` (`lg26:mock-profile:new`). Delete that key, and `lg26:setup-draft:*`, to start over. The mock has no storage, so an uploaded photo shows only until the page reloads, then falls back to the default picture.
