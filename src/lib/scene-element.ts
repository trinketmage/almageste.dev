/** What a scene module gives: it builds the scene inside its element, and returns what takes it down. */
export type Mount = (host: HTMLElement) => Promise<() => void>;

/** An element that loads its scene only when it comes near the screen, and says so if it cannot start. */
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
			try {
				const { mount } = await load();
				this.#dispose = await mount(this);
				status.hidden = true;
			} catch (error) {
				console.error(error);
				status.textContent = 'The scene could not start: this browser has neither WebGPU nor WebGL 2.';
			}
		}
	}
	customElements.define(tag, SceneElement);
}
