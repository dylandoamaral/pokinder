// NOTE: A separate file, otherwise importing "motion/react" asynchronously keeps all of it in the bundle.
// It has no layout nor drag animation, replace it by `domMax` to use them.
export { domAnimation as default } from "motion/react";
