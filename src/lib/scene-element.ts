import { hasGraphicsCard } from './graphics';

/** What a scene module gives: it builds the scene inside its element, and returns what takes it down. */
export type Mount = (host: HTMLElement) => Promise<() => void>;

/** An element that loads its scene only when it comes near the screen. If it cannot start it says so, and shows its picture where it has one. */
export function defineScene(tag: string, load: () => Promise<{ mount: Mount }>) {
	class SceneElement extends HTMLElement {
		#dispose?: () => void;
		#observer?: IntersectionObserver;

		connectedCallback() {
			this.#observer = new IntersectionObserver(
				([entry]) => {
					if (!entry.isIntersecting) return;
					this.#observer?.disconnect();
					this.#start();
				},
				{ rootMargin: '300px' }
			);
			// The element itself has no box: its view does
			this.#observer.observe(this.querySelector('canvas')!.parentElement!);
		}

		disconnectedCallback() {
			this.#observer?.disconnect();
			this.#dispose?.();
		}

		async #start() {
			const status = this.querySelector<HTMLElement>('[data-status]')!;
			const picture = this.querySelector<HTMLElement>('[data-picture]');
			const settle = (text: string) => {
				status.textContent = text;
				if (!picture) return;
				this.toggleAttribute('data-still-picture', true);
				picture.hidden = false;
			};
			if (!(await hasGraphicsCard())) return settle(picture ? 'A picture of the scene, which needs a graphics card to move.' : 'The scene needs a graphics card.');
			try {
				const { mount } = await load();
				this.#dispose = await mount(this);
				status.hidden = true;
			} catch (error) {
				console.error(error);
				settle('The scene could not start: this browser has neither WebGPU nor WebGL 2.');
			}
		}
	}
	customElements.define(tag, SceneElement);
}
