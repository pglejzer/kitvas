import { useState } from 'react';

export const SIZES = ['s', 'm'];

/** Holds an on and off state. */
export function useToggle(start) {
  const [on, setOn] = useState(Boolean(start));
  return [on, () => setOn(!on)];
}
