# Arena X Protection Rules

This project is an existing working project. Existing working functionality is more important than new features.

## Absolute Rules

- Do not modify working features unless absolutely necessary.
- Do not refactor existing logic if it already works.
- Do not rename existing files, functions, variables, or APIs.
- Do not change existing API contracts or request/response formats.
- Do not change existing database schema in a breaking way.
- Do not remove existing code.
- Do not restructure the project.
- Do not rewrite modules that are already working.
- Do not break plugin-to-website integration.
- Do not break Steam login.

## Allowed Changes

- Add new files.
- Extend existing features carefully.
- Patch bugs locally with minimal edits.
- Add new endpoints without changing old ones.
- Add new database fields without breaking existing fields.

## Safe Extension Strategy

1. Analyze existing code first.
2. Detect what is already implemented.
3. Reuse existing logic.
4. Extend carefully.
5. Add missing pieces only.

## If A Change Is Needed

- Prefer a wrapper or adapter.
- Keep backward compatibility.
- Preserve old request/response behavior.
- If there is a conflict, keep the old working code and adapt new features around it.

## Final Safety Check

Before finishing any change, confirm:

- Existing site UI still loads.
- Steam login flow is not changed unexpectedly.
- CS2 lobby creation still works.
- CS2 server agent integration still works.
- Skin/plugin sync path is not broken.
- Existing API endpoints still return their old shapes.
- No existing UI section was removed unexpectedly.

If any existing functionality breaks, immediately restore the original behavior and continue with the safe extension approach.
