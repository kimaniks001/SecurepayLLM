# BR3 L1 visual preservation review

The candidate stacks on C3.2 `878a22cebe19575c97b8832e1fe71cba48d0a16a` from [draft PR #371](https://github.com/kimaniks001/SecurepayLLM/pull/371). The comparison source is `ea20d359ef423effc55eff76d0079abcd1b82cb2`. The common ancestor remains `dfdc6bf4eaa31e96c15c330e71cb6c91ba1e8dfa`. The branch changes neither history. The existing Workspace artwork, palette and typography remain in the candidate. Shared brand `1.0.0-br1.2` remains the programme reference.

The original Workspace must still be recognisable. On mobile My Work, only the backdrop layout changes to give the conversation a bounded scroll area above the composer. At narrow widths the panel navigation already offers the Agreement action. The desktop layout retains the tool rail and dock. The original controller and its attachments and draft state continue to own Work. Native modality makes the background inert. Dismissal and focus restoration are separate from the existing AuthGateway and session authority.

## Store regression register

The six historical cases below retain their original test names and assertions. Earlier outcomes and identifiers are pinned in the [C3.2 regression record](https://github.com/kimaniks001/MasterOak/blob/4ed602cf64f73399b9634ffe435c5eb0a751e2c3/reports/P1/Agent-C3.2-Living/regressions.md).

| Case | Candidate result | Remaining review |
| --- | --- | --- |
| 04 · Find versus My Store | **PASS.** Find focuses search. Signed-out My Store enters the existing sign-in gate. The original assertion passes. | Verify actual Store management authority in protected staging. |
| 06 · Quick Preview before full detail | **PASS.** The offer opens the quick preview, the separate full-detail action remains, and Open Store goes to the trader. The accessible card name matches its actual destination. The original assertion passes. | Founder reviews customer-facing wording. |
| 11 · Contextual discovery preserves the need | **PENDING WORDING.** The contextual label and caller remain in the canonical route. The original assertion still expects “Opening an offer does not buy, agree or move money”. The candidate uses a common browse/save disclosure. | Approve the exact sentence. Authenticated private origin-to-Store and return remain **BLOCKED** in this offline review. |
| 12 · Direct search begins with the need | **PASS.** The search field precedes the secondary Store choices and connections. A local read fixture exercised the real query and result UI. The original assertion passes. | Preview exact copy and placement. |
| 13 · Non-commitment visible during discovery | **PENDING WORDING.** The browse/save disclosure is visible before Store choices, in the compact tool, and supported by the fuller review disclosure. The historical literal still fails. | Approve the exact disclosure. |
| 33 · Store selection and checkout boundary | **PASS.** “Saved for later” is candidate display wording. A read-only browser run verified the selection made zero API requests. The full static guard passes. Existing selection state, source contracts, scoped permissions and the KS001 handoff remain in place. | Approve the customer-facing wording. Connected authority remains held. |

The full retained inventory can still report additional source-copy mismatches in Day 7–9 and P0 for the superseded Store headline and action labels. The existing assertions remain intact. Browser checks cover the actual current UI without granting commercial authority.

## Review instructions

Run `npm run typecheck`, `npm run lint`, `npm run build` and `node --test tests/*.test.mjs`. Use the official Bolt Pass 11 tag and the prior historical test objects when running from a shallow checkout.

Use `testing/br3-l1-browser.mjs` for the focused local Chromium check. Serve the compiled offline build at the Workspace loopback origin with the API URL unset and the existing explicit Store review build flags. Serve a separate build configured to the Store loopback origin to exercise only the anonymous browser-intercepted GET fixtures. The script refuses non-loopback origins, rejects live or privileged requests, and records exact composer rectangles and keyboard focus outcomes. Keyboard-sized viewports reproduce layout pressure from a receding visible area in Chromium. Independent iOS and Android virtual-keyboard testing and all connected staging requirements remain outstanding.
