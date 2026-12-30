// O jogo ou o amigo vem depois do #, que o navegador não manda ao servidor. O formato é o de src/shared/links.ts.
(() => {
  const el = (id) => document.getElementById(id)
  const show = () => {
    const m = /^#(?:(jogo)\/([1-9]\d{0,9})|(perfil)\/(\d{15,20}))$/.exec(location.hash)
    el('abrir').hidden = !m
    if (!m) {
      el('titulo').textContent = 'Este link não está completo'
      el('texto').textContent = 'Pede a quem to mandou que o copie outra vez no Ourox.'
      return
    }
    el('titulo').textContent = m[1] ? 'Um jogo para ti' : 'Um perfil do Ourox'
    el('texto').textContent = m[1] ? 'Abre a página do jogo na tua app. Nada é instalado nem começa a jogar.' : 'Abre o perfil na tua app. Só se vê se forem amigos no Discord.'
    el('abrir').href = m[1] ? `ourox://jogo/${m[2]}` : `ourox://perfil/${m[4]}`
  }
  addEventListener('hashchange', show)
  show()
})()
