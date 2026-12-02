# JOC-24: bonus and equity review

Scope: JOC-24 with subtasks JOC-25 (forms), JOC-26 (model), JOC-27 (comparison).
This branch starts from main at 11336e3, not from an unapproved teammate branch.

## Automated verification

On the development Linux environment: `npm run check`, `npm test` (49 passing),
and `npm run build` pass. Tests cover independent records, zero versus unknown,
invalid bonus amounts, text limits, fixture compatibility, plain-text display,
unchanged base salary, controller resubmission, and page restoration clearing.
The pre-existing benefit test now locates its own list rather than the first list;
the salary test excludes compensation from the salary amount rather than the entire UI.

## Teammate acceptance checks

Run `npm start`, then open the localhost URL printed in the terminal.

- [ ] At 375px and 1280px, both offers' new fields have readable labels, visible
      keyboard focus, and no page-level horizontal overflow.
- [ ] Load fictional examples, Compare, and verify $120,000 / $135,000 base salaries
      remain unchanged by $10,000 / $15,000 bonuses and the supplied equity grants.
- [ ] Bonuses and equity appear in a separate section for the correct offer. No
      equity valuation, grant annualization, or total compensation is generated.
- [ ] Blank bonus displays Not provided; entering 0 displays $0.00. Unknown text
      fields display Not provided. Try a bonus with cents, e.g. 1250.50.
- [ ] Negative or invalid bonuses block Compare, preserve entered values, and show
      an error linked to the appropriate input. Correct the value and compare again.
- [ ] Change only Offer A's grant/vesting; Offer B and all unrelated fields stay intact.
- [ ] Enter a markup-like grant description; it displays literally, without execution.
- [ ] Refresh starts with empty fields. Offer details are absent from browser storage
      and outgoing network request payloads.
- [ ] Record reviewer, browser, device, date, and observed results in the PR.

Real-browser visual/assistive-technology verification is pending teammate review;
the available local Chromium wrapper points to a missing browser binary.

## Pending comparison PR #10

PR #10 changes the same comparison renderer and nearby form markup. Neither PR
requires merging the other to run independently. If #10 merges first, update this
branch against main and carry its five compensation fields into the aligned table.
If this PR merges first, #10 must retain the compensation section when resolving
its renderer changes. Run all tests after resolution and verify Edit/Reset includes
every compensation field via FIELD_NAMES. Do not close JOC-24 merely because a PR
exists: finish teammate review and merge/acceptance checks first.
