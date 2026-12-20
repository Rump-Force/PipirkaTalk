
;(() => {
	'use strict'

	/* ======================================================================
	 * 1. HEADER SCROLL STATE
	 * ====================================================================== */
	const header = document.querySelector('.header')
	if (header) {
		let ticking = false

		const updateHeader = () => {
			const scrolled = window.scrollY > 60
			header.dataset.scrolled = scrolled ? 'true' : 'false'
			ticking = false
		}

		window.addEventListener(
			'scroll',
			() => {
				if (!ticking) {
					requestAnimationFrame(updateHeader)
					ticking = true
				}
			},
			{ passive: true },
		)

		updateHeader()
	}

	/* ======================================================================
	 * 2. CLONE NAV: .header__nav → .mobile-menu__nav
	 *    Единый источник правды — десктопное меню.
	 *    Мобильное генерируется из него, чтобы не дублировать разметку.
	 *    ВАЖНО: должно выполняться ДО инициализации мобильного меню (п.3),
	 *    иначе обработчики и tabindex не увидят новые ссылки.
	 * ====================================================================== */
	const headerNav = document.querySelector('.header__nav')
	const mobileNav = document.querySelector('.mobile-menu__nav')

	if (headerNav && mobileNav) {
		const desktopLinks = headerNav.querySelectorAll('.nav__link')

		// Очищаем контейнер (на случай если в HTML остались статичные ссылки)
		mobileNav.innerHTML = ''

		desktopLinks.forEach(link => {
			const isCurrent = link.classList.contains('nav__link--current')
			const href = link.getAttribute('href') || '#'

			// Берём текст первого span, который НЕ underline
			const labelEl = link.querySelector('span:not(.nav__underline)')
			const label = (labelEl ? labelEl.textContent : link.textContent).trim()

			// Собираем мобильную ссылку
			const mobileLink = document.createElement('a')
			mobileLink.className = 'mobile-menu__link' + (isCurrent ? ' mobile-menu__link--current' : '')
			mobileLink.href = href
			mobileLink.tabIndex = -1 // меню по умолчанию скрыто

			if (isCurrent) {
				mobileLink.setAttribute('aria-current', 'page')
			}

			const labelSpan = document.createElement('span')
			labelSpan.textContent = label

			const arrowSpan = document.createElement('span')
			arrowSpan.className = 'mobile-menu__arrow'
			arrowSpan.setAttribute('aria-hidden', 'true')
			arrowSpan.textContent = '→'

			mobileLink.append(labelSpan, arrowSpan)
			mobileNav.appendChild(mobileLink)
		})
	}

	/* ======================================================================
	 * 3. MOBILE MENU
	 *    Открытие/закрытие бургер-меню + a11y + блокировка скролла.
	 *    Выполняется ПОСЛЕ п.2 — ссылки уже в DOM.
	 * ====================================================================== */
	const burger = document.querySelector('.burger')
	const mobileMenu = document.getElementById('mobile-menu')

	if (burger && mobileMenu) {
		const menuLinks = mobileMenu.querySelectorAll('a, button')
		const backdrop = mobileMenu.querySelector('.mobile-menu__backdrop')
		const firstFocusable = mobileMenu.querySelector('a, button')

		const setTabIndex = value => {
			menuLinks.forEach(el => {
				el.tabIndex = value
			})
		}

		const openMenu = () => {
			burger.setAttribute('aria-expanded', 'true')
			burger.setAttribute('aria-label', 'Закрыть меню')
			mobileMenu.classList.add('mobile-menu--open')
			mobileMenu.setAttribute('aria-hidden', 'false')
			document.body.style.overflow = 'hidden'
			setTabIndex(0)
			requestAnimationFrame(() => {
				if (firstFocusable) firstFocusable.focus()
			})
		}

		const closeMenu = () => {
			burger.setAttribute('aria-expanded', 'false')
			burger.setAttribute('aria-label', 'Открыть меню')
			mobileMenu.classList.remove('mobile-menu--open')
			mobileMenu.setAttribute('aria-hidden', 'true')
			document.body.style.overflow = ''
			setTabIndex(-1)
			burger.focus()
		}

		burger.addEventListener('click', () => {
			const isOpen = burger.getAttribute('aria-expanded') === 'true'
			isOpen ? closeMenu() : openMenu()
		})

		// Делегирование: клик по любой ссылке внутри меню закрывает его.
		// Работает и для ссылок, добавленных динамически.
		mobileMenu.addEventListener('click', e => {
			if (e.target.closest('a')) {
				closeMenu()
			}
		})

		if (backdrop) backdrop.addEventListener('click', closeMenu)

		document.addEventListener('keydown', e => {
			if (e.key === 'Escape' && burger.getAttribute('aria-expanded') === 'true') {
				closeMenu()
			}
		})

		const desktopMq = window.matchMedia('(min-width: 48rem)')
		const onDesktopChange = e => {
			if (e.matches && burger.getAttribute('aria-expanded') === 'true') {
				closeMenu()
			}
		}
		if (desktopMq.addEventListener) {
			desktopMq.addEventListener('change', onDesktopChange)
		} else if (desktopMq.addListener) {
			desktopMq.addListener(onDesktopChange)
		}

		setTabIndex(-1)
	}

	/* ======================================================================
	 * 4. BUTTON GLOW EFFECT (Huly-style)
	 * ====================================================================== */
	document.querySelectorAll('[data-btn]').forEach(btn => {
		const glow = btn.querySelector('[data-glow]')
		if (!glow) return

		const wrap = btn.closest('.btn-wrap')
		const haloNormal = wrap ? wrap.querySelector('.btn-wrap__halo--normal') : null
		const haloMirrored = wrap ? wrap.querySelector('.btn-wrap__halo--mirrored') : null

		let currentX = 0
		let targetX = 0
		let rafId = null

		let buttonW = btn.offsetWidth
		let glowW = glow.offsetWidth

		const lerp = (a, b, t) => a + (b - a) * t
		const getOffset = () => (buttonW - glowW) / 2

		const tick = () => {
			currentX = lerp(currentX, targetX, 0.18)
			glow.style.transform = `translateX(${currentX.toFixed(2)}px)`
			if (Math.abs(currentX - targetX) > 0.25) {
				rafId = requestAnimationFrame(tick)
			} else {
				rafId = null
			}
		}

		const startLoop = () => {
			if (!rafId) rafId = requestAnimationFrame(tick)
		}

		const updateHalo = ratio => {
			const normalOp = 0.05 + 0.73 * ratio
			const mirroredOp = 0.78 - 0.73 * ratio
			if (haloNormal) haloNormal.style.opacity = normalOp.toFixed(3)
			if (haloMirrored) haloMirrored.style.opacity = mirroredOp.toFixed(3)
		}

		const onMove = e => {
			const rect = btn.getBoundingClientRect()
			const ratio = (e.clientX - rect.left) / rect.width
			const clamped = Math.min(1, Math.max(0, ratio))

			targetX = (clamped - 0.5) * buttonW + getOffset()
			startLoop()
			updateHalo(clamped)
		}

		const onEnter = e => {
			buttonW = btn.offsetWidth
			glowW = glow.offsetWidth
			onMove(e)
		}

		const initOffset = getOffset()
		currentX = initOffset
		targetX = initOffset
		glow.style.transform = `translateX(${initOffset}px)`
		updateHalo(0.5)

		btn.addEventListener('pointerenter', onEnter)
		btn.addEventListener('pointermove', onMove)
	})

	/* ======================================================================
	 * 5. RESIZE: пере-центрируем свечения (debounced)
	 * ====================================================================== */
	let resizeTimer
	window.addEventListener('resize', () => {
		clearTimeout(resizeTimer)
		resizeTimer = setTimeout(() => {
			document.querySelectorAll('[data-btn]').forEach(btn => {
				const glow = btn.querySelector('[data-glow]')
				if (!glow) return
				const offset = (btn.offsetWidth - glow.offsetWidth) / 2
				glow.style.transform = `translateX(${offset}px)`
			})
		}, 150)
	})
})()
