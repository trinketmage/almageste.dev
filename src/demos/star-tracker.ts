import * as THREE from 'three/webgpu';
import { cameraPosition, mix, normalize as normalizeNode, positionWorld, smoothstep } from 'three/tsl';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Pane } from 'tweakpane';
import { namedStars, star } from '../data/named-stars';
import stars from '../data/stars.json';
import { between, compare, direction, mountDirection, multiply, pointing, rotate, slerp, type Quat, type Vec3 } from '../lib/attitude';

const DIRECT = '#ec6a4c';
const MOUNT = '#7fb2e8';
const SECONDS = 5;

/** Fades what is on the far side of the globe */
const nearSide = (far: number) =>
	mix(far, 1, smoothstep(-0.15, 0.5, normalizeNode(positionWorld).dot(normalizeNode(cameraPosition))));

/** Star colour from its B-V index: blue-white, white, orange */
const tint = (bv: number) => {
	const t = THREE.MathUtils.clamp((bv + 0.2) / 1.8, 0, 1);
	const warm = new THREE.Color('#ffc58f');
	return new THREE.Color('#bcd2ff').lerp(new THREE.Color('#fff8ec'), Math.min(1, t * 2)).lerp(warm, Math.max(0, t * 2 - 1));
};

function starField() {
	const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
	material.opacityNode = nearSide(0.18);
	const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), material, stars.length);
	const dummy = new THREE.Object3D();
	stars.forEach(([, ra, dec, mag, bv], i) => {
		dummy.position.set(...direction(ra, dec));
		dummy.scale.setScalar(0.0035 + 0.0032 * Math.max(0, 4.6 - mag));
		dummy.updateMatrix();
		mesh.setMatrixAt(i, dummy.matrix);
		mesh.setColorAt(i, tint(bv));
	});
	mesh.frustumCulled = false;
	return mesh;
}

/** Hour circles every two hours, parallels every 30 degrees */
function grid() {
	const points: number[] = [];
	const segment = (ra1: number, dec1: number, ra2: number, dec2: number) =>
		points.push(...direction(ra1, dec1), ...direction(ra2, dec2));
	for (let ra = 0; ra < 360; ra += 30) for (let dec = -80; dec < 80; dec += 4) segment(ra, dec, ra, dec + 4);
	for (let dec = -60; dec <= 60; dec += 30) for (let ra = 0; ra < 360; ra += 4) segment(ra, dec, ra + 4, dec);
	const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
	const material = new THREE.LineBasicNodeMaterial({ color: '#4a5f8c', transparent: true, depthWrite: false });
	material.opacityNode = nearSide(0.2);
	return new THREE.LineSegments(geometry, material);
}

/** A telescope along x, a body, and two solar panels along y */
function spacecraft() {
	const group = new THREE.Group();
	const add = (geometry: THREE.BufferGeometry, color: string, x = 0, y = 0, turned = false) => {
		const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardNodeMaterial({ color, roughness: 0.6, metalness: 0.15 }));
		mesh.position.set(x, y, 0);
		if (turned) mesh.rotation.z = -Math.PI / 2;
		group.add(mesh);
	};
	add(new THREE.BoxGeometry(0.15, 0.11, 0.11), '#d9d2c0');
	add(new THREE.CylinderGeometry(0.042, 0.036, 0.14, 24), '#f3eee2', 0.14, 0, true);
	add(new THREE.BoxGeometry(0.1, 0.2, 0.006), '#35538f', 0, 0.165);
	add(new THREE.BoxGeometry(0.1, 0.2, 0.006), '#35538f', 0, -0.165);
	group.scale.setScalar(1.35);
	return group;
}

/** A route on the globe, the telescope's line of sight, and the point it reaches */
function route(color: string) {
	const material = new THREE.MeshBasicNodeMaterial({ color });
	const path = new THREE.Mesh(new THREE.BufferGeometry(), material);
	const sight = new THREE.Line(
		new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(6, 3)),
		new THREE.LineBasicNodeMaterial({ color, transparent: true, opacity: 0.8 })
	);
	sight.frustumCulled = false;
	const tip = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 12), material);
	return {
		objects: [path, sight, tip],
		draw(at: (t: number) => Vec3) {
			const points = Array.from({ length: 97 }, (_, i) => new THREE.Vector3(...at(i / 96)));
			path.geometry.dispose();
			path.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 192, 0.0055, 6);
		},
		point(to: Vec3) {
			tip.position.set(...to);
			sight.geometry.attributes.position.setXYZ(1, ...to);
			sight.geometry.attributes.position.needsUpdate = true;
		},
	};
}

const degrees = (value: number) => `${value.toFixed(1)}°`.replace('-', '−');
const signed = (value: number) => (Object.is(Math.round(value * 1000), -0) ? 0 : value).toFixed(3).replace('-', '−');
const place = ([x, y, z]: Vec3) => {
	const ra = (Math.atan2(y, x) * 180) / Math.PI;
	return `α\u00a0${degrees((ra + 360) % 360)}, δ\u00a0${degrees((Math.asin(THREE.MathUtils.clamp(z, -1, 1)) * 180) / Math.PI)}`;
};

/** Builds the demo inside its element; returns what takes it down. */
export async function mount(host: HTMLElement): Promise<() => void> {
	const canvas = host.querySelector('canvas')!;
	const view = canvas.parentElement!;
	const out = (name: string, text: string) => (host.querySelector(`[data-out="${name}"]`)!.textContent = text);
	const labels = (['from', 'to'] as const).map((key) => ({ key, element: host.querySelector<HTMLElement>(`[data-label="${key}"]`)! }));

	const renderer = new THREE.WebGPURenderer({ canvas, antialias: true }); // WebGL 2 where there is no WebGPU
	await renderer.init();
	renderer.setClearColor('#0a1120');

	const scene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 20);
	const sky = new THREE.Group();
	sky.rotation.x = -Math.PI / 2; // the sky's north is z, the scene's up is y
	const craft = spacecraft();
	const direct = route(DIRECT);
	const mountRoute = route(MOUNT);
	sky.add(starField(), grid(), craft, ...direct.objects, ...mountRoute.objects);
	const sun = new THREE.DirectionalLight('#fff4e0', 3);
	sun.position.set(2, 3, 2);
	scene.add(sky, sun, new THREE.HemisphereLight('#9fb6e8', '#1a2238', 1.4));
	scene.updateMatrixWorld(true);

	const controls = new OrbitControls(camera, canvas);
	controls.enableZoom = false;
	controls.enablePan = false;
	canvas.style.touchAction = 'pan-y'; // a vertical swipe still scrolls the page

	const state = { from: host.dataset.from!, to: host.dataset.to!, progress: 0.5 };
	const toWorld = (v: Vec3) => new THREE.Vector3(...v).applyQuaternion(sky.quaternion);

	let a: Vec3;
	let start: Quat;
	let turn: Quat;

	// Draws only when something changed
	let queued = 0;
	const invalidate = () => (queued ||= requestAnimationFrame(render));
	function render() {
		queued = 0;
		renderer.render(scene, camera);
		const { clientWidth: w, clientHeight: h } = view;
		for (const { key, element } of labels) {
			const { ra, dec } = star(state[key]);
			const p = toWorld(direction(ra, dec));
			element.style.opacity = p.dot(camera.position) > 0 ? '1' : '0.35';
			p.multiplyScalar(1.05).project(camera);
			const x = THREE.MathUtils.clamp(((p.x + 1) / 2) * w + 8, 4, w - element.offsetWidth - 4);
			const y = THREE.MathUtils.clamp(((1 - p.y) / 2) * h - 22, 4, h - 24);
			element.style.transform = `translate(${x}px, ${y}px)`;
		}
	}

	function move() {
		const q = slerp([1, 0, 0, 0], turn, state.progress);
		const seen = rotate(q, a);
		const mounted = mountDirection(star(state.from), star(state.to), state.progress);
		const [w, x, y, z] = multiply(q, start);
		craft.quaternion.set(x, y, z, w); // three.js keeps w last
		direct.point(seen);
		mountRoute.point(mounted);
		out('direct', place(seen));
		out('mount', place(mounted));
		out('q', q.map(signed).join(', '));
		invalidate();
	}

	function choose() {
		const from = star(state.from);
		const to = star(state.to);
		a = direction(from.ra, from.dec);
		start = pointing(from.ra, from.dec);
		turn = between(a, direction(to.ra, to.dec));
		direct.draw((t) => rotate(slerp([1, 0, 0, 0], turn, t), a));
		mountRoute.draw((t) => mountDirection(from, to, t));
		labels.forEach(({ key, element }) => (element.textContent = state[key]));

		const { separation, mountPath, highest } = compare(from, to);
		out('separation', degrees(separation));
		out('mountPath', degrees(mountPath));
		out('peak', `${(1 / Math.cos((highest * Math.PI) / 180)).toFixed(1)} × the telescope’s speed`);

		// Look at the space between the two routes, a little from the side
		const middle = toWorld(rotate(slerp([1, 0, 0, 0], turn, 0.5), a)).add(toWorld(mountDirection(from, to, 0.5)));
		middle.normalize().add(new THREE.Vector3(0.12, 0.05, 0.12)).normalize();
		if (Math.abs(middle.y) > 0.9) middle.setY(0.9 * Math.sign(middle.y)).normalize();
		camera.position.copy(middle.multiplyScalar(3.7));
		controls.update();
		move();
	}

	const pane = new Pane({ container: host.querySelector<HTMLElement>('[data-controls]')! });
	const options = Object.fromEntries(namedStars.map(({ name }) => [name, name]));
	let last = { from: state.from, to: state.to };
	const chooseOther = () => {
		// Picking the star at the other end swaps the two
		if (state.from === state.to) {
			if (state.from !== last.from) state.to = last.from;
			else state.from = last.to;
			pane.refresh();
		}
		last = { from: state.from, to: state.to };
		choose();
	};
	pane.addBinding(state, 'from', { label: 'From', options }).on('change', chooseOther);
	pane.addBinding(state, 'to', { label: 'To', options }).on('change', chooseOther);
	const slider = pane.addBinding(state, 'progress', { label: 'Position', min: 0, max: 1, step: 0.001 }).on('change', move);
	const button = pane.addButton({ title: 'Play' }).on('click', () => (playing ? stop() : play()));

	let playing = 0;
	function stop() {
		cancelAnimationFrame(playing);
		playing = 0;
		button.title = 'Play';
	}
	function play() {
		if (state.progress >= 1) state.progress = 0;
		button.title = 'Pause';
		let previous = performance.now();
		const step = (now: number) => {
			state.progress = Math.min(1, state.progress + (now - previous) / 1000 / SECONDS);
			previous = now;
			slider.refresh();
			move();
			if (state.progress < 1) playing = requestAnimationFrame(step);
			else stop();
		};
		playing = requestAnimationFrame(step);
	}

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
	choose();

	return () => {
		stop();
		cancelAnimationFrame(queued);
		resize.disconnect();
		controls.dispose();
		pane.dispose();
		renderer.dispose();
	};
}
