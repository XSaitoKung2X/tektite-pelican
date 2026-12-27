import { isCalm } from './panes';
import { BLUR, COPY, PANE, SCENE, VERTEX } from './shaders';

export type Motif = 'nova' | 'folds' | 'calm';

/** The settings an administrator chose; the numbers go from 0 to 100. */
export interface Look {
    light: string;
    motif: Motif;
    frost: number;
    bend: number;
    tint: number;
    glow: number;
    motion: boolean;
}

/** What one canvas draws. */
export interface Layer {
    canvas: HTMLCanvasElement;
    /** Extra height above and below the window, so a fast scroll shows no gap before the next frame. */
    reach: number;
    /** Draws the light itself; without it the canvas is clear between its panes. */
    solid: boolean;
    panes: () => Iterable<HTMLElement>;
}

/** Where the light sits, as a share of the window's width and height. */
export type Star = readonly [x: number, y: number];

/** Room around the picture for the shift that follows the pointer. */
const PAD = 48;
const SHADOW = 72;
const MAX_PIXELS = 5_000_000;
const MOTIFS: readonly Motif[] = ['nova', 'folds', 'calm'];

interface Program {
    program: WebGLProgram;
    at: Record<string, WebGLUniformLocation | null>;
}

interface Target {
    texture: WebGLTexture;
    buffer: WebGLFramebuffer;
    width: number;
    height: number;
}

type Rgb = [number, number, number];

const rgb = (hex: string): Rgb =>
    [1, 3, 5].map((start) => (Number.parseInt(hex.slice(start, start + 2), 16) || 0) / 255) as Rgb;

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** One canvas with its own picture of the light and the panes in front of it. */
class Sheet {
    private readonly gl: WebGL2RenderingContext;
    private programs!: Record<'scene' | 'blur' | 'copy' | 'pane', Program>;
    private targets: Target[] = [];
    private width = 0;
    private height = 0;
    private dpr = 1;
    private radii = new WeakMap<HTMLElement, number>();
    private drawn = '';
    stale = true;

    constructor(private readonly layer: Layer) {
        // Without a graphics card the glass would cost more than it is worth, so the plain surfaces stay.
        const gl = layer.canvas.getContext('webgl2', { antialias: false, failIfMajorPerformanceCaveat: true });
        if (!gl) throw new Error('WebGL 2 is not available');
        this.gl = gl;
        this.setup();
    }

    setup() {
        const { gl } = this;
        this.programs = {
            scene: this.compile(SCENE),
            blur: this.compile(BLUR),
            copy: this.compile(COPY),
            pane: this.compile(PANE),
        };
        gl.bindVertexArray(gl.createVertexArray());
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        this.targets = [];
        this.width = 0;
    }

    /** Follows the window's size; true when the canvas changed. */
    fit(width: number, height: number) {
        const { gl, layer } = this;
        const full = height + layer.reach * 2;
        const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (width * full)));
        if (width === this.width && full === this.height && dpr === this.dpr) return false;

        this.width = width;
        this.height = full;
        this.dpr = dpr;
        this.radii = new WeakMap();
        layer.canvas.width = Math.round(width * dpr);
        layer.canvas.height = Math.round(full * dpr);
        for (const { texture, buffer } of this.targets) {
            gl.deleteTexture(texture);
            gl.deleteFramebuffer(buffer);
        }
        const [near, wide] = dpr > 1.2 ? [2, 8] : [1, 4];
        this.targets = [this.target(1, true), this.target(near), this.target(near), this.target(wide), this.target(wide)];
        this.stale = true;
        return true;
    }

    /** Panes in view, as numbers to compare and to draw: x, y, width, height, radius, calm. */
    measure() {
        const { reach } = this.layer;
        const found: number[] = [];
        for (const pane of this.layer.panes()) {
            const box = pane.getBoundingClientRect();
            if (!box.width || !box.height || box.bottom < -reach - SHADOW || box.top > this.height - reach + SHADOW) continue;
            let radius = this.radii.get(pane);
            if (radius === undefined) {
                radius = Number.parseFloat(getComputedStyle(pane).borderTopLeftRadius) || 0;
                this.radii.set(pane, radius);
            }
            found.push(box.left, box.top + reach, box.width, box.height, radius, isCalm(pane) ? 1 : 0);
        }
        return found;
    }

    changed(panes: number[]) {
        return this.stale || panes.join() !== this.drawn;
    }

    draw(panes: number[], look: Look, star: Star, grow: number, shift: readonly [number, number]) {
        const { gl } = this;
        if (!this.targets.length || gl.isContextLost()) return;
        if (this.stale) this.drawScene(look, star, grow);
        this.stale = false;
        this.drawn = panes.join();

        const [scene, , soft, , deep] = this.targets;
        [scene, soft, deep].forEach(({ texture }, unit) => this.bind(unit, texture));
        const common = (at: Program['at']) => {
            gl.uniform2f(at.res, this.width, this.height);
            gl.uniform2f(at.scene, this.width + PAD * 2, this.height + PAD * 2);
            gl.uniform2f(at.shift, PAD + shift[0], PAD + shift[1]);
            gl.uniform1f(at.dpr, this.dpr);
        };

        if (this.layer.solid) {
            common(this.use('copy'));
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        } else {
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
        }

        const at = this.use('pane');
        common(at);
        gl.uniform1i(at.sharp, 0);
        gl.uniform1i(at.soft, 1);
        gl.uniform1i(at.deep, 2);
        gl.uniform1f(at.bend, look.bend / 100);
        gl.enable(gl.BLEND);
        gl.enable(gl.SCISSOR_TEST);
        // Every shadow first, so none falls on a neighbouring pane.
        for (const part of [0, 1]) {
            gl.uniform1i(at.part, part);
            for (let i = 0; i < panes.length; i += 6) {
                const [x, y, width, height, radius, calm] = panes.slice(i, i + 6);
                const room = part === 0 ? SHADOW : 1;
                gl.scissor(
                    Math.floor((x - room) * this.dpr),
                    Math.floor((this.height - y - height - room) * this.dpr),
                    Math.ceil((width + room * 2) * this.dpr) + 1,
                    Math.ceil((height + room * 2) * this.dpr) + 1
                );
                gl.uniform4f(at.box, x, y, width, height);
                gl.uniform1f(at.radius, radius);
                // Behind tables and long text the glass is darker and softer.
                gl.uniform1f(at.frost, calm ? Math.max(0.8, look.frost / 100) : look.frost / 100);
                gl.uniform1f(at.tint, calm ? Math.max(0.85, look.tint / 100) : look.tint / 100);
                gl.drawArrays(gl.TRIANGLES, 0, 3);
            }
        }
        gl.disable(gl.SCISSOR_TEST);
        gl.disable(gl.BLEND);
    }

    dispose() {
        this.gl.getExtension('WEBGL_lose_context')?.loseContext();
    }

    private drawScene(look: Look, star: Star, grow: number) {
        const { gl, layer } = this;
        const [scene, softA, soft, deepA, deep] = this.targets;
        const at = this.use('scene', scene);
        gl.uniform2f(at.star, PAD + this.width * star[0], PAD + layer.reach + (this.height - layer.reach * 2) * star[1]);
        gl.uniform3f(at.acc, ...rgb(look.light));
        gl.uniform1f(at.dpr, this.dpr);
        gl.uniform1f(at.size, Math.min(Math.max(this.width, 620), 1500) * 0.62);
        gl.uniform1f(at.grow, 1 - (1 - grow) ** 3);
        gl.uniform1f(at.glow, look.glow / 50);
        gl.uniform1i(at.motif, MOTIFS.indexOf(look.motif));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        this.bind(0, scene.texture);
        gl.generateMipmap(gl.TEXTURE_2D);
        const fine = this.dpr > 1.2;
        this.blur(scene, softA, soft, fine ? 3.2 : 3.2 * this.dpr);
        this.blur(scene, deepA, deep, fine ? 3.6 : 3.6 * this.dpr);
    }

    private blur(from: Target, across: Target, down: Target, sigma: number) {
        const { gl } = this;
        let source = from;
        let lod = Math.log2(from.width / across.width);
        for (const [target, x, y] of [
            [across, 1, 0],
            [down, 0, 1],
        ] as const) {
            const at = this.use('blur', target);
            this.bind(0, source.texture);
            gl.uniform1i(at.source, 0);
            gl.uniform2f(at.size, target.width, target.height);
            gl.uniform2f(at.dir, x, y);
            gl.uniform1f(at.sigma, sigma);
            gl.uniform1f(at.lod, lod);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            source = target;
            lod = 0;
        }
    }

    private compile(source: string): Program {
        const { gl } = this;
        const program = gl.createProgram();
        for (const [type, code] of [
            [gl.VERTEX_SHADER, VERTEX],
            [gl.FRAGMENT_SHADER, source],
        ] as const) {
            const shader = gl.createShader(type);
            if (!shader) throw new Error('No shader');
            gl.shaderSource(shader, code);
            gl.compileShader(shader);
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader');
            gl.attachShader(program, shader);
        }
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'Program');
        const at: Program['at'] = {};
        for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
            const name = gl.getActiveUniform(program, i)?.name;
            if (name) at[name] = gl.getUniformLocation(program, name);
        }
        return { program, at };
    }

    private target(divide: number, mipmaps = false): Target {
        const { gl } = this;
        const width = Math.ceil(((this.width + PAD * 2) * this.dpr) / divide);
        const height = Math.ceil(((this.height + PAD * 2) * this.dpr) / divide);
        const texture = gl.createTexture();
        const buffer = gl.createFramebuffer();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        return { texture, buffer, width, height };
    }

    private use(name: keyof Sheet['programs'], target?: Target) {
        const { gl } = this;
        const { program, at } = this.programs[name];
        gl.useProgram(program);
        gl.bindFramebuffer(gl.FRAMEBUFFER, target?.buffer ?? null);
        gl.viewport(0, 0, target?.width ?? this.layer.canvas.width, target?.height ?? this.layer.canvas.height);
        return at;
    }

    private bind(unit: number, texture: WebGLTexture) {
        this.gl.activeTexture(this.gl.TEXTURE0 + unit);
        this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
    }
}

/**
 * Draws the light and the glass in front of it, and keeps both in step with the page. A layer with
 * `reach` lies in the page, not in the window: the browser scrolls it together with the text, so the
 * glass never trails behind, and each frame it moves back to the window. `opening` lets the light grow
 * at the start.
 *
 * Returns the function that stops it, or null where the browser cannot draw it.
 */
export function light(layers: readonly Layer[], root: HTMLElement, look: Look, star: Star, opening = true): (() => void) | null {
    let sheets: Sheet[];
    try {
        sheets = layers.map((layer) => new Sheet(layer));
    } catch {
        return null;
    }

    const stop = new AbortController();
    const { signal } = stop;
    const page = document.documentElement;
    let frame = 0;
    let force = false;
    let grow = opening && !still() ? 0 : 1;
    let born = 0;
    let last = 0;
    let slow = 0;
    let shift: [number, number] = [0, 0];
    let aim: [number, number] = [0, 0];

    const ask = () => {
        frame ||= requestAnimationFrame(draw);
    };

    function draw(now: number) {
        frame = 0;
        if (grow < 1) {
            born ||= now;
            // Slow devices skip the opening.
            if (last && now - last > 60) slow++;
            grow = slow > 3 ? 1 : Math.min(1, (now - born) / 1400);
            sheets.forEach((sheet) => (sheet.stale = true));
        }
        last = now;

        const dx = aim[0] - shift[0];
        const dy = aim[1] - shift[1];
        const moving = Math.abs(dx) + Math.abs(dy) > 0.2;
        shift = moving ? [shift[0] + dx * 0.12, shift[1] + dy * 0.12] : aim;

        // Measure everything before the first write, so the browser lays the page out once.
        const work = sheets.map((sheet, index) => {
            const resized = sheet.fit(page.clientWidth, innerHeight);
            const panes = sheet.measure();
            const { canvas, reach } = layers[index];
            const top = reach ? Math.round(-root.getBoundingClientRect().top - reach) : 0;
            return { sheet, canvas, reach, panes, top, due: resized || force || moving || sheet.changed(panes) };
        });
        force = false;
        for (const { sheet, canvas, reach, panes, top, due } of work) {
            if (!due) continue;
            if (reach) canvas.style.transform = `translateY(${top}px)`;
            sheet.draw(panes, look, star, grow, shift);
        }
        if (moving || grow < 1) ask();
    }

    const redraw = () => {
        force = true;
        ask();
    };

    addEventListener('scroll', ask, { passive: true, signal });
    addEventListener('resize', redraw, { signal });
    if (look.motion) {
        addEventListener(
            'pointermove',
            (event) => {
                if (event.pointerType === 'touch' || still()) return;
                aim = [(event.clientX / innerWidth - 0.5) * -54, (event.clientY / innerHeight - 0.5) * -30];
                ask();
            },
            { passive: true, signal }
        );
    }
    // Panes come, go and grow as pages change; unchanged ones cost a measurement, not a redraw.
    const watch = new MutationObserver(ask);
    watch.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
    const sizes = new ResizeObserver(ask);
    sizes.observe(root);
    root.addEventListener('transitionend', ask, { passive: true, signal });
    document.fonts?.ready.then(ask);

    layers.forEach(({ canvas }, index) => {
        canvas.addEventListener('webglcontextlost', (event) => event.preventDefault(), { signal });
        canvas.addEventListener(
            'webglcontextrestored',
            () => {
                sheets[index].setup();
                redraw();
            },
            { signal }
        );
    });
    redraw();

    return () => {
        stop.abort();
        watch.disconnect();
        sizes.disconnect();
        cancelAnimationFrame(frame);
        sheets.forEach((sheet) => sheet.dispose());
    };
}
