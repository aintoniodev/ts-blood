import { wrap, type Entry } from "@library/index";
export const entry: Entry<string> = wrap(buildNumber, "ok");
