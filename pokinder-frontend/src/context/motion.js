import { LazyMotion, MotionConfig } from "motion/react";

// NOTE: Animations are loaded after the application, which is displayed without waiting for them.
const loadFeatures = () => import("./motionFeatures").then((module) => module.default);

/**
 * Provide the animations to the components of "motion/react-m", which don't include them to stay small.
 */
export const MotionProvider = ({ children }) => {
  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
};
