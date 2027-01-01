import { fireEvent, screen, within } from '@testing-library/react'

export const editorPanel = (): HTMLElement => screen.getByRole('complementary', { name: 'Editor do perfil' })

/** Abre o editor do perfil, se for preciso, entra num menu e abre um grupo; devolve o painel. */
export async function openMenu(menu: string, group?: string): Promise<HTMLElement> {
  if (!screen.queryByRole('complementary', { name: 'Editor do perfil' })) fireEvent.click(await screen.findByRole('button', { name: 'Editar perfil' }))
  const panel = within(editorPanel())
  const back = panel.queryByRole('button', { name: 'Voltar a todos os menus' })
  if (back) fireEvent.click(back)
  fireEvent.click(panel.getByRole('button', { name: menu }))
  if (group) openGroup(group)
  return editorPanel()
}
export function openGroup(group: string): void {
  const b = within(editorPanel()).getByRole('button', { name: group, expanded: undefined })
  if (b.getAttribute('aria-expanded') === 'false') fireEvent.click(b)
}
