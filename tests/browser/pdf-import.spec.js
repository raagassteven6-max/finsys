import{test,expect}from'@playwright/test';
function makePdf(stream){
 const objects=[
 '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
 '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
 '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj',
 '4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
 '5 0 obj << /Length '+Buffer.byteLength(stream)+' >> stream\n'+stream+'\nendstream endobj'
 ];
 let pdf='%PDF-1.4\n',offsets=[0];for(const obj of objects){offsets.push(Buffer.byteLength(pdf,'binary'));pdf+=obj+'\n';}
 const xref=Buffer.byteLength(pdf,'binary');pdf+='xref\n0 6\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer << /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF';
 return Buffer.from(pdf,'binary');
}
test('PDF text and aligned table rows are extracted without changing the original file',async({page})=>{
 await page.goto('/');await page.evaluate(()=>window.FinSysReady);await page.locator('button[data-nav="files"]').click();
 const stream='BT /F1 12 Tf 72 720 Td (Date) Tj 100 0 Td (Amount) Tj 0 -20 Td (12/01/2026) Tj 100 0 Td (100.00) Tj 0 -20 Td (12/02/2026) Tj 100 0 Td (200.00) Tj ET';
 await page.locator('#files-input').setInputFiles({name:'statement.pdf',mimeType:'application/pdf',buffer:makePdf(stream)});await page.evaluate(()=>window.lastImportPromise);
 const parsed=await page.evaluate(()=>({type:FILES_STATE.pending.type,sheets:FILES_STATE.pending.sheets,stored:FILES_STATE.items.some(x=>x.name==='statement.pdf'&&x.file instanceof File)}));
 expect(parsed.type).toBe('generic');expect(parsed.stored).toBe(true);expect(parsed.sheets[0].name).toBe('PDF text');expect(parsed.sheets[0].rows.some(r=>r[2].includes('12/01/2026'))).toBe(true);
 const table=parsed.sheets.find(s=>s.name==='Page 1 table');expect(table).toBeTruthy();expect(table.headers).toEqual(['Date','Amount']);expect(table.rows).toEqual([['12/01/2026','100.00'],['12/02/2026','200.00']]);
});
test('image-only PDF pages use the browser OCR worker and preserve recognized lines',async({page})=>{
 await page.goto('/');await page.evaluate(()=>window.FinSysReady);await page.locator('button[data-nav="files"]').click();
 await page.evaluate(()=>{window.Tesseract={createWorker:async()=>({recognize:async()=>({data:{text:'Scanned invoice\nOCR-REF 99.50'}}),terminate:async()=>{}})};});
 await page.locator('#files-input').setInputFiles({name:'scanned.pdf',mimeType:'application/pdf',buffer:makePdf('BT /F1 12 Tf ET')});await page.evaluate(()=>window.lastImportPromise);
 const lines=await page.evaluate(()=>FILES_STATE.pending.sheets[0].rows.map(r=>r[2]));
 expect(lines.join('\n')).toContain('OCR-REF 99.50');
});
