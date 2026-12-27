/*
 * Pelican sets the console's colours in its page and offers no setting for them. Its script puts the
 * terminal at `window.Xterm`, so this waits for that and passes the theme's colours along. If a later
 * Pelican does it differently, nothing happens and the console keeps Pelican's own colours.
 */
interface Options {
    fontFamily?: string;
    theme?: Record<string, string>;
}
interface Terminal {
    options: Options;
}
interface Xterm {
    Terminal: new (options: Options) => Terminal;
}

const FONT = "'JetBrains Mono', monospace";

const colours = (light: string) => ({
    background: 'rgba(0, 0, 0, 0)',
    foreground: '#ccd0d6',
    selectionBackground: `${light}55`,
    black: '#2a2d34',
    red: '#ff9d92',
    green: '#93d9a8',
    yellow: '#e8c77a',
    blue: '#8fb8f0',
    magenta: '#d9a6e8',
    cyan: '#8fdbe0',
    white: '#ccd0d6',
    brightBlack: '#8e9199',
    brightRed: '#ffb8b0',
    brightGreen: '#b4e8c4',
    brightYellow: '#f3dba2',
    brightBlue: '#b3d0f8',
    brightMagenta: '#e8c5f2',
    brightCyan: '#b5ebee',
    brightWhite: '#ffffff',
});

function dress(xterm: Xterm): Xterm {
    const Plain = xterm.Terminal;

    return {
        ...xterm,
        Terminal: class extends Plain {
            constructor(options: Options) {
                const light = getComputedStyle(document.documentElement).getPropertyValue('--nova-light').trim();
                super({ ...options, theme: { ...options.theme, ...colours(light) } });

                // Someone who picked a font in their profile keeps it. The terminal measures its font when
                // that is set, so ours goes in once it is loaded; the page fits the terminal on "resize".
                if (options.fontFamily?.startsWith('monospace')) {
                    document.fonts.load("1em 'JetBrains Mono'").then(() => {
                        this.options.fontFamily = FONT;
                        dispatchEvent(new Event('resize'));
                    });
                }
            }
        },
    };
}

export function dressTerminal() {
    const page = window as unknown as { Xterm?: Xterm };
    let current = page.Xterm && dress(page.Xterm);
    Object.defineProperty(page, 'Xterm', {
        configurable: true,
        get: () => current,
        set: (xterm: Xterm) => (current = dress(xterm)),
    });
}
