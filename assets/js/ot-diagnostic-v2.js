/* Diagnóstico Digital V2 — interactive self-assessment */
(() => {
  'use strict';
  const steps=[...document.querySelectorAll('.step')];
  const bar=document.getElementById('bar');
  const progress=document.querySelector('.progress');
  const stepLabel=document.getElementById('stepLabel');
  const liveState=document.querySelector('.live-state');
  const answers={};
  const scores={presenca:null,site:null,google:null,whatsapp:null,dados:null};
  const phone='5511912459144';
  let current=0;
  let advanceTimer=null;

  const scoreMap={
    estrutura:{
      'Ainda não tenho site':{presenca:2,site:1},
      'O site está antigo ou difícil de usar':{presenca:3,site:2},
      'O site está atualizado e reflete a marca':{presenca:4,site:4},
      'Site atualizado com páginas por oferta':{presenca:5,site:5}
    },
    google:{
      'Quase não apareço':{google:1},
      'Tenho perfil, mas pouco movimento':{google:2},
      'Apareço e recebo avaliações':{google:4},
      'Acompanho buscas locais e avaliações':{google:5}
    },
    whatsapp:{
      'O cliente precisa procurar meu número':{whatsapp:1},
      'Tenho WhatsApp Business básico':{whatsapp:2},
      'Uso mensagens, catálogo ou etiquetas':{whatsapp:4},
      'Está integrado ao site e às campanhas':{whatsapp:5}
    },
    dados:{
      'Não acompanho dados':{dados:1},
      'Olho só curtidas e seguidores':{dados:2},
      'Vejo Analytics ou relatórios às vezes':{dados:4},
      'Meço contatos e campanhas por origem':{dados:5}
    }
  };

  const routes={
    presenca:{title:'Fortalecer presença e confiança',text:'Sua prioridade inicial é fazer o negócio transmitir mais autoridade antes do primeiro contato.'},
    site:{title:'Estruturar site e caminho de conversão',text:'Comece com uma página que mostre o que você faz, um exemplo real e como pedir orçamento.'},
    google:{title:'Ganhar presença e descoberta no Google',text:'Há espaço para estruturar busca local, perfil, páginas e sinais que ajudam o cliente a encontrar sua empresa.'},
    whatsapp:{title:'Organizar atendimento e conversão',text:'Facilite o primeiro contato. Um botão junto de cada serviço pode iniciar a conversa com o assunto já preenchido.'},
    dados:{title:'Implantar mensuração e aprendizado',text:'Anote de onde vêm os pedidos de orçamento e compare os canais antes de investir mais.'},
    ecossistema:{title:'Integrar canais e evoluir o ecossistema',text:'Sua base já tem bons sinais. O próximo ganho está em conectar presença, atendimento, busca e mensuração.'}
  };

  function show(i,shouldScroll=true){
    if(advanceTimer!==null){clearTimeout(advanceTimer);advanceTimer=null;}
    current=Math.max(0,Math.min(i,steps.length-1));
    steps.forEach((s,idx)=>{s.classList.toggle('active',idx===current);s.querySelectorAll('.opt').forEach(o=>o.disabled=idx!==current);});
    const answered=Math.min(current,5);
    if(bar) bar.style.width=((answered/5)*100)+'%';
    if(progress){
      progress.setAttribute('aria-valuemax','5');
      progress.setAttribute('aria-valuenow',String(answered));
    }
    if(stepLabel) stepLabel.textContent=current<5?('sinal '+(current+1)+' de 5'):(current===5?'finalização':'resultado');
    if(shouldScroll&&matchMedia('(max-width:980px)').matches){
      document.getElementById('quiz')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
    }
  }

  function renderSignals(changedKeys=[]){
    Object.entries(scores).forEach(([key,value])=>{
      const row=document.querySelector('[data-signal="'+key+'"]');
      if(!row)return;
      const numeric=Number(value||0);
      row.dataset.score=String(numeric);
      const valueEl=row.querySelector('.signal-value');
      if(valueEl)valueEl.textContent=numeric?numeric+'/5':'—';
      row.setAttribute('aria-label',row.dataset.label+': '+(numeric?numeric+' de 5':'aguardando resposta'));
      if(changedKeys.includes(key)){
        row.classList.remove('is-updated');
        void row.offsetWidth;
        row.classList.add('is-updated');
        setTimeout(()=>row.classList.remove('is-updated'),520);
      }
    });
  }

  function updateLiveState(){
    if(!liveState)return;
    const read=Object.values(scores).filter(v=>Number(v)>0).length;
    liveState.textContent=read?read+'/5 sinais lidos':(answers.objetivo?'objetivo definido':'aguardando respostas');
  }

  function applyScore(groupName,value){
    const update=scoreMap[groupName]?.[value];
    if(!update){updateLiveState();return;}
    const changed=[];
    Object.entries(update).forEach(([key,score])=>{scores[key]=score;changed.push(key);});
    renderSignals(changed);
    updateLiveState();
  }

  function routeForResult(){
    const known=Object.entries(scores).filter(([,value])=>Number(value)>0);
    if(!known.length)return routes.ecossistema;
    const weakest=[...known].sort((a,b)=>a[1]-b[1])[0];
    if(weakest[1]<=3)return routes[weakest[0]]||routes.ecossistema;
    const objective=answers.objetivo||'';
    if(objective==='Transmitir mais confiança aos clientes')return routes.presenca;
    if(objective==='Gerar mais contatos'||objective==='Vender produto ou serviço')return scores.site<4?routes.site:routes.whatsapp;
    return routes.ecossistema;
  }

  function overallScore(){
    const values=Object.values(scores).filter(v=>Number(v)>0).map(Number);
    if(!values.length)return null;
    return Math.round((values.reduce((a,b)=>a+b,0)/values.length)*10)/10;
  }

  function next(){show(current+1)}
  document.querySelectorAll('[data-start-link]').forEach(link=>link.addEventListener('click',e=>{e.preventDefault();show(0)}));
  document.querySelectorAll('[data-back]').forEach(btn=>btn.addEventListener('click',()=>show(current-1)));

  document.querySelectorAll('[data-restart]').forEach(btn=>btn.addEventListener('click',()=>{
    Object.keys(answers).forEach(k=>delete answers[k]);
    Object.keys(scores).forEach(k=>scores[k]=null);
    document.querySelectorAll('.opt.selected').forEach(o=>o.classList.remove('selected'));
    const f=document.getElementById('nomeNegocio');if(f)f.value='';
    document.getElementById('actionPlan')?.replaceChildren();
    document.querySelectorAll('.ot-gaps input').forEach(input=>input.checked=false);
    document.getElementById('waLink')?.removeAttribute('href');
    renderSignals();
    updateLiveState();
    show(0);
  }));

  document.querySelectorAll('.opts').forEach(group=>{
    group.addEventListener('click',e=>{
      const btn=e.target.closest('.opt');
      if(!btn||group.closest('.step')!==steps[current]||advanceTimer!==null)return;
      group.querySelectorAll('.opt').forEach(o=>o.disabled=true);
      group.querySelectorAll('.opt').forEach(o=>o.classList.remove('selected'));
      btn.classList.add('selected');
      const value=btn.dataset.value||btn.textContent.trim();
      answers[group.dataset.name]=value;
      applyScore(group.dataset.name,value);
      advanceTimer=setTimeout(()=>{advanceTimer=null;next();},180);
    });
  });

  function escapeHtml(value){
    return String(value).replace(/[&<>'"]/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[s]));
  }

  const actionOptions={
    site:['Defina a oferta principal e organize uma página com serviços, provas reais e contato direto.','Revise a abertura do site, os exemplos de trabalho e os botões de contato em um celular.'],
    google:['Atualize o Perfil da Empresa no Google, com endereço, horário, fotos e serviços corretos.','Revise as buscas locais pelas quais clientes podem encontrar seus serviços.'],
    whatsapp:['Configure uma mensagem de boas-vindas e um caminho simples de atendimento no WhatsApp Business.','Registre a origem dos contatos e acompanhe o tempo de resposta.'],
    dados:['Registre semanalmente contatos recebidos, propostas enviadas e vendas fechadas.','Compare os canais de captação e acompanhe quais realmente geram oportunidades.']
  };
  // Optional business needs refine the plan without changing the five measured signals.
  const guidance=new Map([
    ['marca','Compare o site e os perfis da empresa. Padronize o logotipo, as cores e a frase que explica seu principal serviço.'],
    ['redes','Atualize a descrição e o link de contato no Instagram e no Facebook. Se atende empresas, publique um projeto no LinkedIn com um link para o site.'],
    ['busca','Inclua no site respostas sobre serviços e cidades atendidas. Confira o Maps e acompanhe as buscas no Search Console. Isso ajuda no SEO local e na leitura por IAs, sem garantir citações.'],
    ['midia','Ligue cada campanha a uma página específica e compare os pedidos de orçamento por origem antes de ampliar o investimento.']
  ]);
  function recommendedActions(){
    const extras=Array.from(document.querySelectorAll('.ot-gaps input:checked'),el=>guidance.get(el.value)).filter(Boolean);
    const ranked=Object.keys(actionOptions).map((key,index)=>({key,index,score:scores[key]??0})).sort((a,b)=>a.score-b.score||a.index-b.index).slice(0,3).map(({key,score})=>actionOptions[key][score>=4?1:0]);
    // Keep one action for the weakest signal. Group related needs when all are selected.
    if(extras.length>2)extras.splice(0,extras.length-1,extras.slice(0,-1).join(' '));
    return [ranked[0],...extras,...ranked.slice(1)].slice(0,3);
  }
  function finish(){
    if(current!==5||!['objetivo','estrutura','google','whatsapp','dados'].every(key=>answers[key]))return;
    const name=(document.getElementById('nomeNegocio')?.value||'').trim();
    answers.nome=name||'Ainda não informado';
    const route=routeForResult();
    const avg=overallScore();
    const priority=document.getElementById('priorityTitle');
    const priorityText=document.getElementById('priorityText');
    const scoreEl=document.getElementById('overallScore');
    if(priority)priority.textContent=route.title;
    if(priorityText)priorityText.textContent=route.text;
    if(scoreEl)scoreEl.textContent=avg?avg.toFixed(1).replace('.',',')+'/5':'—';

    const summary=document.getElementById('summary');
    if(summary){
      summary.innerHTML='<strong>Seus sinais:</strong><br>'+
        'Presença '+(scores.presenca||'—')+'/5 · Site '+(scores.site||'—')+'/5 · Google '+(scores.google||'—')+'/5 · WhatsApp '+(scores.whatsapp||'—')+'/5 · Dados '+(scores.dados||'—')+'/5';
    }

    const plan=document.getElementById('actionPlan');
    const actions=recommendedActions();
    if(plan){plan.replaceChildren(...actions.map(action=>{const li=document.createElement('li');li.textContent=action;return li;}));}

    const message=[
      'Olá, OT! Concluí o Diagnóstico Digital no site.',
      '',
      'Negócio: '+(answers.nome||'Não informado'),
      'Objetivo: '+(answers.objetivo||'Não informado'),
      'Estrutura atual: '+(answers.estrutura||'Não informado'),
      'Google: '+(answers.google||'Não informado'),
      'WhatsApp: '+(answers.whatsapp||'Não informado'),
      'Dados: '+(answers.dados||'Não informado'),
      '',
      'Sinais: Presença '+(scores.presenca||'—')+'/5 | Site '+(scores.site||'—')+'/5 | Google '+(scores.google||'—')+'/5 | WhatsApp '+(scores.whatsapp||'—')+'/5 | Dados '+(scores.dados||'—')+'/5',
      'Prioridade inicial: '+route.title,
      'Ações sugeridas: '+actions.join(' | '),
      '',
      'Quero entender os próximos passos.'
    ].join('\n');
    const link=document.getElementById('waLink');
    if(link)link.href='https://wa.me/'+phone+'?text='+encodeURIComponent(message);
    show(6);
  }

  document.querySelectorAll('[data-finish]').forEach(btn=>btn.addEventListener('click',finish));
  renderSignals();
  updateLiveState();
  show(0,false);
})();
