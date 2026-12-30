/* ---------- acesso: login, troca de senha e usuários ----------
   Com a API PHP na mesma hospedagem, o login é no servidor. Sem ela, vale o login provisório deste aparelho. */
const A={user:null,csrf:'',users:null,err:'',rests:null,rest:null,tmp:'',lock:true,off:false,local:false};
const PF={dono:'Dono',gerente:'Gerente',recepcao:'Recepção',atendimento:'Atendimento'};
const ls=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(e){}return null};
async function api(p,m='GET',b){if(A.local){const r=await localApi(p,m,b);if(r.st===401&&A.user&&p!=='login.php')showLogin('Sua sessão terminou. Entre de novo.');return r}
const c=new AbortController(),t=setTimeout(()=>c.abort(),10000);let r,d=null;
try{r=await fetch('api/'+p,{method:m,credentials:'same-origin',cache:'no-store',signal:c.signal,headers:m==='GET'?{}:{'Content-Type':'application/json','X-CSRF-Token':A.csrf},body:m==='GET'?undefined:JSON.stringify(b||{})});
if((r.headers.get('content-type')||'').includes('json'))d=await r.json()}catch(e){return{st:0,erro:'Sem conexão com o servidor. Tente de novo.'}}finally{clearTimeout(t)}
if(!d)return{st:r.status,raw:1,erro:'O servidor não respondeu como esperado. Tente de novo.'};
if(r.status===401&&A.user&&p!=='login.php')showLogin('Sua sessão terminou. Entre de novo.');
return{...d,st:r.status}}
/* o perfil garçom das versões anteriores virou atendimento */
const perfilOk=p=>p==='garcom'?'atendimento':p;
const isOwner=()=>!!A.user&&!A.off&&(A.user.perfil==='dono'||A.user.superadmin);
function who(){const b=$('#who');b.hidden=!A.user;b.innerHTML=A.user?ic(ICO.more)+`<span>${esc(A.user.nome.split(' ')[0])}</span>`:''}
function unlock(){A.lock=false;document.body.classList.remove('lock');try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{})}catch(e){}$('#auth').innerHTML='';who();S.tab=canTab(S.tab)?S.tab:firstTab();render()}
function lockUI(h){A.lock=true;NV=[];navK='';S.tab='home';S.gid=S.cid=null;document.body.classList.add('lock');closeM();$('#auth').innerHTML='<div class="abox">'+h+'</div>'}
const pw=(id,l,ac,x='')=>`<label for="${id}">${l}</label><div class="pw"><input id="${id}" type="password" autocomplete="${ac}" maxlength="72" required ${x}><button type="button" data-u="eye" data-for="${id}" aria-label="Mostrar ou ocultar senha">Mostrar</button></div>`;
const errBox='<div class="aerr" role="alert"></div>';
function showLogin(msg){const em=A.user&&A.user.email||ls('tbemail')||'';A.user=null;A.csrf='';A.users=null;A.tmp='';A.off=false;ls('tbuser',null);who();if(A.local&&!lUsers().length)return showSignup();
lockUI(`<h2>Customer Relation Manager</h2><p class="mu">Tiradentes Boutique. Entre para abrir o app.</p><form data-form="login" novalidate><label for="l_e">E-mail</label><input id="l_e" type="email" inputmode="email" autocomplete="username" autocapitalize="none" maxlength="160" value="${esc(em)}">${pw('l_s','Senha','current-password')}${errBox}<button class="btn p">Entrar</button></form><p class="mu">Ainda não tem acesso ou esqueceu a senha? Peça ao dono do restaurante, que cadastra e redefine senhas.</p>`);
if(msg)$('#auth .aerr').textContent=msg;$(em?'#l_s':'#l_e').focus()}
const passForm=forced=>`<form data-form="senha" data-forced="${forced?1:''}" novalidate>${A.tmp?'':pw('p_a',forced?'Senha temporária':'Senha atual','current-password')}${pw('p_n','Nova senha','new-password')}${pw('p_c','Repita a nova senha','new-password')}<p class="mu">Pelo menos 10 caracteres, com letras e números.</p>${errBox}<div class="acts"><button class="btn p">Salvar senha</button>${forced?'<button type="button" class="btn" data-u="sair">Sair</button>':'<button type="button" class="btn" data-a="close">Cancelar</button>'}</div></form>`;
function enter(r){A.user=r.usuario;A.user.perfil=perfilOk(A.user.perfil);ls('tbperfil',A.user.superadmin?'dono':A.user.perfil);A.csrf=r.csrf;A.off=false;if(!A.local)ls('tbapi','1');ls('tbemail',A.user.email);
if(A.user.trocar_senha){ls('tbuser',null);lockUI(`<h2>Crie a sua senha</h2><p class="mu">Olá, ${esc(A.user.nome)}. A senha que você recebeu é temporária. Escolha uma nova para continuar.</p>${passForm(true)}`);$('#auth input').focus();return}
A.tmp='';ls('tbuser',A.user.nome);unlock()}
async function boot(){if(!location.protocol.startsWith('http'))return localBoot();const r=await api('me.php');
if(r.st===200&&r.usuario)return enter(r);
if(r.st===401&&!r.raw){ls('tbapi','1');return showLogin()}
if(r.raw&&r.st<500)return localBoot();
const nm=ls('tbuser');if(nm&&ls('tbapi')){A.user={nome:nm,perfil:ls('tbperfil')||'atendimento'};A.off=true;unlock();return toast('Sem conexão com o servidor. Usando os dados deste aparelho')}
if(ls('tbapi')||r.st>=500&&!r.raw)return showLogin(r.erro);
localBoot()}
/* ---------- login provisório, sem servidor ----------
   Responde às mesmas rotas do PHP usando só este aparelho. É uma tranca de tela, não protege os dados de verdade.
   Quando a API existir na mesma hospedagem, boot() usa a API e isto deixa de ser chamado. */
const canLocal=()=>{try{localStorage.setItem('tbt','1');localStorage.removeItem('tbt');sessionStorage.length;return !!(window.crypto&&crypto.subtle)}catch(e){return false}};
const lUsers=()=>{try{return (JSON.parse(localStorage.getItem('tbusers'))||[]).map(u=>(u.perfil=perfilOk(u.perfil),u))}catch(e){return[]}},lSave=u=>{try{localStorage.setItem('tbusers',JSON.stringify(u));return true}catch(e){return false}};
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
async function lHash(s,salt){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(s),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:200000,salt:new TextEncoder().encode(salt)},k,256))}
const lPass=async s=>{const salt=hex(crypto.getRandomValues(new Uint8Array(16)));return{salt,hash:await lHash(s,salt)}};
const lTemp=()=>{const a='abcdefghjkmnpqrstuvwxyz23456789';let s;do s=[...crypto.getRandomValues(new Uint8Array(12))].map(x=>a[x%a.length]).join('');while(!/[a-z]/.test(s)||!/\d/.test(s));return s};
const lPub=({salt,hash,...u})=>u,okMail=m=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m);
const stamp=()=>ds(now())+' '+hm(now())+':00';
async function localApi(p,m,b={}){const us=lUsers(),bad=(st,erro)=>({st,erro}),full='Não foi possível salvar: o armazenamento deste aparelho está cheio.';
if(p==='cadastro'){if(us.length)return bad(409,'Este aparelho já tem um dono cadastrado.');const u={id:1,nome:b.nome,email:b.email,perfil:'dono',ativo:true,trocar_senha:false,ultimo_login:stamp(),...await lPass(b.senha)};if(!lSave([u]))return bad(507,full);sessionStorage.setItem('tbsess','1');return{st:200,usuario:lPub(u),csrf:''}}
if(p==='login.php'){const u=us.find(x=>x.email===b.email.toLowerCase()),h=await lHash(b.senha,u?u.salt:'x');if(!u||!u.ativo||h!==u.hash)return bad(401,'E-mail ou senha incorretos.');u.ultimo_login=stamp();lSave(us);sessionStorage.setItem('tbsess',u.id);return{st:200,usuario:lPub(u),csrf:''}}
if(p==='logout.php'){sessionStorage.removeItem('tbsess');return{st:200}}
const me=us.find(x=>x.id==sessionStorage.getItem('tbsess')&&x.ativo);if(!me)return bad(401,'Faça login para continuar.');
if(p==='me.php')return{st:200,usuario:lPub(me),csrf:''};
if(p==='senha.php'){if(await lHash(b.senha_atual,me.salt)!==me.hash)return bad(403,'A senha atual está incorreta.');if(b.senha_atual===b.senha_nova)return bad(422,'A nova senha precisa ser diferente da atual.');Object.assign(me,await lPass(b.senha_nova),{trocar_senha:false});return lSave(us)?{st:200,csrf:''}:bad(507,full)}
if(me.perfil!=='dono'||me.trocar_senha)return bad(403,'Seu perfil não tem permissão para isso.');
if(m==='GET')return{st:200,usuarios:us.map(lPub).sort((a,z)=>z.ativo-a.ativo||a.nome.localeCompare(z.nome))};
if(m==='POST'){const email=b.email.toLowerCase();if(!okMail(email))return bad(422,'E-mail inválido.');if(us.some(x=>x.email===email))return bad(409,'Já existe um usuário com este e-mail.');const s=lTemp(),u={id:Math.max(...us.map(x=>x.id))+1,nome:b.nome,email,perfil:b.perfil,ativo:true,trocar_senha:true,ultimo_login:null,...await lPass(s)};us.push(u);return lSave(us)?{st:201,usuario:lPub(u),senha_temporaria:s}:bad(507,full)}
const u=us.find(x=>x.id==p.split('id=')[1]);if(!u)return bad(404,'Usuário não encontrado.');const r={st:200};
if(b.nome)u.nome=b.nome;if(u!==me){if(b.perfil)u.perfil=b.perfil;if('ativo'in b)u.ativo=b.ativo;if(b.redefinir_senha){r.senha_temporaria=lTemp();Object.assign(u,await lPass(r.senha_temporaria),{trocar_senha:true})}}
return lSave(us)?{...r,usuario:lPub(u)}:bad(507,full)}
async function localBoot(){if(!canLocal())return unlock();A.local=true;ls('tbapi',null);const r=await api('me.php');if(r.st===200)enter(r);else showLogin()}
function showSignup(){lockUI(`<h2>Crie o seu acesso</h2><p class="mu">Este é o primeiro acesso neste aparelho. Você será o dono e poderá cadastrar a equipe.</p><form data-form="cadastro" novalidate><label for="c_n">Nome</label><input id="c_n" autocomplete="name" maxlength="120"><label for="c_e">E-mail</label><input id="c_e" type="email" inputmode="email" autocomplete="username" autocapitalize="none" maxlength="160">${pw('p_n','Senha','new-password')}${pw('p_c','Repita a senha','new-password')}<p class="mu">Pelo menos 10 caracteres, com letras e números. Guarde bem: ainda não dá para recuperar a senha do dono.</p>${errBox}<button class="btn p">Criar acesso</button></form>`);$('#c_n').focus()}
/* confere a sessão ao voltar para o app ou recuperar a internet */
async function recheck(){if(!A.user||A.lock||document.hidden)return;const r=await api('me.php');if(r.st===401&&A.off)return showLogin('Sua sessão terminou. Entre de novo.');if(r.st!==200||!r.usuario||!A.user)return;
if(r.usuario.trocar_senha)return enter(r);const was=role();A.user=r.usuario;A.user.perfil=perfilOk(A.user.perfil);ls('tbperfil',A.user.superadmin?'dono':A.user.perfil);A.csrf=r.csrf;A.off=false;who();if(was!==role()){if(!canTab(S.tab))S.tab=firstTab();render()}}
addEventListener('online',recheck);document.addEventListener('visibilitychange',recheck);
const rq=s=>A.user.superadmin?s+'restaurante_id='+A.rest:'';
async function loadUsers(){A.err='';if(A.user.superadmin&&!A.rests){const q=await api('restaurantes.php');if(q.st!==200){A.err=q.erro;return render()}A.rests=q.restaurantes;A.rest=A.rests.length?A.rests[0].id:null}
if(A.user.superadmin&&!A.rest){A.users=[];return render()}
const r=await api('usuarios.php'+rq('?'));if(!A.user)return;if(r.st===200)A.users=r.usuarios.map(u=>(u.perfil=perfilOk(u.perfil),u));else A.err=r.erro;render()}
function vUsr(){const h=`<div class="bar"><b style="font:700 22px Georgia,serif">Usuários</b><span class="sp"></span>${A.rests&&A.rests.length?`<select id="u_rest" aria-label="Restaurante" style="width:auto">${A.rests.map(r=>`<option value="${r.id}" ${r.id===A.rest?'selected':''}>${esc(r.nome)}</option>`).join('')}</select>`:''}<button class="btn p" data-u="novo">Novo usuário</button></div>${A.local?'<div class="hint" style="margin:0 0 10px;border-color:var(--cl)">Provisório: estes usuários só entram neste aparelho. Com o servidor ligado, o acesso valerá em todos.</div>':''}`;
if(A.err)return h+`<div class="card">${esc(A.err)}<div class="acts"><button class="btn" data-u="recarregar">Tentar de novo</button></div></div>`;
if(!A.users)return h+'<div class="card mu">Carregando usuários...</div>';
return h+(A.users.map(u=>`<div class="card gc" ${u.ativo?'':'style="opacity:.65"'} data-u="editar" data-id="${u.id}" role="button" tabindex="0"><div class="row"><div style="flex:1;min-width:0"><b>${esc(u.nome)}</b>${u.id===A.user.id?' <span class="mu">(você)</span>':''}<div class="mu" style="overflow-wrap:anywhere">${esc(u.email)}</div><div class="mu">${!u.ativo?'Acesso desativado':u.trocar_senha?'Ainda não criou a própria senha':u.ultimo_login?'Último acesso em '+u.ultimo_login.slice(8,10)+'/'+u.ultimo_login.slice(5,7)+' às '+u.ultimo_login.slice(11,16):'Nunca entrou'}</div></div><span class="badge">${PF[u.perfil]}</span></div></div>`).join('')||'<div class="card mu">Nenhum usuário cadastrado.</div>')}
function userForm(u){const me=u&&u.id===A.user.id;openM(`<h3>${u?'Editar usuário':'Novo usuário'}</h3><form data-form="usuario" data-id="${u?u.id:''}" novalidate><label for="u_n">Nome</label><input id="u_n" maxlength="120" autocomplete="off" value="${u?esc(u.nome):''}">${u?`<p class="mu">${esc(u.email)}</p>`:'<label for="u_e">E-mail</label><input id="u_e" type="email" inputmode="email" autocapitalize="none" autocomplete="off" maxlength="160">'}<label for="u_p">Perfil</label><select id="u_p" ${me?'disabled':''}>${Object.keys(PF).map(k=>`<option value="${k}" ${k===(u?u.perfil:'recepcao')?'selected':''}>${PF[k]}</option>`).join('')}</select>${me?'<p class="mu">Você não pode mudar o próprio perfil.</p>':u?'':'<p class="mu">O sistema gera uma senha temporária para você repassar.</p>'}${errBox}<div class="acts"><button class="btn p">${u?'Salvar':'Cadastrar'}</button>${u&&!me?`<button type="button" class="btn" data-u="redef" data-id="${u.id}">Redefinir senha</button><button type="button" class="btn ${u.ativo?'d':''}" data-u="ativo" data-id="${u.id}">${u.ativo?'Desativar acesso':'Reativar acesso'}</button>`:''}<button type="button" class="btn" data-a="close">Cancelar</button></div></form>`)}
function showTemp(n,s){openM(`<h3>Senha temporária</h3><p>Passe esta senha para ${esc(n)}. Ela aparece só agora e será trocada no primeiro acesso.</p><div class="temp" id="u_tmp">${esc(s)}</div><div class="acts"><button class="btn p" data-u="copiar">Copiar senha</button><button class="btn" data-a="close">Já anotei</button></div>`)}
async function putUser(id,b){const r=await api('usuarios.php?id='+id+rq('&'),'PUT',b);if(r.st===200)loadUsers();return r}
document.addEventListener('submit',async e=>{const f=e.target,k=f.dataset.form;if(!k)return;e.preventDefault();const er=f.querySelector('.aerr'),bt=f.querySelector('button.p'),val=i=>{const x=$('#'+i);return x?x.value:''},no=m=>{er.textContent=m;bt.disabled=false};
if(bt.disabled)return;er.textContent='';bt.disabled=true;
if(k==='cadastro'){const n=val('c_n').trim(),em=val('c_e').trim().toLowerCase(),s=val('p_n');if(!n)return no('Informe o nome.');if(!okMail(em))return no('Informe um e-mail válido.');if(s.length<10||!/[A-Za-z]/.test(s)||!/\d/.test(s))return no('Use pelo menos 10 caracteres, com letras e números.');if(s!==val('p_c'))return no('As duas senhas não são iguais.');const r=await api('cadastro','POST',{nome:n,email:em,senha:s});if(r.st!==200)return no(r.erro);enter(r)}
else if(k==='login'){const em=val('l_e').trim(),s=val('l_s');if(!em||!s)return no('Informe e-mail e senha.');const r=await api('login.php','POST',{email:em,senha:s});if(r.st!==200)return no(r.erro);A.tmp=r.usuario.trocar_senha?s:'';enter(r)}
else if(k==='senha'){const n=val('p_n'),old=A.tmp||val('p_a');if(!old)return no('Informe a senha atual.');if(n.length<10||!/[A-Za-z]/.test(n)||!/\d/.test(n))return no('Use pelo menos 10 caracteres, com letras e números.');if(n!==val('p_c'))return no('As duas senhas novas não são iguais.');
const r=await api('senha.php','POST',{senha_atual:old,senha_nova:n});if(r.st!==200)return no(r.erro);A.tmp='';A.csrf=r.csrf;A.user.trocar_senha=false;if(f.dataset.forced)enter({usuario:A.user,csrf:r.csrf});else closeM();toast('Senha alterada')}
else if(k==='usuario'){const id=f.dataset.id,n=val('u_n').trim();if(!n)return no('Informe o nome.');
if(id){const b={nome:n};if(!$('#u_p').disabled)b.perfil=val('u_p');const r=await putUser(id,b);if(r.st!==200)return no(r.erro);if(+id===A.user.id){A.user.nome=n;ls('tbuser',n);who()}closeM();toast('Usuário atualizado')}
else{const b={nome:n,email:val('u_e').trim(),perfil:val('u_p')};if(!b.email)return no('Informe o e-mail.');if(A.user.superadmin)b.restaurante_id=A.rest;const r=await api('usuarios.php','POST',b);if(r.st!==201)return no(r.erro);showTemp(n,r.senha_temporaria);loadUsers()}}});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-u]');if(!b)return;const k=b.dataset.u,u=A.users&&A.users.find(x=>x.id==b.dataset.id);
if(k==='eye'){const i=$('#'+b.dataset.for),s=i.type==='password';i.type=s?'text':'password';b.textContent=s?'Ocultar':'Mostrar'}
else if(k==='conta')openM(`<h3>${esc(A.user.nome)}</h3><p class="mu">${A.off?'Sem conexão com o servidor':esc(A.user.email)+' · '+(A.user.superadmin?'Administrador da plataforma':PF[A.user.perfil])}</p>${outras().length?`<h4 class="sec">Outras telas</h4><div class="mn">${outras().map(t=>`<button class="btn" data-a="tab" data-v="${t}">${TABS[t]}</button>`).join('')}</div>`:''}<div class="acts" style="margin-top:16px">${A.off?'':'<button class="btn" data-u="senha">Trocar senha</button>'}<button class="btn d" data-u="sair">Sair</button><button class="btn" data-a="close">Fechar</button></div>`);
else if(k==='senha')openM('<h3>Trocar senha</h3>'+passForm(false));
else if(k==='equipe'){closeM();S.tab='usr';render();loadUsers()}
else if(k==='recarregar')loadUsers();
else if(k==='novo')userForm();else if(k==='editar'&&u)userForm(u);
else if(k==='redef'){const r=await putUser(u.id,{redefinir_senha:true});if(r.st!==200)return toast(r.erro);showTemp(u.nome,r.senha_temporaria)}
else if(k==='ativo'){const r=await putUser(u.id,{ativo:!u.ativo});if(r.st!==200)return toast(r.erro);closeM();toast(u.ativo?'Acesso de '+u.nome+' desativado':'Acesso de '+u.nome+' reativado')}
else if(k==='copiar'){try{await navigator.clipboard.writeText($('#u_tmp').textContent);toast('Senha copiada')}catch(x){getSelection().selectAllChildren($('#u_tmp'));toast('Selecione e copie a senha')}}
else if(k==='sair'){const r=await api('logout.php','POST');if(r.st===200||r.st===401)showLogin();else toast('Para sair é preciso estar conectado ao servidor')}});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('.card[data-u]'))e.target.click()});
document.addEventListener('change',e=>{if(e.target.id==='u_rest'){A.rest=+e.target.value;A.users=null;render();loadUsers()}});
