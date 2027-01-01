import { useLayoutEffect } from "react";

/** Set on <html>, not a wrapper, so dialogs rendered into <body> match too. */
export default function useAdminTypography() {
  useLayoutEffect(() => {
    const { classList } = document.documentElement;
    classList.add("admin-ui");
    return () => classList.remove("admin-ui");
  }, []);
}
