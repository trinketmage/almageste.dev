/** The paths of the planets as threads of light, which wind round whoever is taken to stand still: the Earth, or the Sun. */
import * as THREE from 'three/webgpu';
import { color, cos, float, hash, instancedBufferAttribute, instanceIndex, mix, screenUV, sin, smoothstep, uniform, uv, vec2, vec3 } from 'three/tsl';
import stars from '../../data/stars.json';
import { backwards, seen, wanderers, type Wanderer } from '../../lib/wanderers';
import { openStage } from './stage';

const WHOLE = 5; // what has to fit in the view to see every path
const YEARS_PER_SECOND = 0.16;
const TOP = 1.5; // where the planets are; their paths sink below as they age
const SINK = 0.115; // a year
const DUST = 300_000;
const TILT = THREE.MathUtils.degToRad(23.4393); // of the Earth's axis, between the two ways to measure the sky

const LOOKS: Record<Wanderer['name'], { young: string; old: string; size: number }> = {
	Sun: { young: '#ffc861', old: '#a8480f', size: 0.5 },
	Mercury: { young: '#d5dcf0', old: '#39477e', size: 0.13 },
	Venus: { young: '#fff1c4', old: '#8b6420', size: 0.19 },
	Earth: { young: '#7fb8ff', old: '#1c3f86', size: 0.2 },
	Mars: { young: '#ff8350', old: '#7a1f12', size: 0.16 },
	Jupiter: { young: '#f3cf97', old: '#6b4418', size: 0.24 },
	Saturn: { young: '#e6c35c', old: '#5b4410', size: 0.22 },
} as Record<Wanderer['name'], { young: string; old: string; size: number }>;

/** The inner paths cross each other so often that together they would outshine the rest */
const STRENGTH: Partial<Record<Wanderer['name'], number>> = { Sun: 0.4, Earth: 0.5, Mercury: 0.35, Venus: 0.42, Mars: 0.7 };

type Value = ReturnType<typeof uniform<'float', number>>;

/** What another page can change, to tell a story of its own with the same scene */
interface Story {
	/** This planet alone, with the Earth and the Sun */
	only?: Wanderer['name'];
	/** Years a second */
	pace?: number;
	/** The colour of a path where its planet goes backwards */
	red?: string;
	/** Called at each turn of that planet, and while the centre moves: 1 is the Earth, 0 the Sun */
	tell?(goesBack: boolean, from: number): void;
}

/** One path, as dust. The graphics card works out where every grain is, from its age alone. */
function thread(body: Wanderer, earth: Wanderer, count: number, strength: number, now: Value, from: Value, grown: Value, red?: string) {
	const lit = uniform(1);
	const { young, old } = LOOKS[body.name];
	const chance = (seed: number) => hash(instanceIndex.add(seed * 400_009));

	const share = float(instanceIndex).add(chance(1)).div(count);
	const age = share.mul(body.trail);
	const time = now.sub(age);
	const around = (one: Wanderer) => {
		const angle = time.mul(one.speed).add(one.start);
		return vec2(cos(angle), sin(angle)).mul(one.radius);
	};
	const along = (one: Wanderer) => {
		const { x, y } = around(one);
		return vec2(y.negate(), x).mul(one.speed);
	};
	const seenAt = around(body).sub(around(earth).mul(from));
	const place = seenAt.mul(body.scale);
	const going = along(body).sub(along(earth).mul(from));
	const back = red ? seenAt.x.mul(going.y).sub(seenAt.y.mul(going.x)).lessThan(0).select(1, 0) : float(0);

	// Most grains keep to the thread, and a few float about it
	const stray = chance(2).pow(14).mul(0.3).add(share.mul(0.012)).add(0.005);
	const off = vec3(chance(3), chance(4), chance(5)).sub(0.5).mul(stray);
	const material = new THREE.PointsNodeMaterial({ transparent: true, depthWrite: false, sizeAttenuation: false, blending: THREE.AdditiveBlending });
	material.positionNode = vec3(place.x, float(TOP).sub(age.mul(SINK)), place.y.negate()).add(off);
	const twinkle = sin(now.mul(chance(6).mul(30).add(12)).add(chance(7).mul(6.3))).mul(0.35).add(0.75);
	material.sizeNode = mix(2.3, 1.25, share).add(back.mul(0.8)).mul(share.lessThan(grown).select(1, 0));
	material.colorNode = mix(mix(color(young), color(old), smoothstep(0, 0.75, share)), color(red ?? young), back);
	const round = smoothstep(0.5, 0.15, uv().sub(0.5).length());
	material.opacityNode = round.mul(twinkle).mul(share.oneMinus().pow(1.3).mul(0.5).add(mix(0.05, 0.4, back))).mul(lit).mul(strength);

	const sprite = new THREE.Sprite(material);
	sprite.count = count;
	sprite.frustumCulled = false;
	return { sprite, lit };
}

/** The body itself: a small disc in a halo */
function lamp({ name }: Wanderer) {
	const { young, size } = LOOKS[name];
	const lit = uniform(1);
	const away = uv().sub(0.5).length().mul(2);
	const material = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
	material.colorNode = mix(color(young), vec3(1, 0.98, 0.94), smoothstep(0.3, 0.1, away)).mul(1.6);
	material.opacityNode = smoothstep(0.24, 0.18, away).add(smoothstep(1, 0, away).pow(3).mul(0.5)).mul(lit);
	const sprite = new THREE.Sprite(material);
	sprite.scale.setScalar(size);
	return { sprite, lit };
}

/** The stars of the chart on the home page, where they really are, with the path of the Sun level */
function sky() {
	const values = new THREE.InstancedBufferAttribute(new Float32Array(stars.length * 4), 4);
	stars.forEach(([, ra, dec, magnitude], i) => {
		const [a, d] = [ra, dec].map(THREE.MathUtils.degToRad);
		const [x, y, z] = [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
		const [along, up] = [y * Math.cos(TILT) + z * Math.sin(TILT), z * Math.cos(TILT) - y * Math.sin(TILT)];
		values.setXYZW(i, x * 90, up * 90, -along * 90, magnitude);
	});
	const star = instancedBufferAttribute<'vec4'>(values, 'vec4');
	const material = new THREE.PointsNodeMaterial({ transparent: true, depthWrite: false, sizeAttenuation: false, blending: THREE.AdditiveBlending });
	const bright = smoothstep(5, -1, star.w);
	material.positionNode = star.xyz;
	material.sizeNode = bright.mul(4).add(1.2);
	material.colorNode = vec3(0.78, 0.85, 1);
	material.opacityNode = smoothstep(0.5, 0.2, uv().sub(0.5).length()).mul(bright.mul(0.75).add(0.12));
	const sprite = new THREE.Sprite(material);
	sprite.count = stars.length;
	sprite.frustumCulled = false;
	return sprite;
}

export async function mount(host: HTMLElement, { only, pace = YEARS_PER_SECOND, red, tell }: Story = {}): Promise<() => void> {
	const slider = host.querySelector<HTMLInputElement>('[name=from]')!;
	const still = host.querySelector<HTMLElement>('[data-still]')!;
	const choices = [...host.querySelectorAll<HTMLInputElement>('[name=planet]')];

	const bodies = wanderers(new Date()).filter(({ name }) => !only || ['Sun', 'Earth', only].includes(name));
	const earth = bodies.find(({ name }) => name === 'Earth')!;
	const alone = bodies.find(({ name }) => name === only);
	/** What has to fit in the view. Seen from the Sun a path is smaller than seen from the Earth */
	const extent = (body: Wanderer | undefined, from: number) => (body ? Math.max(only ? 1 : 1.35, (body.radius + from) * body.scale) * (only ? 1.07 : 1.16) : WHOLE);

	const stage = await openStage(host, {
		camera: { distance: 15, polar: only ? 0.5 : 0.9, azimuth: 0.5, target: only ? [0, TOP, 0] : [0, 0.35, 0] },
		radius: extent(alone, 1),
		glow: { strength: 0.34, radius: 0.5, threshold: 0.1 },
	});
	const { scene, camera, controls, view, middle, signal } = stage;
	scene.backgroundNode = mix(color('#101c46'), color('#04060f'), smoothstep(0, 0.75, screenUV.sub(middle).length()));
	scene.add(sky());

	const [now, from, grown] = [uniform(0), uniform(1), uniform(0)];
	// As much dust on every centimetre of every path
	const lengths = bodies.map(({ speed, radius, trail, scale }) => (speed * radius + 2 * Math.PI) * trail * scale);
	const whole = lengths.reduce((sum, length) => sum + length);
	const parts = bodies.map((body, i) => {
		const count = Math.max(6000, Math.round((DUST * (only ? 0.3 : 1) * stage.share * lengths[i]) / whole));
		const path = thread(body, earth, Math.round(count), STRENGTH[body.name] ?? 1, now, from, grown, body === alone ? red : undefined);
		const head = lamp(body);
		scene.add(path.sprite, head.sprite);
		return { body, path, head, label: host.querySelector<HTMLElement>(`[data-label="${body.name}"]`)!, light: 1 };
	});

	// Names are placed in this order, and one that would cover another is left out
	const order = ['Earth', 'Sun', 'Saturn', 'Jupiter', 'Mars', 'Venus', 'Mercury'];
	const inOrder = parts.toSorted((a, b) => order.indexOf(a.body.name) - order.indexOf(b.body.name));
	const chosen = () => only ?? choices.find(({ checked }) => checked)?.value ?? 'all';
	const point = new THREE.Vector3();
	/** One path alone is seen from closer and higher, until the reader takes the camera */
	let height: number | undefined;
	let size = extent(alone, 1);
	const place = new THREE.Spherical();
	function approach(ease: number) {
		const wanted = extent(parts.find(({ body }) => body.name === chosen())?.body, from.value);
		if (Math.abs(wanted - size) > 1e-3) stage.fit((size += (wanted - size) * ease * 0.6));
		if (height === undefined) return;
		place.setFromVector3(camera.position.clone().sub(controls.target));
		if (Math.abs(height - place.phi) < 1e-3) height = undefined;
		else {
			place.phi += (height - place.phi) * ease * 0.6;
			camera.position.setFromSpherical(place).add(controls.target);
			camera.lookAt(controls.target);
		}
	}
	function frame(seconds: number, playing: boolean) {
		if (playing) now.value += seconds * pace;
		grown.value = playing || grown.value > 0 ? Math.min(1, grown.value + seconds / 2.5) : 1;
		const ease = 1 - Math.exp(-seconds * 5);
		from.value += (1 - slider.valueAsNumber - from.value) * ease;
		approach(ease);
		const { clientWidth: w, clientHeight: h } = view;
		const taken: [number, number, number][] = [];
		let sun = 0;
		for (const part of inOrder) {
			const { body, path, head, label } = part;
			const [x, y] = seen(body, earth, now.value, from.value);
			head.sprite.position.set(x * body.scale, TOP, -y * body.scale);
			const wanted = ['all', body.name].includes(chosen()) ? 1 : ['Sun', 'Earth'].includes(body.name) ? (only ? 0.8 : 0.4) : 0.012;
			part.light += (wanted - part.light) * ease;
			path.lit.value = part.light;
			head.lit.value = Math.max(0.12, part.light);
			point.copy(head.sprite.position).project(camera);
			const [at, top] = [((point.x + 1) / 2) * w, ((1 - point.y) / 2) * h - 8];
			if (body.name === 'Sun') sun = at;
			// After the planet, or before it where there is no room or where its name would cover the Sun
			const wide = label.offsetWidth;
			const after = at + 10 + wide < w - 4 && !(body === alone && at < sun);
			const left = after ? at + 10 : at - 10 - wide;
			const right = left + wide;
			const free = part.light > 0.5 && taken.every(([l, t, r]) => right < l || left > r || Math.abs(top - t) > 18);
			if (free) taken.push([left, top, right]);
			label.style.transform = `translate(${left}px, ${top}px)`;
			label.style.opacity = free ? '1' : '0';
		}
		if (alone) tell?.(backwards(alone, earth, now.value, from.value), from.value);
	}

	const settle = () => stage.wake(2.5);
	slider.addEventListener(
		'input',
		() => {
			const value = slider.valueAsNumber;
			still.textContent = value < 0.02 ? 'The Earth stands still' : value > 0.98 ? 'The Sun stands still' : 'Between the two';
			slider.setAttribute('aria-valuetext', still.textContent);
			settle();
		},
		{ signal }
	);
	for (const choice of choices) {
		choice.addEventListener(
			'change',
			() => {
				height = choice.value === 'all' ? 0.9 : 0.42;
				settle();
			},
			{ signal }
		);
	}
	controls.addEventListener('start', () => (height = undefined));
	for (const { label } of parts) label.hidden = false;
	stage.start(frame);
	return stage.close;
}
