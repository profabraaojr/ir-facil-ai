import { expect, test } from '@playwright/test'

test('perfil, entrevista condicional e conferência', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('Não possui vínculo institucional')).toBeVisible()
  await page.getByLabel('Senha').fill('senha-sintetica-123')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.getByRole('button', { name: 'Começar minha declaração' }).click()
  await expect(page.getByText('Você trabalhou com carteira assinada em 2026?')).toBeVisible()
  await page.getByRole('button', { name: 'Sim' }).click()
  await expect(page.getByText('Em quantas empresas você trabalhou?')).toBeVisible()
  await page.getByLabel('Resposta').fill('1')
  await page.getByRole('button', { name: 'Confirmar' }).click()
  await expect(page.getByText(/prestou serviços por conta própria/)).toBeVisible()
  await page.getByText('Salvar e voltar ao início').click()
  await page.getByRole('button', { name: 'Consultar pendências' }).click()
  await expect(page.getByText(/Informe de rendimentos da empresa: documento não encontrado/)).toBeVisible()
  await expect(page.getByText(/não garante/)).toBeVisible()
})
