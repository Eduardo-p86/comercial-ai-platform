(() => {
  const stage = document.querySelector('.pk-object')
  if (!stage) return
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const coarse = matchMedia('(pointer: coarse)').matches
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  let render, rig, camera, env, scene, vidRender, vidLayer, raf = 0, visible = true, failed = false
  let clock = 0, last = 0, angle = 0, dragging = false, startX = 0
  const cfg = JSON.parse(document.querySelector('#skr-commerce').textContent)
  const track = stage.closest('.cp-track')
  const screen = track.querySelector('.cp-screen')
  const materialBox = track.querySelector('.cp-material')
  const videoEl = track.querySelector('[data-cp-video]')
  const primaryImgEl = track.querySelector('.cp-primary')
  const videoGlCanvas = track.querySelector('.cp-video-gl')
  const buttons = [...track.querySelectorAll('[data-shot]')]
  const clamp = n => Math.min(1, Math.max(0, n))
  let reveal = 0
  let progress = 0, shot = -1, scrollFrame = 0, pointerX = 0, pointerY = 0
  let pageMouseX = window.innerWidth * 0.5, pageMouseY = window.innerHeight * 0.5
  let lastScrollY = window.scrollY || 0, scrollVel = 0

  document.documentElement.classList.add('cp-enhanced')
  document.querySelectorAll('video').forEach(v => { if (v.play) v.play().catch(() => {}) })

  function setProgress(value) {
    progress = clamp(value)
    reveal = clamp((progress - .10) / .46)
    track.style.setProperty('--reveal', reveal.toFixed(4))
    if (reveal > 0) resume()
    const mix = clamp((progress - 0.38) / 0.24)
    track.style.setProperty('--p', progress.toFixed(4))
    track.style.setProperty('--mix', mix.toFixed(4))
    const index = Number(progress >= 0.5)
    if (index === shot) return
    shot = index
    track.toggleAttribute('data-close', !!shot)
    track.querySelector('[data-inspect]').textContent = shot ? 'Girar o produto ↻' : 'Explorar em 3D ↗'
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === shot)))
    track.querySelector('.cp-intros p+p').setAttribute('aria-hidden', String(!shot))
    track.querySelector('.cp-detail-title').setAttribute('aria-hidden', String(!shot))
    track.querySelector('.cp-intros p').setAttribute('aria-hidden', String(!!shot))
  }

  const scrollRange = () => Math.max(0, track.offsetHeight - screen.offsetHeight)
  function syncScroll() {
    scrollFrame = 0
    if (reduce.matches) return
    const range = scrollRange()
    if (range) setProgress(-track.getBoundingClientRect().top / range)
  }
  function scheduleScroll() { if (!scrollFrame) scrollFrame = requestAnimationFrame(syncScroll) }
  window.addEventListener('scroll', scheduleScroll, { passive: true })
  window.addEventListener('resize', scheduleScroll)

  buttons.forEach((button, i) => button.addEventListener('click', () => {
    if (reduce.matches || !scrollRange()) setProgress(i)
    else window.scrollTo({ top: scrollY + track.getBoundingClientRect().top + i * scrollRange(), behavior: 'smooth' })
  }))
  track.querySelector('[data-inspect]').addEventListener('click', () => {
    if (shot) { angle += Math.PI / 3; resume() } else buttons[1].click()
  })

  const spread = document.querySelector('.cp-spread')
  if (spread) {
    const slides = [...spread.querySelectorAll('.cp-slides figure')]
    let current = 0
    for (const button of spread.querySelectorAll('[data-step]')) button.addEventListener('click', () => {
      current = (current + Number(button.dataset.step) + slides.length) % slides.length
      slides.forEach((slide, i) => {
        slide.toggleAttribute('data-active', i === current)
        slide.toggleAttribute('data-next', i === (current + 1) % slides.length)
      })
      spread.querySelector('output').textContent = (current + 1) + ' / ' + slides.length
    })
  }

  const chapters = [...document.querySelectorAll('.cp-chapter')]
  if (chapters.length) {
    const chapterObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => entry.target.toggleAttribute('data-active', entry.isIntersecting))
    }, { threshold: .34 })
    chapters.forEach(chapter => chapterObserver.observe(chapter))
  }

  const revealTargets = [...document.querySelectorAll('.cp-reveal')]
  if (revealTargets.length) {
    if (reduce.matches) { revealTargets.forEach(el => el.classList.add('is-in')) }
    else {
      const revealObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) { entry.target.classList.add('is-in'); revealObserver.unobserve(entry.target) }
        })
      }, { threshold: .18, rootMargin: '0px 0px -6% 0px' })
      revealTargets.forEach(el => revealObserver.observe(el))
    }
  }

  if (!reduce.matches) {
    const arts = [...document.querySelectorAll('.cp-chapter-art img, .cp-chapter-art video')]
    if (arts.length && 'IntersectionObserver' in window) {
      let parallaxFrame = 0
      const parallax = () => {
        parallaxFrame = 0
        for (const el of arts) {
          const rect = el.parentElement.getBoundingClientRect()
          if (rect.bottom < 0 || rect.top > innerHeight) continue
          const prog = (rect.top + rect.height / 2 - innerHeight / 2) / innerHeight
          el.style.transform = `translateY(${(prog * -7).toFixed(2)}%) scale(1.06)`
        }
      }
      const scheduleParallax = () => { if (!parallaxFrame) parallaxFrame = requestAnimationFrame(parallax) }
      window.addEventListener('scroll', scheduleParallax, { passive: true })
      window.addEventListener('resize', scheduleParallax)
      scheduleParallax()
    }
  }

  // Awwwards Magnetic Cursor Lens
  const cpCursor = document.querySelector('[data-cp-cursor]')
  if (cpCursor && !coarse && !reduce.matches && matchMedia('(hover: hover)').matches) {
    const lbl = cpCursor.querySelector('span')
    let cxC = -100, cyC = -100
    window.addEventListener('pointermove', e => {
      pageMouseX = e.clientX
      pageMouseY = e.clientY
      cpCursor.style.opacity = '1'
    }, { passive: true })
    document.addEventListener('pointerover', e => {
      const hit = e.target?.closest?.('.cp-model, [data-step], .cp-buy, .pk-action, [data-select], .cp-chapter-link, .cp-nav-action')
      if (!hit) { cpCursor.classList.remove('is-hot'); if (lbl) lbl.textContent = ''; return }
      cpCursor.classList.add('is-hot')
      if (lbl) lbl.textContent = hit.classList.contains('cp-model') ? '3D ↻' : hit.classList.contains('cp-buy') || hit.classList.contains('pk-action') ? 'AGENDAR' : '↗'
    })
    const stepCursor = () => {
      cxC += (pageMouseX - cxC) * 0.18
      cyC += (pageMouseY - cyC) * 0.18
      cpCursor.style.transform = `translate3d(${(cxC - 9).toFixed(1)}px,${(cyC - 9).toFixed(1)}px,0)`
      requestAnimationFrame(stepCursor)
    }
    requestAnimationFrame(stepCursor)
  } else {
    window.addEventListener('pointermove', e => { pageMouseX = e.clientX; pageMouseY = e.clientY }, { passive: true })
  }

  track.classList.toggle('cp-static', reduce.matches)
  syncScroll()
  setProgress(progress)

  const vendorSource = document.getElementById('pk-vendor')
  let loadingVendor = false
  function requestVendor() {
    if (loadingVendor) return
    loadingVendor = true
    const script = document.createElement('script')
    script.src = vendorSource.dataset.src
    script.onload = () => {
      loadingVendor = false
      if (window.SKR_MODELS) resume()
      else { failed = true; dispose() }
      script.remove()
    }
    script.onerror = () => { failed = true; dispose(); script.remove() }
    document.head.append(script)
  }

  function dispose() {
    cancelAnimationFrame(raf); raf = 0
    vidLayer?.dispose?.()
    vidRender?.dispose?.()
    materialBox?.classList.remove('cp-gl-ready')
    rig?.dispose(); env?.dispose(); render?.dispose()
    stage.classList.remove('pk-ready')
    track.classList.toggle('cp-static', failed || reduce.matches)
  }

  function initVideoShader() {
    if (!videoGlCanvas || !window.SKR_MODELS?.createVideoShaderLayer) return
    try {
      const T = window.THREE
      vidRender = new T.WebGLRenderer({ canvas: videoGlCanvas, alpha: true, antialias: !coarse, powerPreference: 'high-performance' })
      vidRender.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.25 : 1.75))
      vidRender.setClearColor(0, 0)
      vidRender.autoClear = true
      const shaderMode = cfg.shaderMode || track.getAttribute('data-shader-mode') || 'lando'
      const bgHex = getComputedStyle(track).getPropertyValue('--stock').trim() || '#111112'
      vidLayer = window.SKR_MODELS.createVideoShaderLayer(T, {
        videoEl: videoEl,
        fallbackImgEl: primaryImgEl,
        accent: cfg.accent || '#d2ff00',
        bgColor: bgHex,
        shaderMode: shaderMode,
        isDark: true,
        alpha: 0.96,
      })
      materialBox?.classList.add('cp-gl-ready')
    } catch {
      vidLayer = null
      vidRender = null
      materialBox?.classList.remove('cp-gl-ready')
    }
  }

  function init() {
    if (!canvas.getContext('webgl2', { alpha: true, antialias: !coarse })) throw new Error('WebGL indisponível')
    const source = document.getElementById('pk-vendor')
    if (!window.SKR_MODELS && source) {
      const script = document.createElement('script')
      script.text = source.textContent.replaceAll('<' + String.fromCharCode(92) + '/script', '</' + 'script')
      document.body.append(script)
      script.remove()
    }
    const T = window.THREE
    initVideoShader()
    render = new T.WebGLRenderer({ canvas, alpha: true, antialias: !coarse })
    const mobile = matchMedia('(max-width:760px)').matches
    render.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.35 : 1.8))
    render.toneMapping = T.NeutralToneMapping; render.toneMappingExposure = .91
    render.setClearColor(0, 0)
    camera = new T.PerspectiveCamera(31, 1, 0.1, 100)
    camera.position.set(0, 0, 4.4)
    scene = new T.Scene()
    const pm = new T.PMREMGenerator(render), room = new T.RoomEnvironment()
    env = pm.fromScene(room, 0.035); room.dispose(); pm.dispose()
    scene.environment = env.texture
    scene.add(new T.HemisphereLight(0xfff6df, 0x3c3441, .63))
    const key = new T.DirectionalLight(0xffefd9, 2.25); key.position.set(-3, 5, 6); scene.add(key)
    const rim = new T.DirectionalLight(0xcadfff, 1.65); rim.position.set(4, 2, -3); scene.add(rim)
    rig = window.SKR_MODELS.createModelRig(T, { mode: cfg.scene, accent: cfg.accent, accentDeep: cfg.accentDeep, initials: cfg.name.slice(0, 2), name: cfg.name, segment: cfg.segment, serifFont: 'Georgia' })
    rig.setGlass('dark'); scene.add(rig.pivot)
    stage.append(canvas)
  }

  function frame(now) {
    raf = 0
    if (!visible || document.hidden || reduce.matches || failed) return
    try {
      if (!window.SKR_MODELS && vendorSource?.dataset.src) { requestVendor(); return }
      if (!render) init()
      const dt = Math.min(0.05, (now - (last || now)) / 1000)
      clock += dt
      last = now
      const curSY = window.scrollY || 0
      scrollVel += (((curSY - lastScrollY) / Math.max(1, innerHeight)) * 3.2 - scrollVel) * (1 - Math.exp(-8 * dt))
      lastScrollY = curSY

      if (vidRender && vidLayer && videoGlCanvas && materialBox) {
        const mr = materialBox.getBoundingClientRect()
        const mw = Math.max(2, Math.round(mr.width)), mh = Math.max(2, Math.round(mr.height))
        if (videoGlCanvas.width !== Math.floor(mw * vidRender.getPixelRatio()) || videoGlCanvas.height !== Math.floor(mh * vidRender.getPixelRatio())) {
          vidRender.setSize(mw, mh, false)
        }
        vidLayer.uniforms.uTime.value = clock
        vidLayer.uniforms.uZoom.value = 1.04 + progress * 0.14
        vidLayer.uniforms.uAlpha.value = clamp(0.96 - reveal * 0.35, 0.3, 1)
        const boxRect = { left: 0, top: 0, right: mw, bottom: mh, width: mw, height: mh }
        vidLayer.render(vidRender, boxRect, mw, mh, pageMouseX - mr.left, pageMouseY - mr.top, dt, scrollVel)
      }

      if (reveal > 0) {
        const rect = stage.getBoundingClientRect(), w = Math.max(1, Math.round(rect.width)), h = Math.max(1, Math.round(rect.height))
        if (canvas.clientWidth !== w || canvas.width !== Math.floor(w * render.getPixelRatio()) || camera.aspect !== w / h) {
          render.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix()
        }
        const tilt = cfg.scene === 'pizza' || cfg.scene === 'coffee' ? .28 : .08
        rig.norm.rotation.set(rig.baseRotX + tilt * progress + pointerY * .06 + .025 * Math.sin(clock * .5), rig.baseRotY + angle + pointerX * .13 + .14 * Math.sin(clock * .55) + progress * .95, -.06 + progress * .09)
        rig.pivot.scale.setScalar(Math.min(1, camera.aspect) * (1.22 + progress * (cfg.scene === 'burger' ? .02 : .17)))
        rig.tick(clock, { zone: 'hero', p: progress, pulse: 0 })
        render.render(scene, camera); stage.classList.add('pk-ready')
      }
      raf = requestAnimationFrame(frame)
    } catch { failed = true; dispose() }
  }

  function resume() {
    if (visible && !document.hidden && !reduce.matches && !failed && !raf) { last = 0; raf = requestAnimationFrame(frame) }
    else if (!visible || document.hidden || reduce.matches) { cancelAnimationFrame(raf); raf = 0 }
  }

  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); failed = true; dispose() })
  stage.addEventListener('pointerdown', e => { if (!reveal) buttons[1].click(); dragging = true; startX = e.clientX; stage.setPointerCapture(e.pointerId) })
  stage.addEventListener('pointermove', e => { const r = stage.getBoundingClientRect(); pointerX = (e.clientX - r.left) / r.width - .5; pointerY = (e.clientY - r.top) / r.height - .5; if (dragging) { angle += (e.clientX - startX) * 0.012; startX = e.clientX } })
  stage.addEventListener('pointerleave', () => { pointerX = 0; pointerY = 0 })
  stage.addEventListener('lostpointercapture', () => { dragging = false })

  const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; resume() })
  observer.observe(track)
  document.addEventListener('visibilitychange', resume)
  reduce.addEventListener('change', () => { track.classList.toggle('cp-static', failed || reduce.matches); if (reduce.matches) stage.classList.remove('pk-ready'); scheduleScroll(); resume() })
  window.addEventListener('pagehide', event => { if (!event.persisted) { observer.disconnect(); dispose() } })
  resume()
})()
