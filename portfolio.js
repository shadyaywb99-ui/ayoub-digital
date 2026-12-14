{
  const picker = document.querySelector('.picker')
  const buttons = [...picker.querySelectorAll('button')]
  const panels = buttons.map(button => document.getElementById(button.getAttribute('aria-controls')))
  function show(index) {
    panels.forEach((panel,i) => {
      panel.hidden = i !== index
      buttons[i].setAttribute('aria-pressed',String(i===index))
    })
    for (const link of document.querySelectorAll('.langs a')) {
      const url = new URL(link.href)
      url.hash = location.hash
      link.href = url.href
    }
  }
  function followHash(){
    const index = panels.findIndex(panel => panel.id === location.hash.slice(1))
    if(index >= 0 || !location.hash || location.hash === '#industries') show(Math.max(0,index))
  }
  buttons.forEach((button,i) => button.onclick = () => {
    history.replaceState(null,'','#'+panels[i].id)
    show(i)
  })
  picker.hidden = false
  show(0)
  followHash()
  addEventListener('hashchange',followHash)
}
