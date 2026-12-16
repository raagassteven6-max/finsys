/* FinSys Universal Data Core
 * Dynamic, source-preserving schemas for tabular and nested business data.
 * Deterministic inference only: suggestions never silently rewrite source values.
 */
(function(root){
  'use strict';
  const VERSION='1.0.0';
  const norm=s=>String(s??'').normalize('NFKC').replace(/^\uFEFF/,'').trim().toLowerCase().replace(/[\s_-]+/g,' ').replace(/[^a-z0-9 ]/g,'');
  const slug=s=>norm(s).replace(/\s+/g,'_')||'field';
  const aliases={
    transaction_date:['date','transaction date','posting date','value date','booking date','effective date','invoice date','payment date','due date'],
    check_in_date:['check in','check-in','arrival','arrival date'],
    check_out_date:['check out','check-out','departure','departure date'],
    transaction_amount:['amount','transaction amount','value','total','total amount'],
    gross_amount:['gross amount','gross earnings','host earnings','gross revenue','gross total'],
    net_amount:['net amount','net earnings','net payout','payout','host payout'],
    debit_amount:['debit','debit amount','withdrawal','withdrawal amount'],
    credit_amount:['credit','credit amount','deposit','deposit amount'],
    fee_amount:['fee','fees','cleaning fee','service fee','platform fee','management fee','processing fee'],
    tax_amount:['tax','tax amount','tax withheld','sales tax','vat'],
    balance_amount:['balance','opening balance','closing balance','available balance','running balance'],
    salary_amount:['salary','gross salary','net salary','gross pay','net pay','wages','pay amount'],
    unit_price:['unit price','nightly rate','price per unit'],
    currency:['currency','currency code','ccy','iso currency'],
    transaction_id:['transaction id','transaction reference','reference number','reference','txn id','record id','id'],
    invoice_number:['invoice','invoice number','invoice no','bill number','document number'],
    account_id:['account id','account number','iban','account','ledger account'],
    person_name:['name','guest','guest name','customer','customer name','vendor','supplier','employee','employee name','beneficiary'],
    employee_id:['employee id','staff id','worker id'],
    vendor_id:['vendor id','supplier id'],
    customer_id:['customer id','client id'],
    journal_id:['journal id','journal entry id'],
    payment_id:['payment id','payout id'],
    product_id:['product id','sku','stock keeping unit'],
    property_id:['property id','listing id','unit id','asset id'],
    reservation_id:['booking id','booking ref','reservation id','reservation number','confirmation code'],
    email:['email','email address','guest email'],
    phone:['phone','telephone','mobile','contact number'],
    status:['status','state','payment status','booking status'],
    quantity:['quantity','qty','units','number of nights','nights','count'],
    percentage:['rate','occupancy rate','tax rate','commission rate','percentage','margin']
  };
  const concepts=Object.keys(aliases);
  function semantic(header){
    const h=norm(header);
    for(const c of concepts) if(aliases[c].some(a=>norm(a)===h)) return c;
    for(const c of concepts) if(aliases[c].some(a=>h.includes(norm(a))||norm(a).includes(h))) return c;
    return 'custom:'+slug(header);
  }
  function isBlank(v){return v===null||v===undefined||String(v).trim()==='';}
  function inferType(values,header){
    const xs=values.filter(v=>!isBlank(v));
    if(!xs.length)return 'string';
    if(/currency|currency code|ccy/i.test(header)&&xs.every(v=>/^[A-Z]{3}$/i.test(String(v).trim())))return 'currency';
    if(/email/i.test(header)&&xs.every(v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v))))return 'email';
    if(/phone|telephone|mobile/i.test(header))return 'phone';
    if(xs.every(v=>typeof v==='object'&&v!==null&&!Array.isArray(v)))return 'json';
    if(xs.every(v=>Array.isArray(v)))return 'array';
    if(/(^| )(id|number|no|code|ref|reference|account|iban|postal|zip|phone|sku|token)( |$)/i.test(header))return 'identifier';
    if(xs.every(v=>typeof v==='boolean'||/^(true|false|yes|no)$/i.test(String(v).trim())))return 'boolean';
    if(xs.every(v=>typeof v==='number'&&Number.isInteger(v)))return 'integer';
    if(xs.every(v=>typeof v==='number'&&Number.isFinite(v)))return 'decimal';
    const dateLike=xs.filter(v=>v instanceof Date||/^\d{4}-\d{2}-\d{2}(?:[T ].*)?$/.test(String(v).trim()));
    if(dateLike.length===xs.length)return 'date';
    const numeric=xs.filter(v=>typeof v==='number'||/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(String(v).trim()));
    if(numeric.length===xs.length){
      if(/%|rate|margin|occupancy/i.test(header))return 'percentage';
      if(/amount|total|price|cost|fee|balance|payment|payout|revenue|debit|credit|salary|wage|tax|earnings|charge/i.test(header))return 'decimal';
      if(xs.every(v=>Number.isInteger(Number(String(v).replace(/,/g,'')))))return 'integer';
      return 'decimal';
    }
    return 'string';
  }
  function parseDelimited(text,delimiter){
    const source=String(text??'').replace(/^\uFEFF/,'');
    if(!source.trim())throw new Error('Delimited file is empty.');
    if(!delimiter){
      const first=source.split(/\r?\n/,1)[0]||'',candidates=[',',';','\t','|'];
      const counts=candidates.map(d=>{let n=0,q=false;for(let i=0;i<first.length;i++){if(first[i]==='"')q=!q;else if(first[i]===d&&!q)n++;}return{d,n};});
      delimiter=counts.sort((a,b)=>b.n-a.n)[0].d;
    }
    const rows=[];let row=[],value='',quoted=false;
    for(let i=0;i<source.length;i++){
      const ch=source[i];
      if(ch==='"'&&quoted&&source[i+1]==='"'){value+='"';i++;}
      else if(ch==='"')quoted=!quoted;
      else if(ch===delimiter&&!quoted){row.push(value);value='';}
      else if((ch==='\n'||ch==='\r')&&!quoted){if(ch==='\r'&&source[i+1]==='\n')i++;row.push(value);if(row.some(v=>v!==''))rows.push(row);row=[];value='';}
      else value+=ch;
    }
    if(quoted)throw new Error('Delimited file has an unclosed quoted field.');
    row.push(value);if(row.some(v=>v!==''))rows.push(row);
    if(!rows.length)throw new Error('Delimited file contains no records.');
    const headers=rows.shift().map(v=>String(v).trim()),seen=new Set();
    headers.forEach(h=>{if(!h)throw new Error('Blank column header.');const k=norm(h);if(seen.has(k))throw new Error('Duplicate header: '+h);seen.add(k);});
    return {headers,rows:rows.map(r=>headers.map((_,i)=>r[i]??'')),delimiter};
  }
  function uniqueCount(values){return new Set(values.filter(v=>!isBlank(v)).map(v=>String(v))).size;}
  function profile(headers,rows,meta={}){
    if(!Array.isArray(headers)||!headers.length)throw new Error('A dataset needs at least one column header.');
    const seen=new Set();
    const fields=headers.map((header,index)=>{
      const label=String(header??'').trim();
      if(!label)throw new Error('Blank header at column '+(index+1)+'.');
      const k=norm(label);if(seen.has(k))throw new Error('Duplicate header: '+label);seen.add(k);
      const vals=rows.map(r=>Array.isArray(r)?r[index]:r?.[label]);
      const nonblank=vals.filter(v=>!isBlank(v));
      const type=inferType(vals,label);
      const unique=uniqueCount(vals);
      return {
        field_id:'f_'+(index+1),source_header:label,name:slug(label),label,
        type,semantic_concept:semantic(label),nullable:nonblank.length!==vals.length,
        required:false,unique:unique===nonblank.length&&nonblank.length>0,
        confidence:nonblank.length?Math.min(0.99,0.72+(nonblank.length/Math.max(1,vals.length))*0.2):0.25,
        samples:nonblank.slice(0,5).map(v=>v instanceof Date?v.toISOString():v),
        distinct_count:unique,non_null_count:nonblank.length,total_count:vals.length
      };
    });
    const profileText=(headers.join(' ')+' '+fields.map(f=>f.semantic_concept).join(' ')).toLowerCase();
    const industry=/reservation|booking|guest|property|listing|host|check in|check out/.test(profileText)?'property_management':
      /iban|beneficiary|debit|credit|account|swift|bank statement/.test(profileText)?'banking':
      /employee|payroll|salary|wage|deduction|pay period/.test(profileText)?'payroll':
      /sku|inventory|stock|product|warehouse|quantity/.test(profileText)?'retail_inventory':
      /invoice|vendor|supplier|journal|ledger|receivable|payable|accounting/.test(profileText)?'accounting':'custom';
    return {schema_id:'schema_'+(meta.id||'draft'),version:1,title:meta.title||'Imported dataset',industry,fields,primary_key:fields.filter(f=>f.unique&&/id|reference|number|code/.test(f.name)).map(f=>f.name).slice(0,1),foreign_keys:[],created_at:new Date().toISOString()};
  }
  function mapRows(headers,rows,schema,meta={}){
    const accepted=[],rejected=[];
    rows.forEach((row,i)=>{
      const raw=Array.isArray(row)?Object.fromEntries(headers.map((h,j)=>[h,row[j]??null])):{...row};
      const values={};
      schema.fields.forEach(f=>{
        const source=f.source_header;
        const value=raw[source]??null;
        values[f.name]=value;
      });
      const source={fileName:meta.fileName||null,fileHash:meta.fileHash||null,fileSize:meta.fileSize??null,sheetName:meta.sheetName||null,rowNumber:(meta.firstRow??1)+i,importedAt:meta.importedAt||new Date().toISOString()};
      accepted.push({record_id:'rec_'+(meta.fileHash?String(meta.fileHash).slice(0,12)+'_':'')+source.rowNumber,values,raw_values:raw,source});
    });
    return {accepted,rejected,schema,summary:{total:rows.length,accepted:accepted.length,rejected:0,fields:schema.fields.length}};
  }
  function applyFieldMappings(schema,mappings){
    const copy=JSON.parse(JSON.stringify(schema));
    copy.fields=copy.fields.map(f=>{
      const m=mappings?.[f.source_header]||{};
      return {...f,name:m.name?slug(m.name):f.name,label:m.label||f.label,type:m.type||f.type,semantic_concept:m.semantic_concept||f.semantic_concept,required:typeof m.required==='boolean'?m.required:f.required,nullable:typeof m.nullable==='boolean'?m.nullable:f.nullable,unique:typeof m.unique==='boolean'?m.unique:f.unique};
    });
    const names=new Set();for(const f of copy.fields){if(names.has(f.name))throw new Error('Two columns map to the same field name: '+f.name);names.add(f.name);}
    return copy;
  }
  function validate(records,schema){
    const issues=[];
    for(const f of schema.fields){
      const vals=records.map(r=>r.values[f.name]);
      if(f.required)vals.forEach((v,i)=>{if(isBlank(v))issues.push({row:i+1,field:f.name,severity:'error',code:'required',message:'Required value is blank.'});});
      if(f.unique){const seen=new Set();vals.forEach((v,i)=>{if(isBlank(v))return;const k=String(v);if(seen.has(k))issues.push({row:i+1,field:f.name,severity:'warning',code:'duplicate',message:'Value is not unique.'});seen.add(k);});}
      if(f.type==='integer')vals.forEach((v,i)=>{if(!isBlank(v)&&!Number.isInteger(Number(v)))issues.push({row:i+1,field:f.name,severity:'error',code:'type',message:'Expected an integer.'});});
      if(f.type==='decimal'||f.type==='percentage')vals.forEach((v,i)=>{if(!isBlank(v)&&!Number.isFinite(Number(String(v).replace(/,/g,''))))issues.push({row:i+1,field:f.name,severity:'error',code:'type',message:'Expected a numeric value.'});});
      if(f.type==='boolean')vals.forEach((v,i)=>{if(!isBlank(v)&&typeof v!=='boolean'&&!/^(true|false|yes|no)$/i.test(String(v)))issues.push({row:i+1,field:f.name,severity:'error',code:'type',message:'Expected a boolean value.'});});
      if(f.type==='date')vals.forEach((v,i)=>{if(!isBlank(v)&&!(v instanceof Date)&&!/^\d{4}-\d{2}-\d{2}/.test(String(v)))issues.push({row:i+1,field:f.name,severity:'warning',code:'date_format',message:'Date format is not unambiguous ISO 8601.'});});
    }
    return issues;
  }
  function checkRequirements(schema,requirements){
    const missing=[],incompatible=[];
    const compatibleType=(field,expected)=>!expected||expected==='any'||expected===field.type||
      (expected==='number'&&['integer','decimal','percentage'].includes(field.type))||
      (expected==='string'&&['identifier','email','phone'].includes(field.type));
    for(const req of requirements||[]){
      if(req.anyOf){
        const alternatives=req.anyOf.map(x=>schema.fields.find(f=>f.semantic_concept===x||f.name===x)).filter(Boolean);
        if(!alternatives.length){if(!req.optional)missing.push(req.anyOf.join(' or '));continue;}
        if(req.type&&!alternatives.some(f=>compatibleType(f,req.type)))incompatible.push({field:req.anyOf.join(' or '),expected:req.type,actual:alternatives.map(f=>f.type).join(', ')});
        continue;
      }
      const field=schema.fields.find(f=>f.semantic_concept===req.concept||f.name===req.name||f.name===req.concept);
      if(!field){if(!req.optional)missing.push(req.concept||req.name);continue;}
      if(!compatibleType(field,req.type))incompatible.push({field:field.name,expected:req.type,actual:field.type});
    }
    return {compatible:!missing.length&&!incompatible.length,missing,incompatible};
  }
  function evolveSchema(previous,nextFields,options={}){
    if(!previous||!Array.isArray(previous.fields))throw new Error('A previous schema is required.');
    const next={...JSON.parse(JSON.stringify(previous)),fields:JSON.parse(JSON.stringify(nextFields)),version:Number(previous.version||1)+1,updated_at:new Date().toISOString(),change_summary:options.changeSummary||'Schema evolved'};
    const names=new Set();for(const f of next.fields){if(!f.name||names.has(f.name))throw new Error('Schema field names must be present and unique.');names.add(f.name);}
    return next;
  }
  function validateRelationships(datasets,relationships){
    const byName=new Map(datasets.map(d=>[d.name,d]));
    const issues=[];
    for(const rel of relationships||[]){
      const from=byName.get(rel.from?.dataset),to=byName.get(rel.to?.dataset);
      if(!from||!to){issues.push({severity:'error',code:'missing_dataset',relationship:rel.relationship_id||null});continue;}
      const sourceField=from.schema.fields.find(f=>f.name===rel.from.field),targetField=to.schema.fields.find(f=>f.name===rel.to.field);
      if(!sourceField||!targetField){issues.push({severity:'error',code:'missing_field',relationship:rel.relationship_id||null});continue;}
      const targetValues=new Set(to.records.map(r=>r.values[targetField.name]).filter(v=>!isBlank(v)).map(String));
      const sourceValues=from.records.map(r=>r.values[sourceField.name]);
      sourceValues.forEach((v,i)=>{if(!isBlank(v)&&!targetValues.has(String(v)))issues.push({severity:'error',code:'orphan_reference',dataset:from.name,row:i+1,field:sourceField.name,value:String(v)});});
      if(rel.type==='one_to_one'||rel.type==='one_to_many'){
        const seen=new Set();sourceValues.forEach((v,i)=>{if(isBlank(v))return;const k=String(v);if(seen.has(k))issues.push({severity:'warning',code:'cardinality_violation',dataset:from.name,row:i+1,field:sourceField.name,value:k});seen.add(k);});
      }
    }
    return issues;
  }
  function adaptRecords(records,schema,requirements){
    const compatibility=checkRequirements(schema,requirements||[]);
    if(!compatibility.compatible)return {compatible:false,...compatibility,records:[]};
    return {compatible:true,missing:[],incompatible:[],records:records.map(record=>{
      const projected={};for(const field of schema.fields)projected[field.semantic_concept]=record.values[field.name];
      return {record_id:record.record_id,values:projected,raw_values:record.raw_values,source:record.source};
    })};
  }
  function profileKey(schema){return schema.fields.map(f=>[norm(f.source_header),f.name,f.type,f.semantic_concept].join(':')).join('|');}
  root.UniversalData={VERSION,norm,slug,semantic,inferType,parseDelimited,profile,mapRows,applyFieldMappings,validate,checkRequirements,evolveSchema,validateRelationships,adaptRecords,profileKey};
})(window);
