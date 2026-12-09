import { useState } from "react";

// The time when the component mounted. Reading Date.now() directly during
// render is impure (it changes between renders), so relative labels such as
// "due in 3d" read this stable value instead.
export function useNow(): number {
  const [now] = useState(() => Date.now());
  return now;
}
