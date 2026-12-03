# DISAS Team Testing Plan

**Test window:** Monday, December 7–Friday, December 18, 2026  
**Purpose:** Confirm the core DISAS sign-in, data, permissions, and request workflows with the team, record defects, and agree what is ready for release.

## 1. Test goals

- Confirm team members can request and use a magic sign-in link.
- Confirm consultant, manager, and admin permissions match their roles.
- Confirm core records save to Neon and remain correct after reload/sign-out/sign-in.
- Exercise leave, operational requests, ISR tickets, workstreams, dependencies, capacity, and alignment.
- Find and prioritize defects before wider rollout.

## 2. Readiness gate — complete before Monday

The app currently uses the Neon `production` branch. **Do not use production data for team testing.** Create a separate Neon test branch and point a test/local app environment at it.

- [ ] Configure and verify `dd.africa` as a sending domain in Resend; add the exact DNS records Resend provides. Preserve the existing Google mail records.
- [ ] Confirm `EMAIL_FROM` uses the verified sending domain.
- [ ] Send a magic link to a team tester with an `@dd.africa` address; confirm inbox delivery, link opens the test app, and sign-in completes.
- [ ] Confirm sign-out works and a used/expired link cannot create a session.
- [ ] Create or identify separate test accounts: one admin, one manager, and two consultants. Do not share accounts across roles.
- [ ] Apply migrations to the test database and run `npm run db:check` against that environment.
- [ ] Build and start the exact app version the team will test; record its URL and commit/version.
- [ ] Prepare disposable test records and agree who can reset them.

**If the gate fails:** mark sign-in as a release blocker. Do not bypass authentication or switch the app to the production database. Use the session to review test cases and fix setup; begin authenticated testing once the gate passes.

## 3. Roles and test data

| Test identity | Use it to verify |
|---|---|
| Admin | User/role administration, broad views, second-stage approvals, ISR management |
| Manager | Team views, first-stage approvals, workstream and request management |
| Consultant A | Own profile, assigned work, leave, operational requests, ISR requests |
| Consultant B | Cross-user privacy checks and independent test requests |

Use fictional names, budgets, and work descriptions. Do not put confidential client information, passwords, API keys, session cookies, or magic links in screenshots or bug reports.

## 4. Two-week schedule

| Date | Focus | Main checks and evidence |
|---|---|---|
| **Mon, Dec 7 — Kickoff and access** | Readiness gate and basic navigation | Complete the gate; each role signs in, lands on the expected page, refreshes without losing its session, signs out, and cannot view a protected page after sign-out. Record any access or email issue first. |
| **Tue, Dec 8 — Consultant profile and privacy** | Profile and consultant directory | Consultant updates their own profile and sees changes after reload. Consultant A cannot edit Consultant B’s profile or view unassigned/private records. Manager/admin directory access matches permissions. |
| **Wed, Dec 9 — Out of Office** | Leave request lifecycle | Consultant submits, views, and corrects an “adjustment requested” request. Manager approves to HR/admin review or declines with a note. Admin completes or declines the second stage. Verify status, notes, dates, balances, and that an approver cannot approve their own request. |
| **Thu, Dec 10 — Operational requests** | Procurement, travel, field activity, logistics | Consultant creates each relevant request with purpose and estimate. Manager approves/declines the lead stage; admin approves/declines finance. Verify state transitions, notes, ownership, and that users cannot review their own request or skip a stage. |
| **Fri, Dec 11 — ISR / internal service requests** | Ticket creation and handling | Consultant opens a ticket and sees only permitted tickets. Manager/admin assign it and move it through open, in progress, resolved, and closed. Verify invalid assignees and unauthorized updates are rejected. |
| **Mon, Dec 14 — Workstreams and activities** | Outputs and supporting staff | Manager/admin create or update a workstream, assign staff, and add/update activities. Assigned consultant updates only allowed activity status. Check data remains correct after reload and inaccessible workstreams stay hidden. |
| **Tue, Dec 15 — Dependencies and alignment** | Cross-workstream data | Create/read/update a dependency and alignment record with valid data. Check dashboard/dependency views reflect saved changes; invalid IDs and unauthorized edits are rejected. |
| **Wed, Dec 16 — Capacity and dashboards** | Capacity allocations and role-based views | Create/update an allocation and compare displayed totals/flags with the saved records. Confirm consultants see their own permitted view and managers/admins see only their authorized dashboard views. |
| **Thu, Dec 17 — Admin, validation, and exploratory testing** | User management and edge cases | Admin creates/updates users and roles. Verify last-admin protections, self-delete protection, invalid inputs, duplicate submissions, stale sessions, and responsive use in the team’s main browsers/devices. Try double-submitting approval actions and confirm a request cannot be approved twice. |
| **Fri, Dec 18 — Regression and sign-off** | Re-test fixes and decide readiness | Re-run failed and high-priority cases, check records in the UI after a fresh sign-in, review unresolved defects, and record go/no-go with owners and follow-up dates. |

## 5. Core acceptance checks

- **Magic link:** the message arrives from the verified sender, opens the correct app, creates a session for the intended account, and cannot be reused after expiry/use.
- **Authorization:** unauthenticated requests are rejected; each role can perform only its permitted actions; users cannot read or change another consultant’s private data.
- **Persistence:** successful create/update/approval actions remain after refresh and a new sign-in; rejected actions do not silently change data.
- **Workflow integrity:** approvals follow the intended order, store the correct actor and note, and reject stale or repeated decisions.
- **Validation:** invalid IDs, missing required values, invalid status transitions, and nonexistent assignees return a clear error without corrupting records.
- **Usability:** loading, empty, success, and error states are understandable; no test secrets or magic links appear in the UI or reports.

## 6. Defect reporting and triage

For every issue, record: **ID, date, tester/role, page or API, steps, expected result, actual result, severity, screenshot with private details removed, owner, status, and retest result.**

Severity:

- **P0 — Blocker:** sign-in unavailable, data loss/corruption, or a user can access another role’s/private data. Stop affected testing and notify the owner immediately.
- **P1 — High:** a core workflow cannot be completed or saved, with no safe workaround.
- **P2 — Medium:** a non-core feature is broken or confusing, but a safe workaround exists.
- **P3 — Low:** cosmetic or minor usability issue.

Triage issues at the end of each test day. Re-test a fix using the same role and steps that found the issue, then run a quick regression on the affected workflow.

## 7. Known scope and gaps

- The active consultant workspace still contains a sample profile and static recent-activity entries. Treat those as known data gaps; verify the connected flows around them and capture expected live-data behavior separately.
- Cloudflare R2 uploads and Google Calendar flows are future integrations and are **out of scope** for this two-week pass unless the project scope changes.
- A passing production build confirms compilation, not end-to-end behavior; use the acceptance checks above for release readiness.

## 8. Exit criteria

The team can recommend release when:

- The readiness gate passes, including a received and successfully used magic link.
- All critical role and privacy checks pass.
- Leave, operational-request, and ISR workflows complete and persist correctly.
- No open P0 or P1 defects remain.
- P2/P3 defects have an owner and agreed follow-up date.
- The admin/test lead records the decision, tested version, test database branch, and any accepted limitations.

## 9. Daily result log

| Date | Planned focus | Pass / fail / blocked | P0/P1 count | Main issue IDs | Owner / next action |
|---|---|---|---:|---|---|
| Dec 7 | Access and sign-in | | | | |
| Dec 8 | Profile and privacy | | | | |
| Dec 9 | Out of Office | | | | |
| Dec 10 | Operational requests | | | | |
| Dec 11 | ISR | | | | |
| Dec 14 | Workstreams and activities | | | | |
| Dec 15 | Dependencies and alignment | | | | |
| Dec 16 | Capacity and dashboards | | | | |
| Dec 17 | Admin and exploratory | | | | |
| Dec 18 | Regression and sign-off | | | | |
