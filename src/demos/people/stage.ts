/** What the scenes of the people share: the renderer and its glow, the camera, and when to draw. What they show is their own. */
import * as THREE from 'three/webgpu';
import { exp, pass, uniform, vec4 } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const SLOW = 1 / 40; // seconds a frame: above this the picture gets coarser
const COARSEST = 0.75;
const HOPELESS = 1 / 4; // seconds a frame: above this the scene stops, or the page would stop answering
const TALL = 1500; // pixels: a smaller picture glows less, or its glow would fill it

interface Options {
	/** Distance, height and turn of the camera, in radians, around a target */
	camera: { distance: number; polar: number; azimuth: number; target: [number, number, number] };
	/** What has to fit in the free part of the view */
	radius: number;
	glow: { strength: number; radius: number; threshold: number };
}

export async function openStage(host: HTMLElement, { camera: place, radius, glow }: Options) {
	const canvas = host.querySelector('canvas')!;
	const view = canvas.parentElement!;
	const player = host.querySelector<HTMLButtonElement>('[data-play]')!;

	const renderer = new THREE.WebGPURenderer({ canvas }); // WebGL 2 where there is no WebGPU
	await renderer.init();

	const scene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
	const controls = new OrbitControls(camera, canvas);
	controls.target.set(...place.target);
	controls.enableZoom = false;
	controls.enablePan = false;
	controls.autoRotateSpeed = 0.35;
	canvas.style.touchAction = 'pan-y'; // a vertical swipe still scrolls the page
	camera.position.setFromSphericalCoords(place.distance, place.polar, place.azimuth).add(controls.target);

	const picture = pass(scene, camera);
	const light = picture.getTextureNode('output');
	const pipeline = new THREE.RenderPipeline(renderer);
	// Where much light adds up it keeps its colour, instead of burning out to white
	const halo = bloom(light, glow.strength, glow.radius, glow.threshold);
	const sum = light.rgb.add(halo.rgb);
	const most = sum.r.max(sum.g).max(sum.b).max(1e-4);
	pipeline.outputNode = vec4(sum.mul(exp(most.mul(-1.25)).oneMinus().div(most)).add(sum.sub(1.6).max(0).mul(0.09)), 1);

	let frame: (seconds: number, playing: boolean) => void = () => {};
	let playing = false;
	let onScreen = true;
	let awake = 0; // seconds left to draw for, even when paused
	let queued = 0;
	let previous = 0;

	const invalidate = () => (queued ||= requestAnimationFrame(draw));
	/** Keeps drawing for a while, so that what was set in motion can settle */
	const wake = (seconds: number) => {
		awake = Math.max(awake, seconds);
		invalidate();
	};

	// A slow graphics card gets fewer pixels, not fewer frames
	let ratio = Math.min(devicePixelRatio, 2);
	let slow = 0;
	function pace(seconds: number) {
		slow = seconds > SLOW ? slow + 1 : Math.max(0, slow - 1);
		if (slow < 30 || ratio <= COARSEST) return;
		slow = 0;
		ratio = Math.max(COARSEST, ratio * 0.75);
		resize();
	}

	// No number of pixels is low enough for some: they get a still scene, and the button to play it all the same
	let hopeless = 0;
	let asked = false;
	function rest(seconds: number) {
		hopeless = seconds > HOPELESS ? hopeless + 1 : 0;
		if (hopeless >= 3 && playing && !asked) play(false);
	}

	function draw(time: number) {
		queued = 0;
		const running = previous > 0;
		const passed = running ? Math.max(0, time - previous) / 1000 : 1 / 60;
		if (running) rest(passed);
		const moving = playing && onScreen;
		// What moves by itself never jumps; what only settles may, or it would take a slow computer too long
		const seconds = Math.min(moving ? 0.1 : 1, passed);
		awake = Math.max(0, awake - seconds);
		controls.autoRotate = moving;
		controls.update(seconds);
		frame(seconds, moving);
		pipeline.render();
		if (moving || awake > 0) {
			if (running) pace(seconds);
			previous = time;
			invalidate();
		} else previous = 0;
	}

	const middle = uniform(new THREE.Vector2(0.5, 0.5));
	let half = 1; // pixels from the middle of the free part to its edge
	function resize() {
		const { clientWidth: w, clientHeight: h } = view;
		if (!w || !h) return;
		// The words leave a part of the view free: the style sheet says where its middle is
		const style = getComputedStyle(view);
		const [x, y, fill] = ['--middle-x', '--middle-y', '--fill'].map((name) => Number(style.getPropertyValue(name)) || 0.5);
		middle.value.set(x, y);
		renderer.setPixelRatio(ratio);
		renderer.setSize(w, h, false);
		const tall = Math.min(1, (h * ratio) / TALL);
		halo.radius.value = glow.radius * tall;
		halo.strength.value = glow.strength * (0.5 + 0.5 * tall);
		camera.aspect = w / h;
		half = Math.min(Math.min(x, 1 - x) * w * 0.88, Math.min(y, 1 - y) * h) * fill; // names need room at the sides
		camera.setViewOffset(w, h, (0.5 - x) * w, (0.5 - y) * h, w, h);
		zoom();
		invalidate();
	}
	function zoom() {
		const drawn = (radius * view.clientHeight) / 2 / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * place.distance);
		camera.zoom = half / drawn;
		camera.updateProjectionMatrix();
	}

	function play(on: boolean) {
		playing = on;
		player.textContent = on ? 'Pause' : 'Play';
		invalidate();
	}

	const events = new AbortController();
	player.addEventListener(
		'click',
		() => {
			asked = true;
			play(!playing);
		},
		{ signal: events.signal }
	);
	controls.addEventListener('change', invalidate);
	const watcher = new IntersectionObserver(([entry]) => {
		onScreen = entry.isIntersecting;
		if (onScreen) invalidate();
	});
	watcher.observe(view);
	const sizes = new ResizeObserver(resize);
	sizes.observe(view);

	return {
		renderer,
		scene,
		camera,
		controls,
		view,
		/** Where the middle of the scene is in the view, from 0 to 1 */
		middle,
		signal: events.signal,
		invalidate,
		wake,
		/** Comes closer or goes further, to fit something else */
		fit(size: number) {
			if (size === radius) return;
			radius = size;
			zoom();
		},
		/** Fewer particles on a phone */
		share: matchMedia('(pointer: coarse)').matches ? 0.45 : 1,
		/** Starts drawing; whoever asked for less motion starts it with the button */
		start(onFrame: typeof frame) {
			frame = onFrame;
			for (const control of host.querySelectorAll<HTMLButtonElement | HTMLInputElement>('button, input')) control.disabled = false;
			play(!matchMedia('(prefers-reduced-motion: reduce)').matches);
		},
		close() {
			cancelAnimationFrame(queued);
			queued = -1;
			events.abort();
			watcher.disconnect();
			sizes.disconnect();
			controls.dispose();
			renderer.dispose();
		},
	};
}
