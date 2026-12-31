import * as THREE from 'three/webgpu';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { about, angleBetween, direction, fromAngles, rotate, slerp, type Quat, type Vec3 } from '../lib/attitude';
import { spacecraft } from './spacecraft';

const YAW = '#7fb2e8';
const PITCH = '#e2c46f';
const ROLL = '#8fd3a5';
const QUATERNION = '#ec6a4c';
const NOSE: Vec3 = [1, 0, 0];

/** What the sliders set, in degrees; progress runs from 0 to 1 */
const initial = { yaw: -20, pitch: 20, roll: 0, angle: 0, tilt: 35, progress: 0 };
type State = typeof initial;

/** What each step plays: values to reach one after the other, and the seconds each takes */
const scripts: [seconds: number, to: Partial<State>][][] = [
	[
		[0.6, { yaw: 0, pitch: 0, roll: 0 }],
		[1.4, { yaw: 60 }],
		[1.4, { pitch: 40 }],
		[1.4, { roll: 70 }],
	],
	[
		[1.8, { yaw: 0, pitch: 90, roll: 0 }],
		[1.2, { yaw: 70 }],
		[1.2, { yaw: 0 }],
		[1.2, { roll: 70 }],
		[1.2, { roll: 0 }],
		[3, { yaw: 120, roll: -120 }],
	],
	[
		[0.6, { angle: 0, tilt: 35 }],
		[2.5, { angle: 150 }],
		[2, { tilt: 100 }],
	],
	[
		[0.4, { progress: 0 }],
		[6, { progress: 1 }],
	],
];

// The last step: the nose passes close to the vertical, where the rings lock
const from = [-70, 65, 0] as const;
const to = [100, 60, 170] as const;
const start = fromAngles(...from);
const end = fromAngles(...to);
const byAngles = (t: number) => fromAngles(...(from.map((c, i) => c + (to[i] - c) * t) as Vec3));
const byQuaternion = (t: number) => slerp(start, end, t);
/** Everything a craft has turned on its way, degrees */
const turned = (route: (t: number) => Quat, t: number) => {
	const parts = 200;
	let sum = 0;
	for (let i = 0; i < parts; i++) sum += angleBetween(route((t * i) / parts), route((t * (i + 1)) / parts));
	return sum;
};

const pose = (object: THREE.Object3D, [w, x, y, z]: Quat) => object.quaternion.set(x, y, z, w); // three.js keeps w last
const glow = (color: string, opacity = 1) => new THREE.MeshBasicNodeMaterial({ color, transparent: opacity < 1, opacity });
const solid = (color: string) => new THREE.MeshStandardNodeMaterial({ color, roughness: 0.5, metalness: 0.2 });

/** The craft with a mast on its upper side, so that a roll can be seen */
function craft() {
	const group = spacecraft();
	const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.12), solid('#f3eee2'));
	mast.rotation.x = Math.PI / 2;
	mast.position.z = 0.11;
	const tip = new THREE.Mesh(new THREE.SphereGeometry(0.02, 16, 12), glow(QUATERNION));
	tip.position.z = 0.17;
	group.add(mast, tip);
	group.scale.setScalar(1.75);
	return group;
}

/** A rod along an axis, through the centre */
function rod(axis: Vec3, length: number, width: number, color: string) {
	const mesh = new THREE.Mesh(new THREE.CylinderGeometry(width, width, length * 2, 12), glow(color));
	mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...axis));
	return mesh;
}

/** A ring and the rod it turns on. Its normal is the axis of the third ring. */
function ring(radius: number, normal: Vec3, axis: Vec3, reach: number, width: number, color: string) {
	const group = new THREE.Group();
	const torus = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.022, 12, 128), solid(color));
	torus.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...normal));
	group.add(torus, rod(axis, reach, width, color));
	return group;
}

/** One side of the comparison: a craft, the path of its nose, and the point it has reached */
function side(route: (t: number) => Quat, color: string, x: number) {
	const group = new THREE.Group();
	const radius = 0.78;
	const points = Array.from({ length: 201 }, (_, i) => new THREE.Vector3(...rotate(route(i / 200), NOSE)).multiplyScalar(radius));
	const path = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 400, 0.01, 8), glow(color));
	const globe = new THREE.LineSegments(
		new THREE.WireframeGeometry(new THREE.SphereGeometry(radius, 12, 8)),
		new THREE.LineBasicNodeMaterial({ color: '#4a5f8c', transparent: true, opacity: 0.35 })
	);
	globe.rotation.x = Math.PI / 2; // its poles on the vertical
	const tip = new THREE.Mesh(new THREE.SphereGeometry(0.04, 20, 16), glow(color));
	const body = craft();
	group.position.x = x;
	group.add(globe, path, tip, body);
	return {
		group,
		move(t: number) {
			pose(body, route(t));
			tip.position.set(...rotate(route(t), NOSE)).multiplyScalar(radius);
		},
	};
}

const signed = (value: number) => (Object.is(Math.round(value * 1000), -0) ? 0 : value).toFixed(3).replace('-', '−');
const degrees = (value: number) => `${Math.round(value)}°`.replace('-', '−');

/** Builds the explanation inside its element; returns what takes it down. */
export async function mount(host: HTMLElement): Promise<() => void> {
	const canvas = host.querySelector('canvas')!;
	const view = canvas.parentElement!;
	const steps = [...host.querySelectorAll<HTMLElement>('[data-step]')];
	const inputs = [...host.querySelectorAll<HTMLInputElement>('input[type=range]')];
	const button = (name: string) => host.querySelector<HTMLButtonElement>(`[data-${name}]`)!;
	const [back, player, next] = ['back', 'play', 'next'].map(button);
	const position = host.querySelector<HTMLElement>('[data-position]')!;
	const out = (name: string, text: string) => (host.querySelector(`[data-out="${name}"]`)!.textContent = text);

	const renderer = new THREE.WebGPURenderer({ canvas, antialias: true }); // WebGL 2 where there is no WebGPU
	await renderer.init();
	renderer.setClearColor('#0a1120');

	const scene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 30);
	const space = new THREE.Group();
	space.rotation.x = -Math.PI / 2; // up is z in the mathematics and y on the screen
	const sun = new THREE.DirectionalLight('#fff4e0', 3);
	sun.position.set(2, 3, 3);
	scene.add(space, sun, new THREE.HemisphereLight('#9fb6e8', '#1a2238', 1.6));

	// Steps 1 and 2: each ring holds the rod of the next one
	const yawRing = ring(1, [1, 0, 0], [0, 0, 1], 1.16, 0.014, YAW);
	const pitchRing = ring(0.88, [0, 0, 1], [0, 1, 0], 1, 0.014, PITCH);
	const rollRing = ring(0.76, [0, 1, 0], [1, 0, 0], 1.4, 0.008, ROLL);
	const rings = new THREE.Group().add(yawRing, pitchRing, rollRing);

	// Step 3: one axis, and an arc as long as the angle
	const axis = rod([0, 0, 1], 1.25, 0.012, QUATERNION);
	const arc = new THREE.Mesh(new THREE.BufferGeometry(), glow(QUATERNION, 0.85));
	const single = new THREE.Group().add(axis, arc);

	const body = craft();
	const left = side(byAngles, YAW, -1.02);
	const right = side(byQuaternion, QUATERNION, 1.02);
	space.add(rings, single, body, left.group, right.group);
	scene.updateMatrixWorld(true);

	const controls = new OrbitControls(camera, canvas);
	controls.enableZoom = false;
	controls.enablePan = false;
	canvas.style.touchAction = 'pan-y'; // a vertical swipe still scrolls the page

	const state: State = { ...initial };
	let step = 0;
	const axisNow = () => direction(-50, 90 - state.tilt);

	/** Words in the scene: where each one is, and in which steps */
	const labels: [name: string, steps: number[], at: () => Vec3][] = [
		['yaw', [0, 1], () => [0, 0, 1.16]],
		['pitch', [0, 1], () => rotate(fromAngles(state.yaw, 0, 0), [0, -1, 0])],
		['roll', [0, 1], () => rotate(fromAngles(state.yaw, state.pitch, 0), [1.4, 0, 0])],
		['axis', [2], () => axisNow().map((c) => c * 1.25) as Vec3],
		['angles', [3], () => [-1.02, 0, -1]],
		['quaternion', [3], () => [1.02, 0, -1]],
	];
	const words = labels.map(([name, steps, at]) => ({ name, steps, at, element: host.querySelector<HTMLElement>(`[data-label="${name}"]`)! }));

	// Draws only when something changed
	let queued = 0;
	const invalidate = () => (queued ||= requestAnimationFrame(render));
	function render() {
		queued = 0;
		renderer.render(scene, camera);
		const { clientWidth: w, clientHeight: h } = view;
		for (const { name, steps, at, element } of words) {
			element.hidden = !steps.includes(step);
			if (element.hidden) continue;
			const p = new THREE.Vector3(...at()).applyQuaternion(space.quaternion).project(camera);
			// Beside the point, centred on it in the comparison. Yaw goes on the left: when the rings lock, roll is right above it
			const shift = step === 3 ? element.offsetWidth / 2 : name === 'yaw' ? element.offsetWidth + 10 : -10;
			const x = THREE.MathUtils.clamp(((p.x + 1) / 2) * w - shift, 4, w - element.offsetWidth - 4);
			const y = THREE.MathUtils.clamp(((1 - p.y) / 2) * h - 12, 4, h - 28);
			element.style.transform = `translate(${x}px, ${y}px)`;
		}
	}

	function update() {
		for (const input of inputs) {
			const value = state[input.name as keyof State];
			input.value = String(value);
			input.nextElementSibling!.textContent = input.name === 'progress' ? `${Math.round(value * 100)}%` : degrees(value);
		}
		rings.visible = step < 2;
		single.visible = step === 2;
		body.visible = step < 3;
		left.group.visible = right.group.visible = step === 3;

		if (step < 2) {
			pose(yawRing, fromAngles(state.yaw, 0, 0));
			pose(pitchRing, fromAngles(state.yaw, state.pitch, 0));
			const attitude = fromAngles(state.yaw, state.pitch, state.roll);
			pose(rollRing, attitude);
			pose(body, attitude);
		} else if (step === 2) {
			const q = about(axisNow(), state.angle);
			pose(body, q);
			single.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...axisNow()));
			arc.geometry.dispose();
			arc.geometry = new THREE.TorusGeometry(0.95, 0.014, 8, 96, Math.max(0.001, THREE.MathUtils.degToRad(state.angle)));
			out('q', q.map(signed).join(', '));
		} else {
			left.move(state.progress);
			right.move(state.progress);
			out('angles', degrees(turned(byAngles, state.progress)));
			out('quaternion', degrees(turned(byQuaternion, state.progress)));
		}
		invalidate();
	}

	let playing = 0;
	function stop() {
		cancelAnimationFrame(playing);
		playing = 0;
		player.textContent = 'Play';
	}
	function play() {
		stop();
		player.textContent = 'Pause';
		const script = [...scripts[step]];
		let before = { ...state };
		let began = performance.now();
		const frame = (now: number) => {
			const [seconds, goal] = script[0];
			const t = THREE.MathUtils.clamp((now - began) / 1000 / seconds, 0, 1);
			for (const key of Object.keys(goal) as (keyof State)[])
				state[key] = THREE.MathUtils.lerp(before[key], goal[key]!, THREE.MathUtils.smoothstep(t, 0, 1));
			update();
			if (t === 1) {
				script.shift();
				before = { ...state };
				began = now;
			}
			if (script.length) playing = requestAnimationFrame(frame);
			else stop();
		};
		playing = requestAnimationFrame(frame);
	}

	function look() {
		const [x, y, z] = step === 3 ? [0.6, 2.1, 5.6] : [2.2, 1.7, 3.9];
		camera.position.set(x, y, z);
		controls.update();
	}
	function go(to: number) {
		const compares = (to === 3) !== (step === 3);
		stop();
		step = to;
		steps.forEach((element, i) => (element.hidden = i !== step));
		position.textContent = `Step ${step + 1} of ${steps.length}`;
		back.disabled = step === 0;
		next.disabled = step === steps.length - 1;
		if (compares) look();
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
			for (const [, goal] of scripts[step]) Object.assign(state, goal);
			update();
		} else play();
	}

	const events = new AbortController();
	const { signal } = events;
	back.addEventListener('click', () => go(step - 1), { signal });
	next.addEventListener('click', () => go(step + 1), { signal });
	player.addEventListener('click', () => (playing ? stop() : play()), { signal });
	for (const input of inputs)
		input.addEventListener(
			'input',
			() => {
				stop();
				state[input.name as keyof State] = input.valueAsNumber;
				update();
			},
			{ signal }
		);
	controls.addEventListener('change', invalidate);
	const resize = new ResizeObserver(() => {
		const { clientWidth: w, clientHeight: h } = view;
		if (!w || !h) return;
		renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
		renderer.setSize(w, h, false);
		camera.aspect = w / h;
		camera.updateProjectionMatrix();
		invalidate();
	});
	resize.observe(view);
	look();
	update();
	player.disabled = next.disabled = false;

	return () => {
		stop();
		cancelAnimationFrame(queued);
		events.abort();
		resize.disconnect();
		controls.dispose();
		renderer.dispose();
	};
}
