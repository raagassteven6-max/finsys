// Browser-side XLSX processing. Original File objects are never mutated.
const WorkbookProcessor = (() => {
  const state = { source:null, workbook:null, sheets:[], issues:[], patches:[] };
  const clean = v => String(v ?? '').trim();
  function inspect(workbook) {
    return workbook.SheetNames.map(name => {
      const sheet=workbook.Sheets[name], rows=XLSX.utils.sheet_to_json(sheet,{header:1,defval:'',raw:false});
      const headerIndex=rows.findIndex(r=>r.some(v=>clean(v)!==''));
      const headers=(rows[headerIndex]||[]).map((v,i)=>clean(v)||'Column '+(i+1));
      const duplicates=headers.filter((h,i)=>headers.indexOf(h)!==i);
      const meta=workbook.Workbook?.Sheets?.find(x=>x.name===name)||{};const formulaCount=Object.keys(sheet).filter(ref=>!ref.startsWith('!')&&sheet[ref]?.f).length;return {name,range:sheet['!ref']||'A1',headerRow:headerIndex+1,headers,rowCount:Math.max(0,rows.length-headerIndex-1),duplicateHeaders:[...new Set(duplicates)],hidden:Number(meta.Hidden)||0,formulaCount,mergedRanges:sheet['!merges']?.length||0};
    });
  }
  function validate(workbook) {
    const issues=[];
    for(const meta of inspect(workbook)){
      if(meta.headerRow===0){issues.push({sheet:meta.name,row:0,field:'header',severity:'error',message:'No non-empty header row.'});continue;}
      for(const h of meta.duplicateHeaders) issues.push({sheet:meta.name,row:meta.headerRow,field:h,severity:'error',message:'Duplicate column header.'});
      const sheet=workbook.Sheets[meta.name], rows=XLSX.utils.sheet_to_json(sheet,{header:1,defval:'',raw:false});
      rows.slice(meta.headerRow).forEach((row,i)=>{
        if(!row.some(v=>clean(v)!==''))return;
        if(row.length>meta.headers.length) issues.push({sheet:meta.name,row:meta.headerRow+i+1,field:'row',severity:'warning',message:'Values extend beyond the detected header columns.'});
        meta.headers.forEach((h,j)=>{if(clean(h)==='')return;if(clean(row[j])==='')issues.push({sheet:meta.name,row:meta.headerRow+i+1,field:h,severity:'warning',message:'Blank value.'});});
      });
    }
    state.issues=issues; return issues;
  }
  async function load(file) {
    if(!window.XLSX) throw new Error('XLSX library failed to load. Check network access and retry.');
    if(!/\.(xlsx|xls)$/i.test(file.name)) throw new Error('Select an .xlsx or .xls workbook.');
    if(file.size>25*1024*1024) throw new Error('Workbook exceeds the 25 MB browser processing limit.');
    const bytes=await file.arrayBuffer();
    let book; try { book=XLSX.read(bytes,{type:'array',cellDates:false,cellFormula:true,cellNF:true,cellStyles:true}); }
    catch(e){throw new Error('Workbook could not be opened. It may be corrupt, encrypted, or unsupported.');}
    if(!book.SheetNames.length) throw new Error('Workbook contains no worksheets.');
    state.source=file;state.workbook=book;state.sheets=inspect(book);state.patches=[];
    validate(book); return {sheets:state.sheets,issues:state.issues};
  }
  function setCell(sheetName,cellRef,value) {
    if(!state.workbook) throw new Error('Load a workbook first.');
    if(!state.workbook.Sheets[sheetName]) throw new Error('Worksheet not found: '+sheetName);
    if(!/^[A-Z]{1,3}[1-9][0-9]*$/i.test(cellRef)) throw new Error('Use a valid cell reference such as B4.');
    const sheet=state.workbook.Sheets[sheetName], ref=cellRef.toUpperCase(), previous=sheet[ref]||{},old=previous.v??'',text=String(value??'');
    if(previous.F)throw new Error('This cell belongs to an array formula range. Edit the complete formula range in Excel instead.');
    let typed;
    if(previous.t==='n'||(previous.t==null&&typeof previous.v==='number')){const raw=text.trim().replace(/,/g,'');if(raw==='')typed={t:'s',v:''};else{const number=Number(raw);if(!Number.isFinite(number))throw new Error('This cell is numeric. Enter a valid number.');typed={t:'n',v:number};}}
    else if(previous.t==='b'){if(!/^(true|false)$/i.test(text.trim()))throw new Error('This cell is boolean. Enter true or false.');typed={t:'b',v:text.trim().toLowerCase()==='true'};}
    else if(previous.t==='d'){const date=new Date(text);if(!Number.isFinite(date.getTime()))throw new Error('This cell is a date. Enter a valid date.');typed={t:'d',v:date};}
    else typed={t:'s',v:text};
    const address=XLSX.utils.decode_cell(ref);
    if(address.r>1048575||address.c>16383) throw new Error('Cell reference exceeds Excel worksheet limits.');
    if(!sheet['!ref']) sheet['!ref']=ref; else {const range=XLSX.utils.decode_range(sheet['!ref']);range.s.r=Math.min(range.s.r,address.r);range.s.c=Math.min(range.s.c,address.c);range.e.r=Math.max(range.e.r,address.r);range.e.c=Math.max(range.e.c,address.c);sheet['!ref']=XLSX.utils.encode_range(range);}
    const next={...previous,...typed};delete next.f;delete next.w;delete next.h;sheet[ref]=next;
    state.patches.push({sheet:sheetName,cell:ref,oldValue:old,newValue:next.v,oldType:previous.t||null,newType:next.t,oldFormula:previous.f||null,numberFormat:previous.z||null});
    state.sheets=inspect(state.workbook);validate(state.workbook);
    return {sheet:sheetName,cell:ref,oldValue:old,newValue:String(value)};
  }
  function exportFile() {
    if(!state.workbook||!state.source) throw new Error('Load a workbook before exporting.');
    const output=XLSX.write(state.workbook,{bookType:'xlsx',type:'array',cellStyles:true});
    return new File([output],state.source.name.replace(/\.(xlsx|xls)$/i,'')+'-corrected.xlsx',{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }
  function download() {const f=exportFile(),url=URL.createObjectURL(f),a=document.createElement('a');a.href=url;a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return f.name;}
  function rows(sheetName){if(!state.workbook?.Sheets[sheetName])throw new Error('Worksheet not found.');const meta=state.sheets.find(s=>s.name===sheetName),matrix=XLSX.utils.sheet_to_json(state.workbook.Sheets[sheetName],{header:1,defval:'',raw:false});return{headers:meta.headers,rows:matrix.slice(meta.headerRow).filter(r=>r.some(v=>String(v??'').trim()!=='')),firstRow:meta.headerRow+1};}
  function snapshot(){return {sourceName:state.source?.name||null,sheets:state.sheets,issues:state.issues,patches:state.patches};}
  function persistable(){if(!state.workbook||!state.source)return null;return{sourceName:state.source.name,sourceType:state.source.type||'',bytes:XLSX.write(state.workbook,{bookType:'xlsx',type:'array',cellStyles:true}),patches:state.patches};}
  function restore(saved){if(!saved?.bytes)return false;const bytes=saved.bytes instanceof ArrayBuffer?saved.bytes:saved.bytes.buffer.slice(saved.bytes.byteOffset,saved.bytes.byteOffset+saved.bytes.byteLength);let book;try{if(!(bytes instanceof ArrayBuffer)||bytes.byteLength<8)throw new Error('Saved workbook data is truncated.');book=XLSX.read(bytes,{type:'array',cellDates:false,cellFormula:true,cellNF:true,cellStyles:true});if(!Array.isArray(book.SheetNames)||book.SheetNames.length===0||!book.SheetNames.some(name=>book.Sheets?.[name]))throw new Error('Saved workbook contains no recoverable worksheets.');}catch(error){throw new Error('Saved workbook snapshot is corrupt or incomplete: '+(error?.message||String(error)));}const sheets=inspect(book);if(!sheets.length||sheets.some(sheet=>!sheet.name||!Array.isArray(sheet.headers)))throw new Error('Saved workbook snapshot has invalid worksheet metadata.');state.source=new File([bytes],saved.sourceName||'restored-workbook.xlsx',{type:saved.sourceType||'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});state.workbook=book;state.sheets=sheets;state.patches=Array.isArray(saved.patches)?saved.patches:[];validate(book);return true;}
  return {load,inspect:()=>state.sheets,validate:()=>state.issues,rows,setCell,exportFile,download,snapshot,persistable,restore};
})();

window.WorkbookProcessor=WorkbookProcessor;
