import {chromium} from 'playwright';import bundled from '@sparticuz/chromium';import fs from 'node:fs';import http from 'node:http';import path from 'node:path';import assert from 'node:assert/strict';import {fixtures,fakeClient,ids} from './harness.mjs';
const root=path.resolve(import.meta.dirname,'..');
const server=http.createServer((req,res)=>{const file=path.join(root,decodeURIComponent(req.url.split('?')[0]==='/'?'/index.html':req.url.split('?')[0]));if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}try{const b=fs.readFileSync(file);res.setHeader('Content-Type',file.endsWith('.png')?'image/png':file.endsWith('.js')?'text/javascript':'text/html');res.end(b);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}`;
const executable=process.env.CHROMIUM_PATH||(fs.existsSync('/tmp/chromium')?'/tmp/chromium':await bundled.executablePath());
const browser=await chromium.launch({executablePath:executable,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'],headless:true});
const results=[];fs.mkdirSync(path.join(root,'test-results'),{recursive:true});
try{
 for(const viewport of [{width:1366,height:900},{width:390,height:844}]){
  const context=await browser.newContext({viewport});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.fulfill({status:200,contentType:'text/javascript',body:''}));
  const tables=fixtures();tables.perfis=[{id:'admin-test',nome:'Admin teste',papel:'admin',status:'ativo',professora_id:null}];
  await page.addInitScript(({tables,fake})=>{window.alerts=[];window.alert=x=>window.alerts.push(x);window.confirm=()=>true;const factory=(0,eval)('('+fake+')');const client=factory(tables);client.auth.signInWithPassword=async()=>({data:{user:{id:'admin-test',email:'admin@example.test'}}});window.testClient=client;window.supabase={createClient:()=>client};},{tables,fake:fakeClient.toString().replaceAll('webcrypto','crypto')});
  await page.goto(base);
  for(const id of ['loginUser','loginPass','loginEye','loginEnter','rememberMe','loginForgot']){
    const control=page.locator('#'+id);assert(await control.isVisible(),id+' is visible');
    const box=await control.boundingBox();assert(box&&box.x>=0&&box.y>=0&&box.x+box.width<=viewport.width+1,id+' fits the viewport');
  }
  const userBox=await page.locator('#loginUser').boundingBox(),passBox=await page.locator('#loginPass').boundingBox(),enterBox=await page.locator('#loginEnter').boundingBox();
  assert(userBox.y+userBox.height<=passBox.y,'User and password do not overlap');
  assert(passBox.y+passBox.height<=enterBox.y,'Password and Enter do not overlap');
  assert.equal(await page.locator('#loginUserValue').isVisible(),false,'No duplicate user overlay');
  assert.equal(await page.locator('#loginPassPlaceholder').count(),0,'No duplicate password placeholder');
  await page.locator('#loginUser').selectOption('email');assert(await page.locator('#loginEmail').isVisible());
  await page.locator('#loginUser').selectOption('nahid');assert.equal(await page.locator('#loginEmail').isVisible(),false);
  await page.locator('#loginPass').fill('synthetic-password');
  await page.locator('#loginEye').click();assert.equal(await page.locator('#loginPass').getAttribute('type'),'text');
  await page.locator('#loginEye').click();assert.equal(await page.locator('#loginPass').getAttribute('type'),'password');
  await page.locator('#rememberMe').check();assert(await page.locator('#rememberMe').isChecked());
  await page.locator('#rememberMe').uncheck();
  await page.screenshot({path:path.join(root,`test-results/login-controls-${viewport.width}.png`),fullPage:true});
  await page.locator('#loginEnter').click();await page.locator('#app').waitFor({state:'visible'});
  assert.deepEqual(errors,[]);assert.equal(await page.locator('#saveStatus').innerText(),'Dados carregados');
  const cardDimensions=await page.evaluate(async()=>{
    const src=await gerarCardExperimental({nome:'Ana de teste',modalidade:'Dança do ventre',data:'2026-11-20',hora:'19:30',profId:db.teachers[0]?.id});
    const image=new Image();image.src=src;await image.decode();
    openM('Card de teste','<img id="cardPreviewTest" alt="Card experimental de teste" src="'+src+'" style="display:block;width:100%;max-width:520px;margin:auto">');
    return [image.naturalWidth,image.naturalHeight];
  });
  assert.deepEqual(cardDimensions,[1024,1536]);await page.locator('#cardPreviewTest').screenshot({path:path.join(root,`test-results/card-experimental-${viewport.width}.png`)});
  await page.evaluate(()=>closeM());

  for(const view of ['alunos','professores','turmas','presenca','mensalidades','contas','financeiro','eventos','aniversarios','interessadas','busca','historico','config']){await page.locator(`button[data-view="${view}"]`).click();assert(await page.locator('#page h1').isVisible());}
  await page.locator('button[data-view="contas"]').click();const currentMonth=await page.evaluate(()=>nowISO().slice(0,7));
  await page.getByRole('button',{name:'＋ Nova conta'}).click();await page.locator('#expenseForm [name="nome"]').fill('Aluguel teste');await page.locator('#expenseForm [name="tipoDespesa"]').selectOption('permanente');await page.locator('#expenseForm [name="cat"]').fill('Espaço');await page.locator('#expenseForm [name="valor"]').fill('1200');await page.locator('#expenseForm [name="venc"]').fill(currentMonth+'-10');await page.getByRole('button',{name:'Salvar conta',exact:true}).click();await page.locator('#modal').waitFor({state:'hidden'});
  let expenseRow=page.getByRole('row').filter({hasText:'Aluguel teste'});assert(await expenseRow.isVisible());await expenseRow.getByRole('button',{name:'Editar',exact:true}).click();await page.locator('#expenseForm [name="nome"]').fill('Aluguel editado');await page.locator('#expenseForm [name="valor"]').fill('1250');await page.getByRole('button',{name:'Salvar conta',exact:true}).click();await page.locator('#modal').waitFor({state:'hidden'});assert(await page.getByText('Aluguel editado',{exact:true}).isVisible());
  await page.getByRole('button',{name:'＋ Nova conta'}).click();await page.locator('#expenseForm [name="nome"]').fill('Material variável');await page.locator('#expenseForm [name="tipoDespesa"]').selectOption('variavel');await page.locator('#expenseForm [name="valor"]').fill('80');await page.locator('#expenseForm [name="venc"]').fill(currentMonth+'-12');await page.getByRole('button',{name:'Salvar conta',exact:true}).click();await page.locator('#modal').waitFor({state:'hidden'});assert(await page.getByText('Permanentes',{exact:true}).isVisible());assert(await page.getByText('Variáveis',{exact:true}).isVisible());assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  await page.locator('button[data-view="eventos"]').click();await page.getByRole('button',{name:'＋ Novo evento'}).click();await page.locator('#eventForm [name="nome"]').fill('Espetáculo de teste');await page.locator('#eventForm [name="data"]').fill('2026-10-10');await page.getByRole('button',{name:'Salvar evento',exact:true}).click();await page.locator('#modal').waitFor({state:'hidden'});assert(await page.getByText('Espetáculo de teste',{exact:true}).isVisible());
  await page.locator('button[data-view="aniversarios"]').click();await page.getByRole('button',{name:'＋ Nova comemoração'}).click();await page.locator('#commForm [name="nome"]').fill('Dia da dança');await page.locator('#commForm [name="data"]').fill('2026-10-11');await page.getByRole('button',{name:'Salvar comemoração',exact:true}).click();await page.locator('#modal').waitFor({state:'hidden'});
  await page.locator('button[data-view="presenca"]').click();await page.getByRole('button',{name:'＋ Registrar presença'}).click();await page.locator('#attForm select[name^="status_"]').selectOption('Falta justificada');await page.getByRole('button',{name:'Salvar presença',exact:true}).click();await page.locator('#modal').waitFor({state:'hidden'});
  await page.locator('button[data-view="alunos"]').click();await page.getByRole('button',{name:'Abrir ficha',exact:true}).first().click();await page.locator('#mensalidadeOpcao').selectOption('500');await page.locator('#studentForm [name="nome"]').fill('Aluna A');await page.locator('#studentForm [name="nasc"]').fill('2000-01-01');await page.locator('#studentForm [name="fone"]').fill('11900000000');await page.getByRole('button',{name:'Salvar matrícula',exact:true}).click();await page.getByText('Contrato de prestação de serviço',{exact:true}).waitFor();await page.getByRole('button',{name:'Fechar',exact:true}).click();assert(await page.getByText('R$ 500,00',{exact:true}).isVisible());
  await page.getByRole('button',{name:'Abrir ficha',exact:true}).first().click();assert(await page.locator('#studentStatus option[value="trancada"]').count()===1);await page.locator('#studentStatus').selectOption('trancada');await page.getByRole('button',{name:'Salvar matrícula',exact:true}).click();await page.getByRole('button',{name:'Fechar',exact:true}).click();assert.equal(await page.locator('#studentTable').getByText('Aluna A',{exact:true}).count(),0);
  await page.getByRole('tab',{name:/^Trancadas/}).click();
  assert(await page.locator('#studentTable').getByText('Trancada',{exact:true}).isVisible());
  await page.getByRole('button',{name:'Abrir ficha',exact:true}).first().click();await page.locator('#studentStatus').selectOption('ativo');await page.getByRole('button',{name:'Salvar matrícula',exact:true}).click();await page.getByRole('button',{name:'Fechar',exact:true}).click();
  await page.getByRole('tab',{name:/^Ativas/}).click();
  // Independent reload: persisted mocked database is retained in test context, no app cache shortcuts.
  await page.evaluate(async()=>{await loadSupabaseDb();go('alunos');});assert(await page.getByText('R$ 500,00',{exact:true}).isVisible());
  await page.locator('button[data-view="mensalidades"]').click();await page.getByRole('button',{name:'＋ Nova mensalidade',exact:true}).click();
  await page.locator('#payForm [name="comp"]').fill('2026-10');await page.locator('#payForm [name="comp"]').dispatchEvent('change');
  assert.equal(await page.locator('#payForm [name="venc"]').inputValue(),'2026-10-10');
  await page.getByRole('button',{name:'Lançar mensalidade',exact:true}).click();await page.locator('#modal').waitFor({state:'hidden'});
  await page.getByRole('tab').filter({hasText:'Outubro de 2026'}).click();
  const octoberCharge=page.getByRole('row').filter({hasText:'2026-10'});await octoberCharge.getByRole('button',{name:'Receber',exact:true}).click();await page.locator('#receiveForm [name="data"]').fill('2026-10-05');
  await page.getByRole('button',{name:'Confirmar pagamento',exact:true}).click();await page.locator('#modal').waitFor({state:'hidden'});
  assert(await page.getByText('05/10/2026',{exact:true}).isVisible());assert(await page.getByText('10/10/2026',{exact:true}).isVisible());
  await page.getByRole('row').filter({hasText:'2026-10'}).getByRole('button',{name:'Editar datas',exact:true}).click();await page.locator('#paymentDatesForm [name="venc"]').fill('2026-10-20');
  await page.getByRole('button',{name:'Salvar datas',exact:true}).click();await page.locator('#modal').waitFor({state:'hidden'});
  await page.evaluate(async()=>{await loadSupabaseDb();go('mensalidades');});
  assert(await page.getByText('05/10/2026',{exact:true}).isVisible());assert(await page.getByText('20/10/2026',{exact:true}).isVisible());
  const duesVisibility=await page.evaluate(()=>{
    const student=db.students.find(row=>row.nome==='Aluna A');
    const paid=db.payments.find(row=>row.studentId===student.id&&row.comp==='2026-10'&&row.pago);
    const previous=student.status;
    db.payments.push({...paid,aluno:'Mensalidade pendente de teste',pago:false,_status:'em_aberto'});
    const counts=[];
    try{
      for(const status of ['ativo','inativo','trancada']){
        student.status=status;
        const html=mensalidadesPanel();
        counts.push([html.includes('Mensalidade pendente de teste'),html.includes('05/10/2026')]);
      }
      return counts;
    }finally{
      student.status=previous;
      db.payments.pop();
    }
  });
  assert.deepEqual(duesVisibility,[[true,true],[false,true],[false,true]]);

  await page.locator('button[data-view="alunos"]').click();
  await page.locator('#studentRenewalFilter').selectOption('pendente');
  await page.getByRole('button',{name:'Confirmar rematrícula de Aluna A',exact:true}).click();
  await page.locator('#studentTable').getByText('Aluna A',{exact:true}).waitFor({state:'hidden'});
  await page.evaluate(async()=>{await loadSupabaseDb();go('alunos');});
  await page.locator('#studentRenewalFilter').selectOption('confirmada');
  await page.locator('#studentTable').getByText('Confirmada',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Voltar para pendente de Aluna A',exact:true}).click();
  await page.locator('#studentTable').getByText('Aluna A',{exact:true}).waitFor({state:'hidden'});
  await page.locator('#studentRenewalFilter').selectOption('todas');
  await page.screenshot({path:path.join(root,`test-results/alunas-${viewport.width}.png`),fullPage:true});
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);assert.equal(overflow,false,'No page-wide horizontal overflow');
  await page.locator('button[data-view="financeiro"]').click();
  await page.locator('#otherReceiptsPanel').getByRole('button',{name:'＋ Novo recebimento',exact:true}).click();
  assert(await page.getByRole('dialog',{name:'Novo recebimento',exact:true}).isVisible());
  await page.locator('#otherReceiptForm [name="valor"]').fill('237.45');
  await page.locator('#otherReceiptForm [name="comp"]').fill('Repasse de teste');
  await page.locator('#otherReceiptForm [name="forma"]').selectOption('Transferência');
  await page.getByRole('button',{name:'Salvar recebimento',exact:true}).click();await page.locator('#modal').waitFor({state:'hidden'});
  assert(await page.getByText('Repasse de teste',{exact:true}).isVisible());
  await page.screenshot({path:path.join(root,`test-results/outros-recebimentos-${viewport.width}.png`),fullPage:true});
  await page.locator('button[data-view="alunos"]').click();await page.getByRole('button',{name:'Abrir ficha',exact:true}).first().click();
  await page.getByRole('button',{name:'Excluir matrícula',exact:true}).click();await page.locator('#modal').waitFor({state:'hidden'});
  assert.equal(await page.locator('#studentTable').getByText('Aluna A',{exact:true}).count(),0);
  await page.getByRole('button',{name:'Matrículas excluídas',exact:true}).click();
  await page.getByRole('button',{name:'Restaurar matrícula',exact:true}).click();await page.locator('#modal').waitFor({state:'hidden'});
  assert(await page.locator('#studentTable').getByText('Aluna A',{exact:true}).isVisible());
  await page.locator('#logoutBtn').click();await page.locator('#loginScreen').waitFor({state:'visible'});await page.screenshot({path:path.join(root,`test-results/login-${viewport.width}.png`),fullPage:true});
  assert.deepEqual(errors,[]);results.push({viewport,passed:true,flows:['login','14 views','permanent and variable expenses','edit account','event','commemorative','attendance','enrollment','pause and reactivate enrollment','monthly due date','actual payment date','edit dates','reload','other receipts','exclude and restore enrollment','logout'],pageErrors:errors});await context.close();
 }
 console.log(JSON.stringify(results,null,2));fs.writeFileSync(path.join(root,'test-results/browser.json'),JSON.stringify(results,null,2));
}finally{await browser.close();await new Promise(r=>server.close(r));}
