(() => {
  const stage = document.querySelector('.pk-object')
  if (!stage) return
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden','true')
  let render, rig, camera, env, scene, raf=0, visible=false, failed=false, clock=0, last=0, angle=0, dragging=false, startX=0
  const cfg = JSON.parse(document.querySelector('#skr-commerce').textContent)
  const track = stage.closest('.cp-track')
  const screen = track.querySelector('.cp-screen')
  const buttons = [...track.querySelectorAll('[data-shot]')]
  const clamp = n => Math.min(1, Math.max(0, n))
  let reveal = 0
  let progress = 0, shot = -1, scrollFrame = 0, pointerX = 0, pointerY = 0
  document.documentElement.classList.add('cp-enhanced')
  function setProgress(value) {
    progress = clamp(value)
    reveal = clamp((progress - .10) / .46)
    track.style.setProperty('--reveal',reveal.toFixed(4))
    if (reveal>0) resume()
    const mix = clamp((progress - 0.38) / 0.24)
    track.style.setProperty('--p', progress.toFixed(4))
    track.style.setProperty('--mix', mix.toFixed(4))
    const index = Number(progress >= 0.5)
    if (index === shot) return
    shot = index
    track.toggleAttribute('data-close',!!shot)
    track.querySelector('[data-inspect]').textContent = shot ? 'Girar o produto ↻' : 'Explorar em 3D ↗'
    buttons.forEach((button,i) => button.setAttribute('aria-pressed', String(i === shot)))
    track.querySelector('.cp-intros p+p').setAttribute('aria-hidden', String(!shot))
    track.querySelector('.cp-detail-title').setAttribute('aria-hidden', String(!shot))
    track.querySelector('.cp-intros p').setAttribute('aria-hidden', String(!!shot))
  }
  const scrollRange = () => Math.max(0, track.offsetHeight - screen.offsetHeight)
  function syncScroll() {
    scrollFrame=0
    if (reduce.matches) return
    const range=scrollRange()
    if(range) setProgress(-track.getBoundingClientRect().top/range)
  }
  function scheduleScroll(){if(!scrollFrame) scrollFrame=requestAnimationFrame(syncScroll)}
  window.addEventListener('scroll',scheduleScroll,{passive:true})
  window.addEventListener('resize',scheduleScroll)
  buttons.forEach((button,i)=>button.addEventListener('click',()=>{
    if(reduce.matches || !scrollRange()) setProgress(i)
    else window.scrollTo({top:scrollY+track.getBoundingClientRect().top+i*scrollRange(),behavior:'smooth'})
  }))
  track.querySelector('[data-inspect]').addEventListener('click',()=>{
    if(shot) {angle+=Math.PI/3;resume()} else buttons[1].click()
  })
  const spread=document.querySelector('.cp-spread')
  if(spread){
    const slides=[...spread.querySelectorAll('.cp-slides figure')]
    let current=0
    for(const button of spread.querySelectorAll('[data-step]')) button.addEventListener('click',()=>{
      current=(current+Number(button.dataset.step)+slides.length)%slides.length
      slides.forEach((slide,i)=>{
        slide.toggleAttribute('data-active', i===current)
        slide.toggleAttribute('data-next', i===(current+1)%slides.length)
      })
      spread.querySelector('output').textContent=(current+1)+' / '+slides.length
    })
  }
  const chapters=[...document.querySelectorAll('.cp-chapter')]
  if(chapters.length){
    const chapterObserver=new IntersectionObserver(entries=>{
      entries.forEach(entry=>entry.target.toggleAttribute('data-active',entry.isIntersecting))
    },{threshold:.34})
    chapters.forEach(chapter=>chapterObserver.observe(chapter))
  }
  // Editorial reveal-on-scroll: elementos com .cp-reveal sobem suavemente ao entrar na viewport.
  const revealTargets=[...document.querySelectorAll('.cp-reveal')]
  if(revealTargets.length){
    if(reduce.matches){revealTargets.forEach(el=>el.classList.add('is-in'))}
    else{
      const revealObserver=new IntersectionObserver(entries=>{
        entries.forEach(entry=>{
          if(entry.isIntersecting){entry.target.classList.add('is-in');revealObserver.unobserve(entry.target)}
        })
      },{threshold:.18,rootMargin:'0px 0px -6% 0px'})
      revealTargets.forEach(el=>revealObserver.observe(el))
    }
  }
  // Parallax discreto nas artes dos capítulos (respeita movimento reduzido).
  if(!reduce.matches){
    const arts=[...document.querySelectorAll('.cp-chapter-art img')]
    if(arts.length && 'IntersectionObserver' in window){
      let parallaxFrame=0
      const parallax=()=>{
        parallaxFrame=0
        for(const img of arts){
          const rect=img.parentElement.getBoundingClientRect()
          if(rect.bottom<0||rect.top>innerHeight)continue
          const progress=(rect.top+rect.height/2-innerHeight/2)/innerHeight
          img.style.transform=`translateY(${(progress*-7).toFixed(2)}%) scale(1.06)`
        }
      }
      const scheduleParallax=()=>{if(!parallaxFrame)parallaxFrame=requestAnimationFrame(parallax)}
      window.addEventListener('scroll',scheduleParallax,{passive:true})
      window.addEventListener('resize',scheduleParallax)
      scheduleParallax()
    }
  }
  track.classList.toggle('cp-static',reduce.matches)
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
      if(window.SKR_MODELS) resume()
      else {failed=true;dispose()}
      script.remove()
    }
    script.onerror = () => {failed=true;dispose();script.remove()}
    document.head.append(script)
  }
  function dispose() {
    cancelAnimationFrame(raf); raf=0
    rig?.dispose(); env?.dispose(); render?.dispose()
    stage.classList.remove('pk-ready')
    track.classList.toggle('cp-static',failed || reduce.matches)
  }
  function init() {
    if (!canvas.getContext('webgl2',{alpha:true,antialias:!matchMedia('(pointer:coarse)').matches})) throw new Error('WebGL indisponível')
    const source = document.getElementById('pk-vendor')
    if (!window.SKR_MODELS && source) {
      const script=document.createElement('script')
      script.text=source.textContent.replaceAll('<' + String.fromCharCode(92) + '/script','</'+'script')
      document.body.append(script)
      script.remove()
    }
    const T=window.THREE
    render=new T.WebGLRenderer({canvas, alpha:true, antialias:!matchMedia('(pointer:coarse)').matches})
    const mobile=matchMedia('(max-width:760px)').matches
    render.setPixelRatio(Math.min(devicePixelRatio || 1,mobile ? 1.35 : 1.8))
    render.toneMapping=T.NeutralToneMapping;render.toneMappingExposure=.91
    render.setClearColor(0,0)
    camera=new T.PerspectiveCamera(31,1,0.1,100)
    camera.position.set(0,0,4.4)
    scene=new T.Scene()
    const pm=new T.PMREMGenerator(render), room=new T.RoomEnvironment()
    env=pm.fromScene(room,0.035);room.dispose();pm.dispose()
    scene.environment=env.texture
    scene.add(new T.HemisphereLight(0xfff6df,0x3c3441,.63))
    const key=new T.DirectionalLight(0xffefd9,2.25);key.position.set(-3,5,6);scene.add(key)
    const rim=new T.DirectionalLight(0xcadfff,1.65);rim.position.set(4,2,-3);scene.add(rim)
    rig=window.SKR_MODELS.createModelRig(T,{mode:cfg.scene,accent:cfg.accent,accentDeep:cfg.accentDeep,initials:cfg.name.slice(0,2),name:cfg.name,segment:cfg.segment,serifFont:'Georgia'})
    rig.setGlass('dark');scene.add(rig.pivot)
    stage.append(canvas)
  }
  function frame(now) {
    raf=0
    if(!visible || !reveal || document.hidden || reduce.matches || failed) return
    try {
      if(!window.SKR_MODELS && vendorSource?.dataset.src){requestVendor();return}
      if(!render) init()
      const rect=stage.getBoundingClientRect(), w=Math.max(1,Math.round(rect.width)),h=Math.max(1,Math.round(rect.height))
      if(canvas.clientWidth!==w || canvas.width!==Math.floor(w*render.getPixelRatio()) || camera.aspect!==w/h) {
        render.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()
      }
      clock+=Math.min(0.05,(now-(last || now))/1000);last=now
      const tilt = cfg.scene === 'pizza' || cfg.scene === 'coffee' ? .28 : .08
      rig.norm.rotation.set(rig.baseRotX + tilt*progress + pointerY*.06 + .025*Math.sin(clock*.5),rig.baseRotY+angle+pointerX*.13+.14*Math.sin(clock*.55)+progress*.95,-.06+progress*.09)
      rig.pivot.scale.setScalar(Math.min(1,camera.aspect)*(1.22 + progress*(cfg.scene==='burger' ? .02 : .17)))
      rig.tick(clock,{zone:'hero',p:progress,pulse:0})
      render.render(scene,camera);stage.classList.add('pk-ready')
      raf=requestAnimationFrame(frame)
    } catch { failed=true;dispose() }
  }
  function resume(){if(visible && reveal>0 && !document.hidden && !reduce.matches && !failed && !raf){last=0;raf=requestAnimationFrame(frame)}else if(!visible || document.hidden || reduce.matches){cancelAnimationFrame(raf);raf=0}}
  canvas.addEventListener('webglcontextlost', e=>{e.preventDefault();failed=true;dispose()})
  stage.addEventListener('pointerdown',e=>{if(!reveal) buttons[1].click();dragging=true;startX=e.clientX;stage.setPointerCapture(e.pointerId)})
  stage.addEventListener('pointermove',e=>{const r=stage.getBoundingClientRect();pointerX=(e.clientX-r.left)/r.width-.5;pointerY=(e.clientY-r.top)/r.height-.5;if(dragging){angle+=(e.clientX-startX)*0.012;startX=e.clientX}})
  stage.addEventListener('pointerleave',()=>{pointerX=0;pointerY=0})
  stage.addEventListener('lostpointercapture',()=>{dragging=false})
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;resume()})
  observer.observe(stage)
  document.addEventListener('visibilitychange',resume)
  reduce.addEventListener('change',()=>{track.classList.toggle('cp-static',failed || reduce.matches);if(reduce.matches)stage.classList.remove('pk-ready');scheduleScroll();resume()})
  window.addEventListener('pagehide',event=>{if(!event.persisted){observer.disconnect();dispose()}})
})()
