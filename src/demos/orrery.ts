import * as THREE from 'three/webgpu';
import { mix, positionLocal, smoothstep, vec3 } from 'three/tsl';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { meanLongitude, PLANETS, type Planet } from '../lib/planets';

const MODEL = '/models/orrery.glb'; // its licence is in public/licenses/orrery.txt
const SECONDS_PER_YEAR = 12;
const YEAR = 365.25 * 86_400_000;
const SUN_HEIGHT = 285; // on the arms' axis, in the model's own units
const UP = new THREE.Vector3(0, 1, 0);

/** Polished metal shows what is around it: a soft room, dark below, warm above, with a broad sheen on one side */
function room(renderer: THREE.WebGPURenderer, sheenFrom: THREE.Vector3) {
	const dome = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide });
	const toward = positionLocal.normalize();
	const sky = mix(vec3(0.008, 0.007, 0.007), vec3(0.09, 0.075, 0.06), smoothstep(-0.6, 0.9, toward.y));
	const { x, y, z } = sheenFrom;
	dome.colorNode = sky.add(vec3(1, 0.9, 0.75).mul(toward.dot(vec3(x, y, z)).max(0).pow(3).mul(0.7)));
	const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), dome);
	const generator = new THREE.PMREMGenerator(renderer);
	const map = generator.fromScene(new THREE.Scene().add(mesh), 0.04).texture;
	generator.dispose();
	mesh.geometry.dispose();
	dome.dispose();
	return map;
}

/** Builds the orrery inside its element; returns what takes it down. */
export async function mount(host: HTMLElement): Promise<() => void> {
	const canvas = host.querySelector('canvas')!;
	const view = canvas.parentElement!;
	const slider = host.querySelector<HTMLInputElement>('input[type=range]')!;
	const player = host.querySelector<HTMLButtonElement>('[data-play]')!;
	const today = host.querySelector<HTMLButtonElement>('[data-today]')!;
	const dateText = host.querySelector<HTMLElement>('[data-date]')!;

	const renderer = new THREE.WebGPURenderer({ canvas, antialias: true }); // WebGL 2 where there is no WebGPU
	await renderer.init();
	renderer.setClearColor('#0a1120');
	const { scene: model } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(MODEL);

	const scene = new THREE.Scene().add(model);
	scene.updateMatrixWorld(true);
	const { radius } = new THREE.Box3().setFromObject(model).getBoundingSphere(new THREE.Sphere());
	const sun = model.getObjectByName('EarthG')!.localToWorld(new THREE.Vector3(0, SUN_HEIGHT, 0));

	// Every planet is on an arm that turns about the axis of the Sun
	const arms = (Object.keys(PLANETS) as Planet[]).map((planet) => {
		const arm = model.getObjectByName(`${planet}G`)!;
		const centre = new THREE.Box3().setFromObject(model.getObjectByName(planet)!).getCenter(new THREE.Vector3());
		return {
			planet,
			arm,
			rest: arm.quaternion.clone(),
			/** Where the model was made with the planet, as an angle round the axis */
			angle: Math.atan2(centre.z - sun.z, centre.x - sun.x),
			centre: arm.worldToLocal(centre.clone()),
			label: host.querySelector<HTMLElement>(`[data-label="${planet}"]`)!,
			corner: 0,
		};
	});

	const camera = new THREE.PerspectiveCamera(30, 1, radius / 50, radius * 12);
	const controls = new OrbitControls(camera, canvas);
	controls.target.copy(sun);
	controls.enableZoom = false;
	controls.enablePan = false;
	controls.maxPolarAngle = Math.PI / 2 - 0.05; // not from under the table
	canvas.style.touchAction = 'pan-y'; // a vertical swipe still scrolls the page

	const light = (color: string, intensity: number, x: number, y: number, z: number) => {
		const lamp = new THREE.DirectionalLight(color, intensity);
		lamp.position.copy(sun).add(new THREE.Vector3(x, y, z).setLength(radius * 3));
		lamp.target.position.copy(sun);
		scene.add(lamp, lamp.target);
	};
	light('#ffe6c4', 5, 1, 0.9, 1);
	light('#cfe8ff', 5, -0.7, 0.6, -1);
	light('#ffd7aa', 1.6, -1, 0.4, 0.8);
	scene.environment = room(renderer, new THREE.Vector3(1, 0.9, 1).normalize());
	scene.environmentIntensity = 2.6;

	/** Years from now */
	let years = 0;
	const now = Date.now();

	// Draws only when something changed
	let queued = 0;
	const invalidate = () => (queued ||= requestAnimationFrame(render));
	const point = new THREE.Vector3();
	/** Where a name can stand beside its planet, as shares of its own size and pixels */
	const corners = [[0, 10, -1, -4], [-1, -10, -1, -4], [0, 10, 0, 4], [-1, -10, 0, 4]];
	// The Earth's name is placed first, then the others from the outside in, where there is more room
	const order = [...arms].reverse().sort((a, b) => Number(b.planet === 'Earth') - Number(a.planet === 'Earth'));
	function render() {
		queued = 0;
		renderer.render(scene, camera);
		const { clientWidth: w, clientHeight: h } = view;
		const taken: { x: number; y: number; right: number; bottom: number }[] = [];
		for (const entry of order) {
			const { arm, centre, label } = entry;
			arm.localToWorld(point.copy(centre)).project(camera);
			const { offsetWidth: width, offsetHeight: height } = label;
			// A name that would cover another moves to another corner of its planet, or is left out
			const free = [entry.corner, 0, 1, 2, 3].find((corner) => {
				const [alongX, offsetX, alongY, offsetY] = corners[corner];
				const x = ((point.x + 1) / 2) * w + alongX * width + offsetX;
				const y = ((1 - point.y) / 2) * h + alongY * height + offsetY;
				const box = { x, y, right: x + width, bottom: y + height };
				if (x < 0 || y < 0 || box.right > w || box.bottom > h) return false;
				if (taken.some((other) => x < other.right && box.right > other.x && y < other.bottom && box.bottom > other.y)) return false;
				taken.push(box);
				label.style.transform = `translate(${x}px, ${y}px)`;
				return true;
			});
			label.style.visibility = free === undefined ? 'hidden' : '';
			entry.corner = free ?? entry.corner;
		}
	}

	const format = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long' });
	const turn = new THREE.Quaternion();
	function update() {
		const date = new Date(now + years * YEAR);
		for (const { planet, arm, rest, angle } of arms) {
			// Seen from the north, longitudes run anticlockwise, and so does a turn about the vertical
			turn.setFromAxisAngle(UP, angle + THREE.MathUtils.degToRad(meanLongitude(planet, date)));
			arm.quaternion.copy(turn).multiply(rest);
		}
		scene.updateMatrixWorld();
		dateText.textContent = format.format(date);
		slider.value = String(years);
		slider.setAttribute('aria-valuetext', dateText.textContent);
		invalidate();
	}

	let playing = 0;
	function stop() {
		cancelAnimationFrame(playing);
		playing = 0;
		player.textContent = 'Play';
	}
	function play() {
		const last = Number(slider.max);
		if (years >= last) years = 0;
		player.textContent = 'Pause';
		let previous = performance.now();
		const step = (time: number) => {
			years = Math.min(last, years + Math.max(0, time - previous) / 1000 / SECONDS_PER_YEAR);
			previous = time;
			update();
			if (years < last) playing = requestAnimationFrame(step);
			else stop();
		};
		playing = requestAnimationFrame(step);
	}

	const events = new AbortController();
	const { signal } = events;
	player.addEventListener('click', () => (playing ? stop() : play()), { signal });
	today.addEventListener(
		'click',
		() => {
			stop();
			years = 0;
			update();
		},
		{ signal }
	);
	slider.addEventListener(
		'input',
		() => {
			stop();
			years = slider.valueAsNumber;
			update();
		},
		{ signal }
	);
	controls.addEventListener('change', invalidate);
	const offScreen = new IntersectionObserver(([entry]) => !entry.isIntersecting && stop());
	offScreen.observe(view);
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

	camera.position.copy(sun).add(new THREE.Vector3(0, Math.sin(0.62), Math.cos(0.62)).multiplyScalar(radius * 1.95));
	controls.update();
	update();
	for (const { label } of arms) label.hidden = false;
	player.disabled = today.disabled = slider.disabled = false;

	return () => {
		stop();
		cancelAnimationFrame(queued);
		events.abort();
		offScreen.disconnect();
		resize.disconnect();
		controls.dispose();
		renderer.dispose();
	};
}
