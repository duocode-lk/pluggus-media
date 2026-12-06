/** A page's code file is gone: the site was updated while this tab was open. */
export const isStaleBuild = (e: unknown) =>
  e instanceof Error &&
  /dynamically imported module|Importing a module script failed|error loading dynamically imported/i.test(
    e.message,
  );
