# PostHog post-wizard report

The wizard has completed a deep integration of PostHog analytics into the HapSTR real estate platform. The existing `analytics.js` wrapper, `AuthContext.jsx` identification flow, and `AnalyticsTracker.jsx` page-tracking were already in place. The wizard extended these with 12 new business-critical events across 8 files, wired up environment variables, hardened the PostHog init to use `VITE_POSTHOG_KEY`, added exception capture to the app error boundary and the listing publish path, and created a live PostHog dashboard with 5 insights.

## Events instrumented

| Event name | Description | File |
|---|---|---|
| `auth_register_started` | User submits the email registration form to create an account. | `src/pages/Register.jsx` |
| `auth_register_completed` | User successfully verifies their email OTP and completes registration. | `src/pages/Register.jsx` |
| `portal_selected` | Authenticated user picks their portal (buyer or realtor) after login. | `src/pages/ChoosePortal.jsx` |
| `demo_created` | User initiates a demo workspace creation from the free-start landing page. | `src/pages/FreeStart.jsx` |
| `floor_plan_wizard_step_advanced` | User advances to the next step in the floor plan upload wizard. | `src/pages/FloorPlanWizard.jsx` |
| `listing_position_saved` | Realtor saves an updated 3D position for a property on the showcase map. | `src/pages/ShowcaseStudio.jsx` |
| `listing_url_parsed` | Listing URL is successfully parsed and details filled into the upload form. | `src/components/showcase/UploadPropertyModal.jsx` |
| `listing_published` | A property showcase is successfully published (new or edited). | `src/components/showcase/UploadPropertyModal.jsx` |
| `listing_3d_model_attached` | A 3D model file is selected for attachment to a property showcase. | `src/components/showcase/UploadPropertyModal.jsx` |
| `buyer_chatbot_opened` | Realtor opens the AI buyer intelligence chatbot for a lead. | `src/components/buyer/BuyerAIChatbot.jsx` |
| `buyer_chatbot_message_sent` | Realtor sends a message to the AI buyer chatbot. | `src/components/buyer/BuyerAIChatbot.jsx` |

**Pre-existing events kept intact:** `user_in_app` (page views), `auth_login`, `auth_login_started`, `share_link_copied`, `share_social`, `share_invite_sent`.

**Error tracking added to:** `AppErrorBoundary.jsx` (`componentDidCatch`) and `UploadPropertyModal.jsx` (listing publish failure) via `window.posthog.captureException`.

**Environment variables added to `.env.local`:** `VITE_POSTHOG_KEY`, `VITE_POSTHOG_HOST`, `VITE_POSTHOG_UI_HOST`.

## Next steps

We've built a dashboard and 5 insights for you to keep an eye on user behavior, based on the events we just instrumented:

- [Analytics basics (wizard) — Dashboard](https://us.posthog.com/project/526357/dashboard/1898779)
- [Registration funnel (wizard)](https://us.posthog.com/project/526357/insights/KhVe1sI0)
- [Listing publishing funnel (wizard)](https://us.posthog.com/project/526357/insights/OG6nPfcl)
- [Portal selection breakdown (wizard)](https://us.posthog.com/project/526357/insights/shKEf4sC)
- [Key listing events over time (wizard)](https://us.posthog.com/project/526357/insights/jRY7yYrv)
- [AI buyer chatbot engagement (wizard)](https://us.posthog.com/project/526357/insights/XDeaq5Q4)

## Verify before merging

- [ ] Run a full production build (the wizard only verified the files it touched) and fix any lint or type errors introduced by the generated code.
- [ ] Run the test suite — call sites that were rewritten or instrumented may need updated mocks or fixtures.
- [ ] Add `VITE_POSTHOG_KEY`, `VITE_POSTHOG_HOST`, and `VITE_POSTHOG_UI_HOST` to `.env.example` and any monorepo/bootstrap scripts so collaborators know what to set.
- [ ] Wire source-map upload (`posthog-cli sourcemap` or Vite's upload step) into CI so production stack traces de-minify in PostHog error tracking.
- [ ] Confirm the returning-visitor path also calls `identify` — the existing `AuthContext.jsx` handler calls `identifyUser` on each session auth check, which covers returning visitors; verify this fires correctly in production after the env var change.
- [ ] Stripe data sources were detected in this project. Run `npx @posthog/wizard warehouse` to connect them to PostHog's data warehouse for revenue analytics.

### Agent skill

We've left an agent skill folder in your project at `.claude/skills/integration-javascript_web/`. You can use this context for further agent development when using Claude Code. This will help ensure the model provides the most up-to-date approaches for integrating PostHog.
