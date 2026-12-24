// The threads of the Share window as strings: the pointer catches one, pulls it and lets it go.

/** All in px: between a thread's points, the reach of a catch, the longest pull, the bend's spread. */
const STEP = 5;
const NEAR = 6;
const SLACK = 26;
const WIDTH = 46;
/** How long a thread swings after it is let go, in ms. */
const SWING = 1500;

type Point = { x: number; y: number };

type Thread = {
  line: SVGPathElement;
  light: SVGPathElement;
  /** Its `d` as the page drew it. */
  own: string;
  points: Point[];
  /** The point the pull is at, by its place in `points`. */
  at: number;
  pull: Point;
  /** `held`, the time it was let go while it swings, or `rest`. */
  state: 'held' | 'rest' | number;
};

function pointsOf(line: SVGPathElement): Point[] {
  const count = Math.floor(line.getTotalLength() / STEP);
  return Array.from({ length: count + 1 }, (_, index) => line.getPointAtLength(index * STEP));
}

function nearest(points: Point[], to: Point): { at: number; pull: Point; far: number } {
  let best = { at: 0, pull: { x: 0, y: 0 }, far: Number.POSITIVE_INFINITY };
  for (const [at, point] of points.entries()) {
    const pull = { x: to.x - point.x, y: to.y - point.y };
    const far = Math.hypot(pull.x, pull.y);
    if (far < best.far) best = { at, pull, far };
  }
  return best;
}

/** The line bent by `share` of its pull, most at the held point. */
function bent({ points, at, pull }: Thread, share: number): string {
  return points
    .map((point, index) => {
      const weight = share * Math.exp(-((((index - at) * STEP) / WIDTH) ** 2));
      const x = (point.x + pull.x * weight).toFixed(1);
      const y = (point.y + pull.y * weight).toFixed(1);
      return `${index === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');
}

function write(thread: Thread, d: string): void {
  thread.line.setAttribute('d', d);
  thread.light.setAttribute('d', d);
}

/** Lets the pointer over `stage` play its threads; nothing under reduced motion. */
export function playThreads(stage: HTMLElement): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const drawing = stage.querySelector<SVGSVGElement>('svg.share-threads');
  if (!drawing) return;
  let threads: Thread[] | undefined;
  let last: Point | undefined;
  let asked = false;

  const read = (): Thread[] =>
    [...drawing.querySelectorAll('g')].flatMap((group): Thread[] => {
      const line = group.querySelector<SVGPathElement>('.share-thread');
      const light = group.querySelector<SVGPathElement>('.share-light');
      if (!line || !light) return [];
      const own = line.getAttribute('d') ?? '';
      const points = pointsOf(line);
      return [{ line, light, own, points, at: 0, pull: { x: 0, y: 0 }, state: 'rest' }];
    });

  const draw = (time: number): void => {
    asked = false;
    for (const thread of threads ?? []) {
      if (thread.state === 'rest') continue;
      if (thread.state === 'held') {
        write(thread, bent(thread, 1));
        continue;
      }
      const ms = time - thread.state;
      if (ms < SWING) {
        write(thread, bent(thread, Math.exp(-ms / 260) * Math.cos(ms / 40)));
        ask();
      } else {
        write(thread, thread.own);
        thread.state = 'rest';
      }
    }
  };

  const ask = (): void => {
    if (asked) return;
    asked = true;
    requestAnimationFrame(draw);
  };

  const touch = (to: Point, time: number): void => {
    for (const thread of threads ?? []) {
      const { at, pull, far } = nearest(thread.points, to);
      if (thread.state === 'held') {
        if (far > SLACK) thread.state = time;
        else Object.assign(thread, { at, pull });
      } else if (far <= NEAR) {
        Object.assign(thread, { at, pull, state: 'held' });
        thread.light.animate(
          [{ strokeDashoffset: -at / thread.points.length }, { strokeDashoffset: -1.1 }],
          { duration: 900, easing: 'ease-out' },
        );
      }
    }
  };

  stage.addEventListener('pointermove', (event) => {
    threads ??= read();
    const box = drawing.getBoundingClientRect();
    const here = { x: event.clientX - box.left, y: event.clientY - box.top };
    const from = last ?? here;
    last = here;
    // A quick stroke jumps over threads between two events: every step of its way is tried.
    const steps = Math.max(1, Math.ceil(Math.hypot(here.x - from.x, here.y - from.y) / NEAR));
    for (let step = 1; step <= steps; step += 1) {
      const share = step / steps;
      const x = from.x + (here.x - from.x) * share;
      const y = from.y + (here.y - from.y) * share;
      touch({ x, y }, event.timeStamp);
    }
    ask();
  });
  stage.addEventListener('pointerleave', (event) => {
    last = undefined;
    for (const thread of threads ?? []) {
      if (thread.state === 'held') thread.state = event.timeStamp;
    }
    ask();
  });
}
