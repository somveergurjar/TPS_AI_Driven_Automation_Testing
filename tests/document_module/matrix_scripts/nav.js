exports.toProjectDocs=async(page)=>{
 await page.getByText('Projects',{exact:true}).first().click(); await page.waitForTimeout(3000);
 await page.locator('input[placeholder*="Search"]').first().fill('2609-01'); await page.waitForTimeout(3000);
 await page.getByText('2609-01',{exact:false}).first().click(); await page.waitForTimeout(4000);
 await page.getByText('PROJECT OVERALL').click(); await page.waitForTimeout(6000);
 await page.getByText('Documents',{exact:true}).first().click(); await page.waitForTimeout(5000);
};
