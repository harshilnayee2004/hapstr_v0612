# Reference copies only — not bundled on deploy

Base44 functions cannot import from parent directories. When editing classic workspace helpers,
update the copies in each function folder:

- `classicworkspace/listComments/`
- `classicworkspace/createComment/`
- `classicworkspace/acceptInvite/`
- `classicworkspace/onBuyerLeadCreate/`
- `classicworkspace/onClassicWorkspaceInviteCreate/`

Each folder needs `classicWorkspaceAccess.ts` and (where used) `automationPayload.ts` beside `entry.ts`.
