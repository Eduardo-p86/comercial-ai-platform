(() => {
  const cfg = JSON.parse(document.querySelector('#skr-commerce').textContent)
  const form = document.querySelector('.pk-receipt')
  if (!form) return
  document.querySelectorAll('img').forEach(img=>{
    function restore(){if(cfg.poster && img.src!==cfg.poster){img.removeAttribute('srcset');img.src=cfg.poster}}
    img.addEventListener('error',restore,{once:true});if(img.complete && !img.naturalWidth) restore()
  })
  const fields = form.elements
  const summary = form.querySelector('[data-summary]')
  const feedback = form.querySelector('[role=status]')
  const lines = []
  const money = cents => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
  const empty = () => { summary.hidden = true; feedback.textContent = '' }
  form.addEventListener('input', empty)
  const selected = () => cfg.offers[Number(fields.offer.value)]
  const options = () => [fields.variant?.value, ...Array.from(form.querySelectorAll('[name=extra]:checked'), n => n.value)].filter(Boolean)
  document.querySelectorAll('[data-select]').forEach(button => button.addEventListener('click', () => {
    fields.offer.value = button.dataset.select
    empty()
    form.scrollIntoView({ block: 'center' })
    fields.offer.focus({ preventScroll: true })
  }))
  document.querySelectorAll('[data-cat]').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('[data-cat]').forEach(item => item.setAttribute('aria-pressed', String(button === item)))
    document.querySelectorAll('[data-category]').forEach(item => { item.hidden = !!button.dataset.cat && item.dataset.category !== button.dataset.cat })
  }))
  const describe = line => `${line.quantity} × ${line.offer.name}${line.options.length ? ' ('+line.options.join(', ')+')' : ''}${line.offer.cents === undefined ? ' · valor a consultar' : ' · '+money(line.quantity*line.offer.cents)}`
  function updateCart() {
    empty()
    const list = form.querySelector('[data-lines]')
    list.replaceChildren()
    lines.forEach((line, i) => {
      const item = document.createElement('li')
      const remove = document.createElement('button')
      remove.type = 'button'
      remove.textContent = 'Remover'
      remove.setAttribute('aria-label', 'Remover '+line.offer.name)
      remove.addEventListener('click', () => { lines.splice(i, 1); updateCart() })
      item.append(document.createTextNode(describe(line)+' '), remove)
      list.append(item)
    })
    const known = lines.filter(l=>l.offer.cents !== undefined)
    form.querySelector('[data-total]').textContent = known.length ? 'Subtotal dos itens com preço: '+money(known.reduce((sum,l)=>sum+l.offer.cents*l.quantity,0))+' · opções e entrega sob confirmação.' : ''
  }
  const add = form.querySelector('[data-add]')
  function addItem() {
    const quantity = fields.quantity.valueAsNumber
    if (!fields.quantity.reportValidity() || !Number.isInteger(quantity) || !selected()) return false
    lines.push({ offer: selected(), options: options(), quantity })
    updateCart()
    feedback.textContent = 'Item adicionado.'
    return true
  }
  add?.addEventListener('click', addItem)
  form.addEventListener('submit', event => {
    event.preventDefault()
    if (add && !lines.length && !addItem()) return
    const chunks = ['Olá, '+cfg.name+'!', cfg.action]
    if (add) {
      chunks.push(...lines.map(describe))
      const amount = form.querySelector('[data-total]').textContent
      if (amount) chunks.push(amount)
    } else if (selected()) chunks.push('Interesse: '+selected().name)
    if (fields.request) chunks.push('Solicitação: '+fields.request.value)
    if (fields.date?.value) chunks.push('Data de preferência: '+fields.date.value.split('-').reverse().join('/'))
    if (fields.time?.value) chunks.push('Horário de preferência: '+fields.time.value)
    if (fields.pro?.value.trim()) chunks.push('Profissional de preferência: '+fields.pro.value.trim())
    if (fields.customer.value.trim()) chunks.push('Nome: '+fields.customer.value.trim())
    if (fields.notes.value.trim()) chunks.push('Observações: '+fields.notes.value.trim())
    const message = chunks.join('\n')
    summary.querySelector('pre').textContent = message
    const link = summary.querySelector('a')
    link.hidden = !cfg.wa || cfg.demo
    link.removeAttribute('href')
    if (!link.hidden) link.href = 'https://wa.me/'+cfg.wa+'?text='+encodeURIComponent(message)
    summary.querySelector('[data-contact-status]').textContent = cfg.demo ? 'Exemplo de mensagem da demonstração.' : !cfg.wa ? 'O estabelecimento ainda não informou um WhatsApp. Você pode copiar o resumo acima.' : 'A equipe confirma valores e disponibilidade pelo WhatsApp.'
    summary.hidden = false
    feedback.textContent = 'Resumo pronto.'
  })
  // The editorial templates link their existing section controls to the same request.
  document.querySelectorAll('[data-bk-open],[data-concierge-tab],[data-order-link],[data-pro-open]').forEach(button => button.addEventListener('click', () => {
    empty()
    if (button.dataset.proOpen && fields.pro) fields.pro.value=button.dataset.proOpen
    const ix = button.dataset.bkOpen
    if (ix && /^\d+$/.test(ix) && cfg.offers[Number(ix)]) fields.offer.value=ix
    document.querySelector('[data-menu-close]')?.click()
    document.querySelector('#selecao').scrollIntoView()
    fields.offer.focus({preventScroll:true})
  }))
})()
