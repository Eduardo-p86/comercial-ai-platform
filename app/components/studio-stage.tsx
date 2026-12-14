'use client'

import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { SiteTemplateMeta } from '@/lib/site-templates'
import { createAuroraLayer, createChromaCutoutRig, createModelRig, createParticleField } from '@/lib/site-3d-models'
import { getChromaVideoUrl } from '@/lib/site-chroma'
const THREE_WITH_EXTRAS = { ...THREE, RoundedBoxGeometry }
function initialsOf(label: string): string {
  const words = label.split(/\s+/).filter(w => /[a-zà-ÿ]/i.test(w) && !/^3d$/i.test(w))
  return (words.length >= 2 ? words[0][0] + words[1][0] : (words[0] || 'SK').slice(0, 2)).toUpperCase()
}

export default function StudioStage({activeMeta}:{activeMeta:SiteTemplateMeta}) {
  const stageBoxRef=useRef<HTMLDivElement>(null)
  const [webglAvailable,setWebglAvailable]=useState(true)
  useEffect(() => {
    const host = stageBoxRef.current
    if (!host) return
    let raf = 0

    host.innerHTML = ''
    const canvas = document.createElement('canvas')
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    canvas.style.display = 'block'
    canvas.style.cursor = 'grab'
    host.appendChild(canvas)

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: false,
      })
    } catch {
      setWebglAvailable(false)
      return
    }
    setWebglAvailable(true)
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setClearColor(0x000000, 0)
    renderer.toneMapping = THREE.NeutralToneMapping
    renderer.toneMappingExposure = 1.05
    renderer.outputColorSpace = THREE.SRGBColorSpace

    const scene = new THREE.Scene()
    const pmrem = new THREE.PMREMGenerator(renderer)
    const room=new RoomEnvironment()
    const env=pmrem.fromScene(room,0.035)
    room.dispose()
    scene.environment=env.texture
    scene.environmentIntensity = 0.9

    const CAM_Z = 12
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100)
    camera.position.set(0, 0, CAM_Z)

    const L = activeMeta.lando
    scene.add(new THREE.HemisphereLight(0xffffff, 0x222222, 0.6))
    const key = new THREE.DirectionalLight(0xffffff, 2.2)
    key.position.set(4, 6, 6)
    scene.add(key)
    const rim = new THREE.PointLight(new THREE.Color(L.accent), 46, 30, 1.6)
    rim.position.set(-5, 2, -3)
    scene.add(rim)
    const fill = new THREE.PointLight(new THREE.Color(L.accent), 16, 30, 1.6)
    fill.position.set(4, -3, 4)
    scene.add(fill)

    // mesmos modelos dos sites gerados (lib/site-3d-models.js), usando recorte chroma key 3D quando disponível
    const chromaUrl = getChromaVideoUrl(activeMeta.sceneMode)
    const rigOpts = {
      mode: activeMeta.sceneMode,
      accent: L.accent,
      accentDeep: L.accentDeep,
      initials: initialsOf(activeMeta.shortLabel),
      name: activeMeta.shortLabel.replace(/\s*3D$/i, ''),
      segment: activeMeta.segment,
      serifFont: activeMeta.type.serif,
    }
    const rig = chromaUrl
      ? createChromaCutoutRig(THREE_WITH_EXTRAS, { ...rigOpts, chromaUrl })
      : createModelRig(THREE_WITH_EXTRAS, rigOpts)
    rig.setGlass('dark')
    scene.add(rig.pivot)
    // poeira na GPU + fundo GLSL (skills particle-system e shader-glsl)
    const dust = createParticleField(THREE, L, 520)
    dust.setTheme('dark')
    dust.uniforms.uPixelRatio.value = renderer.getPixelRatio()
    rig.pivot.add(dust.points)
    const aurora = createAuroraLayer(THREE, L)
    aurora.setTheme('dark')
    renderer.autoClear = false

    let lastW = 0
    let lastH = 0
    const resize = () => {
      const box = host.getBoundingClientRect()
      const w = Math.max(300, Math.round(box.width))
      const h = Math.max(300, Math.round(box.height))
      if (w !== lastW || h !== lastH) {
        lastW = w
        lastH = h
        renderer.setSize(w, h, false)
        camera.aspect = w / h
        camera.updateProjectionMatrix()
      }
    }
    resize()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null
    if (ro) ro.observe(host)
    window.addEventListener('resize', resize)

    let mx = 0
    let my = 0
    let px = 0
    let py = 0
    let dragX = 0
    let dragY = 0
    let dragging = false
    let lx = 0
    let ly = 0

    const onDown = (e: PointerEvent) => {
      dragging = true
      lx = e.clientX
      ly = e.clientY
    }
    const onUp = () => { dragging = false }
    const onMove = (e: PointerEvent) => {
      mx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2
      my = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2
      px = e.clientX
      py = e.clientY
      if (dragging) {
        dragY += (e.clientX - lx) * 0.01
        dragX += (e.clientY - ly) * 0.01
        lx = e.clientX
        ly = e.clientY
      }
    }

    canvas.addEventListener('pointerdown', onDown)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointermove', onMove, { passive: true })

    const started = performance.now()
    let rotX = rig.baseRotX
    let rotY = rig.baseRotY
    let smx = 0
    let smy = 0
    const loop = () => {
      resize()
      const t = reducedMotion ? 0 : (performance.now() - started) / 1000
      smx += (mx - smx) * 0.06
      smy += (my - smy) * 0.06
      if (!dragging) {
        dragX *= 0.94
        dragY *= 0.985
      }
      const worldH = 2 * Math.tan((camera.fov * Math.PI) / 360) * CAM_Z
      const worldW = worldH * camera.aspect
      const radius = Math.min(worldH, worldW) * 0.42 * rig.fit
      rig.pivot.position.set(0, Math.sin(t * 1.1) * 0.035 * radius, 0)
      rig.pivot.scale.setScalar(radius)
      const ty = rig.isChroma
        ? rig.baseRotY + Math.sin(t * 0.65) * 0.16 + Math.max(-0.34, Math.min(0.34, smx * 0.28 + Math.sin(dragY * 0.85) * 0.28))
        : rig.baseRotY + t * 0.35 + smx * 0.5 + dragY
      const tx = rig.isChroma
        ? rig.baseRotX + Math.sin(t * 0.45) * 0.05 + Math.max(-0.22, Math.min(0.22, smy * 0.18 + Math.sin(dragX * 0.85) * 0.18))
        : rig.baseRotX + Math.sin(t * 0.5) * 0.1 + smy * 0.2 + dragX
      rotY += (ty - rotY) * 0.08
      rotX += (tx - rotX) * 0.08
      rig.norm.rotation.set(rotX, rotY, 0)
      // abre e fecha em ciclo (cloche, vento do tecido)
      rig.tick(t, { zone: 'stage', p: (Math.sin(t * 0.6 - Math.PI / 2) + 1) * 0.33, pulse: 0 })
      rim.position.x = -5 + smx * 2
      dust.uniforms.uTime.value = t
      aurora.uniforms.uTime.value = t
      const box = canvas.getBoundingClientRect()
      const full = { left: 0, top: 0, right: lastW, bottom: lastH, width: lastW, height: lastH }
      renderer.setScissorTest(false)
      renderer.setViewport(0, 0, lastW, lastH)
      renderer.clear()
      // máscara maior que a caixa: a nebulosa preenche o palco inteiro em volta do modelo
      const focus = { left: -0.2 * lastW, top: -0.2 * lastH, width: 1.4 * lastW, height: 1.4 * lastH }
      aurora.render(renderer, full, lastW, lastH, px - box.left, py - box.top, focus)
      renderer.setScissorTest(false)
      renderer.setViewport(0, 0, lastW, lastH)
      renderer.render(scene, camera)
      if (!reducedMotion) raf = requestAnimationFrame(loop)
    }
    const observer=new IntersectionObserver(([entry])=>{cancelAnimationFrame(raf);if(entry.isIntersecting) loop()})
    observer.observe(host)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(raf)
      if (ro) ro.disconnect()
      window.removeEventListener('resize', resize)
      canvas.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointermove', onMove)
      rig.dispose()
      dust.dispose()
      aurora.dispose()
      env.dispose()
      pmrem.dispose()
      renderer.dispose()
      host.innerHTML = ''
    }
  }, [activeMeta])

  return <div className="sl-stage-area"><div ref={stageBoxRef} className="sl-stage-host"/>{!webglAvailable && <img alt={activeMeta.modelLabel} className="sl-stage-image" src={'/template-posters/'+activeMeta.id+'.webp'}/>}</div>
}
