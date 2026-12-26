---
name: design
description: Write or revise the design document for a milestone in this repo, before its issues exist. Use when asked to design a milestone or a larger feature.
argument-hint: "[milestone or feature]"
---

Design: $ARGUMENTS

1. Read `docs/CONSTITUTION.md`, `docs/PRODUCT.md`, `docs/DECISIONS.md`, earlier documents in `docs/design/` and the code the design touches. If a PR for this design is already open, continue it and address its comments.
2. Ask the human the questions whose answers change the design. Suggest an answer to each.
3. On a branch `docs/design-<name>`, write `docs/design/<name>.md`, short enough to review in 15 minutes. Leave out sections that don't apply:
   - **Outcome:** what the user can do afterwards, and what is out of scope
   - **User flows and screens:** steps and simple wireframes, phone first, naming the shadcn/ui components
   - **Data model:** tables, constraints and migrations
   - **API:** endpoints with example requests, responses and errors
   - **Security:** who may do what, and how it is enforced
   - **Alternatives:** what was considered and why it was rejected
   - **Risks and open questions**
4. For a new kind of screen, such as a large table, also make a mock-up with realistic invented data that the human can open in a browser at the widths that matter. Give them the link or path, and settle their comments before the design is merged. Don't commit the mock-up.
5. Check the data model and the API against "Later, not in the MVP" in `docs/PRODUCT.md`. If something there would force a breaking change, raise it with the human now, without designing the later feature.
6. Add new technical choices to `docs/DECISIONS.md` as `Proposed`.
7. Open a PR and stop. Write no application code and create no issues. The design is approved when the human merges it.
