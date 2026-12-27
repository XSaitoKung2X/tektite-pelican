import { light } from './glass/engine';
import { fixed, scrolling } from './glass/panes';
import { dressTerminal } from './glass/terminal';

const REACH = 160;
const OPENED = 'nova-opened';
let running;

/** The light opens once per visit, not again on every page that loads fresh, such as the console. */
function firstPage() {
    try {
        const first = !sessionStorage.getItem(OPENED);
        sessionStorage.setItem(OPENED, '1');
        return first;
    } catch {
        return false;
    }
}

/** Starts the light, or lets it run on: Livewire swaps the page but keeps the element with the canvases. */
function start() {
    const holder = document.getElementById('nova-glass');
    const look = document.getElementById('nova-look')?.dataset.look;
    const star = document.querySelector('.fi-simple-layout') ? [0.5, 0.2] : [0.6, 0.055];
    const key = look && holder ? look + star : undefined;
    if (running && running.key === key && running.holder === holder) return;

    running?.stop?.();
    running = undefined;
    if (!key) return;

    // A canvas whose drawing context was given up cannot get a new one, so every run brings its own.
    const back = document.createElement('canvas');
    const front = document.createElement('canvas');
    front.style.height = `calc(100dvh + ${REACH * 2}px)`;
    holder.replaceChildren(back, front);
    const stop = light(
        [
            { canvas: back, reach: 0, solid: true, panes: fixed },
            { canvas: front, reach: REACH, solid: false, panes: scrolling },
        ],
        document.documentElement,
        JSON.parse(look),
        star,
        firstPage()
    );
    // The plain surfaces in theme.css show until this is set, and where the browser cannot draw.
    holder.toggleAttribute('data-lit', Boolean(stop));
    if (!stop) holder.replaceChildren();
    running = { key, holder, stop };
}

dressTerminal();
start();
document.addEventListener('livewire:navigated', start);
