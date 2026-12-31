import * as THREE from 'three/webgpu';
import { color, cos, float, instancedBufferAttribute, mix, normalView, sin, smoothstep, uniform, uv, vec3 } from 'three/tsl';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import coast from '../data/coast.json';
import { at, breakup, generator, hits, LIFETIME, place, simulate, STATION, through, YEARS, type Height, type Orbit, type Run } from '../lib/kessler';

const EARTH = 6371; // km, drawn with radius 1
const YEARS_PER_SECOND = 4;
const PER_DOT = 10; // fragments
// Real orbits take under two hours and clouds spread within months: both are slowed down here, to be seen
const TURN = (2 * Math.PI) / 32; // radians per year
const SPREAD_ALONG = 0.09; // radians per year
const SPREAD_AROUND = 0.035; // radians per year
const FALL = 6; // years the last descent is drawn for
const FLASH = 3; // years
/** Pieces over 1 cm for each one over 10 cm: what shields cannot stop */
const SMALLER = breakup(1000, 0.01) / breakup(1000, 0.1);
const MOST = 120_000; // red dots, more than the largest settings make

/** Longitude and latitude in degrees, on a globe with its north pole on y */
function onGlobe(longitude: number, latitude: number, radius: number) {
	const [l, b] = [THREE.MathUtils.degToRad(longitude), THREE.MathUtils.degToRad(latitude)];
	return [Math.cos(b) * Math.cos(l) * radius, Math.sin(b) * radius, -Math.cos(b) * Math.sin(l) * radius];
}

/** Lines of [longitude, latitude, …], as pairs of points */
function lines(all: number[][], radius: number, color: string) {
	const points: number[] = [];
	for (const line of all) {
		for (let i = 2; i < line.length; i += 2) {
			points.push(...onGlobe(line[i - 2], line[i - 1], radius), ...onGlobe(line[i], line[i + 1], radius));
		}
	}
	const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
	return new THREE.LineSegments(geometry, new THREE.LineBasicNodeMaterial({ color }));
}

function earth() {
	const material = new THREE.MeshBasicNodeMaterial();
	material.colorNode = mix(vec3(0.028, 0.05, 0.095), vec3(0.008, 0.014, 0.03), smoothstep(0.15, 0.95, normalView.z));
	const ball = new THREE.Mesh(new THREE.SphereGeometry(0.994, 96, 48), material);
	const range = (from: number, to: number, step: number) => Array.from({ length: (to - from) / step + 1 }, (_, i) => from + i * step);
	const grid = [
		...range(-60, 60, 30).map((latitude) => range(-180, 180, 4).flatMap((longitude) => [longitude, latitude])),
		...range(-150, 180, 30).map((longitude) => range(-84, 84, 4).flatMap((latitude) => [longitude, latitude])),
	];
	return new THREE.Group().add(ball, lines(grid, 0.996, '#17233c'), lines(coast, 1, '#6d7f9c'));
}

/** One dot on an orbit, from its first year to its last */
interface Dot extends Orbit {
	radius: number;
	from: number;
	until: number;
	/** Radians a year: what sets it apart along the orbit, and what turns the orbit itself */
	faster: number;
	turning: number;
	/** How far it ends up from the radius it starts at */
	drift: number;
	/** Sinks into the atmosphere at the end, instead of being destroyed */
	falls: boolean;
}
interface Flash {
	point: readonly [number, number, number];
	radius: number;
	from: number;
}
type Year = ReturnType<typeof uniform<'float', number>>;

/** Many dots in one draw. The graphics card works out where each of them is in a given year. */
function swarm(capacity: number, year: Year, look: { color: string; fresh: string; size: number }) {
	const values = [4, 4, 2].map((width) => new THREE.InstancedBufferAttribute(new Float32Array(capacity * width), width));
	const orbit = instancedBufferAttribute<'vec4'>(values[0], 'vec4'); // node, tilt, along, radius
	const life = instancedBufferAttribute<'vec4'>(values[1], 'vec4'); // from, until, speeds along the orbit and of the node
	const end = instancedBufferAttribute<'vec2'>(values[2], 'vec2'); // drift, years of the last descent

	const age = year.sub(life.x);
	const along = orbit.z.add(age.mul(life.z));
	const node = orbit.x.add(age.mul(life.w));
	const sunk = smoothstep(life.y.sub(end.y).max(life.x), life.y.add(0.001), year).mul(end.y.div(FALL));
	const height = orbit.w.add(end.x.mul(smoothstep(0, 20, age)));
	const north = sin(along).mul(cos(orbit.y));

	const material = new THREE.PointsNodeMaterial({ transparent: true, depthWrite: false, sizeAttenuation: false });
	// The model has its north pole on z, the scene on y
	material.positionNode = vec3(
		cos(node).mul(cos(along)).sub(sin(node).mul(north)),
		sin(along).mul(sin(orbit.y)),
		sin(node).mul(cos(along)).add(cos(node).mul(north)).negate()
	).mul(mix(height, 1, sunk.mul(sunk)));
	material.sizeNode = year.greaterThanEqual(life.x).and(year.lessThan(life.y)).select(float(look.size), 0);
	material.colorNode = mix(color(look.fresh), color(look.color), smoothstep(0, 8, age));
	material.opacityNode = smoothstep(0.5, 0.3, uv().sub(0.5).length());
	const sprite = new THREE.Sprite(material);
	sprite.frustumCulled = false;

	return {
		sprite,
		fill(dots: Dot[]) {
			sprite.count = Math.min(dots.length, capacity);
			sprite.visible = sprite.count > 0;
			for (let i = 0; i < sprite.count; i++) {
				const dot = dots[i];
				values[0].setXYZW(i, dot.node, dot.tilt, dot.along, dot.radius);
				values[1].setXYZW(i, dot.from, dot.until, TURN + dot.faster, dot.turning);
				values[2].setXY(i, dot.drift, dot.falls ? FALL : 0);
			}
			for (const value of values) value.needsUpdate = true;
		},
	};
}

/** Light that grows into a ring and fades, where a collision happens */
function flashes(capacity: number, year: Year) {
	const value = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
	const flash = instancedBufferAttribute<'vec4'>(value, 'vec4'); // place, year
	const share = year.sub(flash.w).div(FLASH);
	const material = new THREE.PointsNodeMaterial({ transparent: true, depthWrite: false, sizeAttenuation: false });
	material.positionNode = flash.xyz;
	material.sizeNode = share.greaterThanEqual(0).and(share.lessThan(1)).select(share.max(0).sqrt().mul(34).add(6), 0);
	material.colorNode = vec3(1, 0.86, 0.66);
	const away = uv().sub(0.5).length().mul(2);
	const ring = smoothstep(0.7, 0.9, away).mul(smoothstep(1, 0.92, away));
	material.opacityNode = ring.add(smoothstep(0.5, 0, away).mul(share.oneMinus())).mul(share.oneMinus());
	const sprite = new THREE.Sprite(material);
	sprite.frustumCulled = false;

	return {
		sprite,
		fill(places: Flash[]) {
			sprite.count = Math.min(places.length, capacity);
			sprite.visible = sprite.count > 0;
			places.slice(0, capacity).forEach(({ point: [x, y, z], radius, from }, i) => value.setXYZW(i, x * radius, z * radius, -y * radius, from));
			value.needsUpdate = true;
		},
	};
}

/** Gives every satellite and fragment of a run an orbit that agrees with it */
function stage(run: Run, height: Height, removed: number, seed: number) {
	const random = generator(seed + 1);
	const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
	const anyRadius = () => 1 + (height + (random() - 0.5) * 200) / EARTH;
	const anyTilt = () => THREE.MathUtils.degToRad(50 + random() * 50); // most low orbits are steep
	const anywhere = (): Orbit => ({ node: random() * 2 * Math.PI, tilt: anyTilt(), along: random() * 2 * Math.PI });
	const satellite = (orbit: Orbit, radius: number, until: number, falls = false): Dot => ({
		...orbit, radius, from: -100, until, falls, faster: 0, turning: 0, drift: 0,
	});
	/** Where to begin so as to be at a place on the orbit in a given year */
	const back = (orbit: Orbit, year: number) => ({ ...orbit, along: orbit.along - TURN * (year + 100) });

	const satellites: Dot[] = [];
	const fragments: Dot[] = [];
	const places: Flash[] = [];
	for (const { year, destroyed, fragments: made } of run.collisions) {
		const radius = anyRadius();
		const first = anywhere();
		const point = place(first);
		places.push({ point, radius, from: year });
		for (const parent of [first, through(point, anyTilt(), random() < 0.5)].slice(0, destroyed)) {
			satellites.push(satellite(back(parent, year), radius, year));
			for (let i = 0; i < made / destroyed / PER_DOT; i++) {
				fragments.push({
					...through(point, parent.tilt + normal() * 0.02, Math.cos(parent.along) > 0),
					radius,
					from: year,
					until: year - LIFETIME[height] * Math.log(1 - random()),
					faster: normal() * SPREAD_ALONG,
					turning: normal() * SPREAD_AROUND,
					drift: anyRadius() - radius,
					falls: true,
				});
			}
		}
	}
	const left = at(run, YEARS).satellites;
	const down = run.moments[0].satellites - left - satellites.length;
	for (let i = 1; i <= down; i++) satellites.push(satellite(anywhere(), anyRadius(), i / removed, true));
	for (let i = 0; i < left; i++) satellites.push(satellite(anywhere(), anyRadius(), 1e6));
	return { satellites, fragments, places };
}

/** Builds the scene inside its element; returns what takes it down. */
export async function mount(host: HTMLElement): Promise<() => void> {
	const canvas = host.querySelector('canvas')!;
	const view = canvas.parentElement!;
	const player = host.querySelector<HTMLButtonElement>('[data-play]')!;
	const again = host.querySelector<HTMLButtonElement>('[data-again]')!;
	const heights = host.querySelector<HTMLSelectElement>('[name=height]')!;
	const input = (name: string) => host.querySelector<HTMLInputElement>(`[name=${name}]`)!;
	const [timeline, satellites, removed] = ['year', 'satellites', 'removed'].map(input);
	const out = (name: string) => host.querySelector<HTMLElement>(`[data-out="${name}"]`)!;
	const write = (name: string, value: number) => (out(name).textContent = Math.round(value).toLocaleString('en-GB'));

	const renderer = new THREE.WebGPURenderer({ canvas, antialias: true }); // WebGL 2 where there is no WebGPU
	await renderer.init();
	renderer.setClearColor('#0a1120');

	const year = uniform(0);
	const blue = swarm(Number(satellites.max), year, { color: '#7fb2e8', fresh: '#7fb2e8', size: 3.2 });
	const red = swarm(MOST, year, { color: '#ec6a4c', fresh: '#ffd9a8', size: 1.8 });
	const flash = flashes(MOST / 100, year);
	const scene = new THREE.Scene().add(earth(), red.sprite, blue.sprite, flash.sprite);

	const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
	const controls = new OrbitControls(camera, canvas);
	controls.enableZoom = false;
	controls.enablePan = false;
	canvas.style.touchAction = 'pan-y'; // a vertical swipe still scrolls the page

	// Draws only when something changed
	let queued = 0;
	const invalidate = () => (queued ||= requestAnimationFrame(render));
	function render() {
		queued = 0;
		renderer.render(scene, camera);
	}

	let seed = 1;
	let run: Run;
	function update() {
		const now = at(run, year.value);
		write('year', Math.floor(year.value));
		write('collisions', now.collisions);
		write('left', now.satellites);
		write('fragments', now.fragments);
		write('hits', hits(now.fragments * SMALLER, Number(heights.value) as Height, STATION.area));
		timeline.value = String(year.value);
		timeline.setAttribute('aria-valuetext', `Year ${out('year').textContent}: ${out('collisions').textContent} collisions, ${out('fragments').textContent} fragments`);
		invalidate();
	}
	/** Starts again from year 0, with the settings as they are */
	function restart() {
		const height = Number(heights.value) as Height;
		run = simulate({ height, satellites: satellites.valueAsNumber, removed: removed.valueAsNumber }, seed);
		const dots = stage(run, height, removed.valueAsNumber, seed);
		blue.fill(dots.satellites);
		red.fill(dots.fragments);
		flash.fill(dots.places);
		year.value = 0;
		update();
	}

	let playing = 0;
	function stop() {
		cancelAnimationFrame(playing);
		playing = 0;
		player.textContent = 'Play';
	}
	function play() {
		if (year.value >= YEARS) year.value = 0;
		player.textContent = 'Pause';
		let previous = performance.now();
		const step = (time: number) => {
			year.value = Math.min(YEARS, year.value + (Math.max(0, time - previous) / 1000) * YEARS_PER_SECOND);
			previous = time;
			update();
			if (year.value < YEARS) playing = requestAnimationFrame(step);
			else stop();
		};
		playing = requestAnimationFrame(step);
	}

	const events = new AbortController();
	const { signal } = events;
	player.addEventListener('click', () => (playing ? stop() : play()), { signal });
	again.addEventListener(
		'click',
		() => {
			seed++;
			restart();
			if (!playing) play();
		},
		{ signal }
	);
	timeline.addEventListener(
		'input',
		() => {
			stop();
			year.value = timeline.valueAsNumber;
			update();
		},
		{ signal }
	);
	heights.addEventListener('change', restart, { signal });
	for (const setting of [satellites, removed]) {
		const show = () => write(setting.name, setting.valueAsNumber);
		setting.addEventListener('input', show, { signal });
		setting.addEventListener('change', restart, { signal });
		show();
	}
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

	camera.position.setFromSphericalCoords(4.9, THREE.MathUtils.degToRad(66), THREE.MathUtils.degToRad(100));
	controls.update();
	restart();
	for (const control of host.querySelectorAll<HTMLButtonElement | HTMLInputElement | HTMLSelectElement>('button, input, select')) control.disabled = false;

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
