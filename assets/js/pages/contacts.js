/* ==========================================================================
    Страница «Контакты».
 ========================================================================== */
window.PTContacts = (() => {
	'use strict'

	const init = root => {
		if (!root || root.dataset.ptContactsReady) return null
		root.dataset.ptContactsReady = '1'

		const cleanups = []
		const on = (t, ev, fn, opts) => {
			t.addEventListener(ev, fn, opts)
			cleanups.push(() => t.removeEventListener(ev, fn, opts))
		}
		const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
		const fine = window.matchMedia('(hover: hover) and (pointer: fine)')
		const rafStops = []

		/* ---------- 01 · Появление: hero по входу секции, остальное поэлементно ---------- */
		const hero = root.querySelector('.pt-contacts__hero')
		const items = Array.from(root.querySelectorAll('[data-pt-reveal]')).filter(
			el => !hero || !hero.contains(el),
		)

		if ('IntersectionObserver' in window && !reduce.matches) {
			root.classList.add('is-armed')

			const heroIo = new IntersectionObserver(
				([entry]) => {
					if (entry.isIntersecting) {
						root.classList.add('is-inview')
						heroIo.disconnect()
					}
				},
				{ threshold: 0.05 },
			)
			heroIo.observe(hero || root)
			cleanups.push(() => heroIo.disconnect())

			const itemIo = new IntersectionObserver(
				entries => {
					entries.forEach(entry => {
						if (entry.isIntersecting) {
							entry.target.classList.add('is-shown')
							itemIo.unobserve(entry.target)
						}
					})
				},
				{ threshold: 0.14, rootMargin: '0px 0px -40px' },
			)
			items.forEach(el => itemIo.observe(el))
			cleanups.push(() => itemIo.disconnect())
		} else {
			root.classList.add('is-inview')
			items.forEach(el => el.classList.add('is-shown'))
		}

		/* ---------- 02 · Наклон сцен: один rAF на сцену, мягкий lerp ---------- */
		const attachTilt = (stage, area, ampX, ampY) => {
			if (!stage || !area || !fine.matches || reduce.matches) return
			let rx = 0,
				ry = 0,
				trx = 0,
				try_ = 0,
				hovering = false,
				raf = 0

			const tick = () => {
				rx += (trx - rx) * 0.065
				ry += (try_ - ry) * 0.065
				stage.style.setProperty('--rx', rx.toFixed(3) + 'deg')
				stage.style.setProperty('--ry', ry.toFixed(3) + 'deg')
				const settled = Math.abs(trx - rx) < 0.015 && Math.abs(try_ - ry) < 0.015
				if (!settled || hovering) {
					raf = requestAnimationFrame(tick)
				} else {
					raf = 0
					rx = trx
					ry = try_
					stage.style.setProperty('--rx', rx.toFixed(3) + 'deg')
					stage.style.setProperty('--ry', ry.toFixed(3) + 'deg')
				}
			}
			const start = () => {
				if (!raf) raf = requestAnimationFrame(tick)
			}

			on(area, 'pointermove', e => {
				const r = area.getBoundingClientRect()
				if (!r.width || !r.height) return
				try_ = ((e.clientX - r.left) / r.width - 0.5) * ampX
				trx = -((e.clientY - r.top) / r.height - 0.5) * ampY
				hovering = true
				start()
			})
			on(area, 'pointerleave', () => {
				hovering = false
				trx = 0
				try_ = 0
				start()
			})
			rafStops.push(() => {
				if (raf) cancelAnimationFrame(raf)
				raf = 0
			})
		}

		attachTilt(
			root.querySelector('.pt-contacts__hero [data-pt-stage]'),
			root.querySelector('.pt-contacts__hero-art'),
			15,
			10,
		)
		attachTilt(
			root.querySelector('.pt-contacts__stage--idea'),
			root.querySelector('.pt-contacts__idea-art'),
			13,
			9,
		)
		attachTilt(
			root.querySelector('.pt-contacts__stage--issue'),
			root.querySelector('.pt-contacts__issue-art'),
			13,
			9,
		)

		/* ---------- 03 · Световое пятно на панелях ---------- */
		if (fine.matches) {
			root.querySelectorAll('[data-pt-spot]').forEach(panel => {
				let raf = 0,
					mx = 50,
					my = 20
				const paint = () => {
					raf = 0
					panel.style.setProperty('--mx', mx.toFixed(1) + '%')
					panel.style.setProperty('--my', my.toFixed(1) + '%')
				}
				on(panel, 'pointermove', e => {
					const r = panel.getBoundingClientRect()
					if (!r.width || !r.height) return
					mx = ((e.clientX - r.left) / r.width) * 100
					my = ((e.clientY - r.top) / r.height) * 100
					if (!raf) raf = requestAnimationFrame(paint)
				})
				rafStops.push(() => {
					if (raf) cancelAnimationFrame(raf)
					raf = 0
				})
			})
		}

		/* ---------- API ---------- */
		const destroy = () => {
			cleanups.forEach(fn => fn())
			rafStops.forEach(fn => fn())
			root.classList.remove('is-armed', 'is-inview')
			items.forEach(el => el.classList.remove('is-shown'))
			root.querySelectorAll('[data-pt-stage]').forEach(s => {
				s.style.removeProperty('--rx')
				s.style.removeProperty('--ry')
			})
			delete root.dataset.ptContactsReady
		}
		return { destroy }
	}

	return { init }
})()
;(() => {
	const root = document.querySelector('[data-pt-contacts]')
	if (root) window.ptContacts = window.PTContacts.init(root)
})()
