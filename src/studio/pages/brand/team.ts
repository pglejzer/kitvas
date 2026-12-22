// The colours of the agents of a team, by their part from 1: around a part's elements on the canvas
// (`client/frame/edit/claude-marks.ts`) and at its name in the Chat tab. `tone` is a dot, a line or a
// bar, 3 to 1 or more on the studio's panels in both themes; `ground` lies under white words.

export const TEAM_TONES = [
  { tone: '#ea580c', ground: '#c2410c' },
  { tone: '#8b5cf6', ground: '#6d28d9' },
  { tone: '#0891b2', ground: '#0e7490' },
  { tone: '#db2777', ground: '#be185d' },
] as const;
