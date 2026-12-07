import './layout.css';

/** Fixed bar in a top corner of the screen, created on first use. */
export function topBar(side: 'left' | 'right'): HTMLDivElement {
  const id = `top-${side}`;
  let bar = document.getElementById(id) as HTMLDivElement | null;
  if (!bar) {
    bar = document.createElement('div');
    bar.id = id;
    bar.className = 'top-bar';
    document.body.append(bar);
  }
  return bar;
}
