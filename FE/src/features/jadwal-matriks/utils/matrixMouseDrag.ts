interface DragActions {
  start: (preview: HTMLDivElement) => void;
  hover: (target: Element | null, x: number, y: number) => void;
  drop: (target: Element | null, y: number) => void;
  end: () => void;
}

function createPreview(source: HTMLDivElement, width: number, height: number) {
  // Copy the card once. Moving this snapshot never re-renders the matrix.
  const preview = source.cloneNode(true) as HTMLDivElement;
  preview.classList.remove(
    'ds-course-card--dimmed',
    'ds-course-card--highlight',
  );
  preview.classList.add('mx-drag-preview');
  preview.removeAttribute('draggable');
  preview.style.width = `${width}px`;
  preview.style.height = `${height}px`;
  preview.setAttribute('aria-hidden', 'true');
  document.body.append(preview);
  return preview;
}

// Pixels per second. Leave a neutral area even on narrow screens.
function edgeSpeed(point: number, start: number, end: number) {
  const zone = Math.min(64, (end - start) / 4);
  if (zone <= 0) return 0;
  const distance = Math.min(point - start, end - point);
  if (distance >= zone) return 0;
  const direction = point < (start + end) / 2 ? -1 : 1;
  return direction * (100 + 1050 * (1 - Math.max(0, distance) / zone) ** 2);
}

function gridAt(target: Element | null, x: number, y: number) {
  const selector = '.mx-page .ds-matrix-scroll';
  const grid = target?.closest<HTMLElement>(selector);
  if (grid) return grid;
  // Keep moving if the pointer overshoots into the page gutter.
  for (const area of document.querySelectorAll<HTMLElement>(selector)) {
    const rect = area.getBoundingClientRect();
    if (
      x >= rect.left - 48 &&
      x <= rect.right + 48 &&
      y >= rect.top - 12 &&
      y <= rect.bottom + 12
    ) {
      return area;
    }
  }
  return null;
}

function scrollAtEdge(
  grid: HTMLElement | null,
  x: number,
  y: number,
  seconds: number,
) {
  let moved = false;
  if (grid) {
    const rect = grid.getBoundingClientRect();
    const left = grid.scrollLeft;
    const top = grid.scrollTop;
    const dx = edgeSpeed(
      x,
      Math.max(0, rect.left),
      Math.min(window.innerWidth, rect.left + grid.clientWidth),
    );
    // If the bottom is still off screen, reveal it before scrolling the rows.
    const dy = edgeSpeed(y, rect.top, rect.top + grid.clientHeight);
    if (dx || dy) grid.scrollBy(dx * seconds, dy * seconds);
    moved = grid.scrollLeft !== left || grid.scrollTop !== top;
    if (grid.scrollTop !== top) return true;
  }

  // Reach a grid below the fold, or return to the parking panel.
  const pageSpeed = edgeSpeed(y, 0, window.innerHeight);
  const oldY = window.scrollY;
  if (pageSpeed) window.scrollBy(0, pageSpeed * seconds);
  return moved || window.scrollY !== oldY;
}

// Native HTML drag can suppress wheel events. Track a primary mouse drag
// separately so scrolling and hit testing work even with a stationary cursor.
export function trackMatrixMouseDrag(
  down: MouseEvent,
  source: HTMLDivElement,
  actions: DragActions,
) {
  const controller = new AbortController();
  const { signal } = controller;
  let x = down.clientX;
  let y = down.clientY;
  let preview: HTMLDivElement | undefined;
  const rect = source.getBoundingClientRect();
  const grabX = x - rect.left;
  const grabY = y - rect.top;
  let frame = 0;
  let previousTime = 0;

  function positionPreview(card: HTMLDivElement) {
    const left = Math.max(
      0,
      Math.min(x - grabX, window.innerWidth - rect.width),
    );
    const top = Math.max(
      0,
      Math.min(y - grabY, window.innerHeight - rect.height),
    );
    card.classList.toggle('mx-drag-preview--label-below', top < 36);
    card.style.transform = `translate3d(${left}px, ${top}px, 0)`;
  }

  function update(time: number) {
    frame = 0;
    if (!preview) return;
    const seconds = Math.min((time - previousTime) / 1000, 0.032);
    previousTime = time;
    const target = document.elementFromPoint(x, y);
    const moved = scrollAtEdge(gridAt(target, x, y), x, y, seconds);
    positionPreview(preview);
    actions.hover(moved ? document.elementFromPoint(x, y) : target, x, y);
    if (moved) schedule();
  }

  function schedule() {
    if (!frame && preview) frame = requestAnimationFrame(update);
  }

  function wheel(event: WheelEvent) {
    if (!preview || event.ctrlKey || !event.shiftKey) return;
    const grid = gridAt(document.elementFromPoint(x, y), x, y);
    if (!grid) return;
    event.preventDefault();
    const unit =
      event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? grid.clientWidth : 1;
    grid.scrollLeft += (event.deltaX || event.deltaY) * unit;
    schedule();
  }

  function move(event: MouseEvent) {
    if (!(event.buttons & 1)) return cancel();
    x = event.clientX;
    y = event.clientY;
    if (!preview) {
      if (Math.hypot(x - down.clientX, y - down.clientY) < 5) return;
      // The rendered row span reflects this segment's SKS, including split courses.
      preview = createPreview(source, rect.width, rect.height);
      positionPreview(preview);
      actions.start(preview);
    }
    schedule();
  }

  function cancel() {
    controller.abort();
    cancelAnimationFrame(frame);
    preview?.remove();
    actions.end();
  }

  function release(event: MouseEvent) {
    if (event.button !== 0) return;
    const dragging = Boolean(preview);
    cancel();
    if (!dragging) return;
    // A release on the source card must not also open its detail dialog.
    const blockClick = (click: MouseEvent) => {
      click.preventDefault();
      click.stopPropagation();
    };
    window.addEventListener('click', blockClick, { capture: true, once: true });
    window.setTimeout(
      () => window.removeEventListener('click', blockClick, true),
      0,
    );
    actions.drop(
      document.elementFromPoint(event.clientX, event.clientY),
      event.clientY,
    );
  }

  window.addEventListener('mousemove', move, { signal });
  window.addEventListener('mouseup', release, { signal });
  window.addEventListener('mouseleave', cancel, { signal });
  window.addEventListener('blur', cancel, { signal });
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape') cancel();
    },
    { signal },
  );
  window.addEventListener('wheel', wheel, { passive: false, signal });
  window.addEventListener('scroll', schedule, {
    capture: true,
    passive: true,
    signal,
  });
  return cancel;
}
