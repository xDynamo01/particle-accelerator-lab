import {test,expect} from '@playwright/test'
test('integration',async({page})=>{
await page.goto('/')
await expect(page.getByText('API online')).toBeVisible({timeout:30000})
})