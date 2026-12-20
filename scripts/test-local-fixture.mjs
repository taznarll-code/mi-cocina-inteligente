import assert from 'node:assert/strict';
// Only for browser regression fixtures for the pre-existing local storage code.
// Never shipped to production; the separate gate test uses real login flow with mocked HTTP.
export async function openLocalFixture(page){
 await page.locator('#accessActions').waitFor({state:'visible',timeout:15000});
 assert.equal(await page.getByRole('button',{name:'Continuar como invitado'}).count(),0);
 assert.equal(await page.locator('#kitchenShell').evaluate(el=>el.inert),true);
 await page.evaluate(()=>{window.accessAuthorized=()=>true;accessEnter();go('inicio');recipeShareDeepLink()});
 await page.locator('#kitchenShell').waitFor({state:'visible'});
}
