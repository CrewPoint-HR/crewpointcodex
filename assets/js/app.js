/*!
 * CrewPoint — crewpoint-hr.github.io
 * Copyright (c) 2024-2025. All rights reserved.
 */
(function(){
'use strict';

// ── Security ──
var FORM_RATE_LIMIT_KEY = 'cp_last_submit';
var FORM_RATE_LIMIT_MS  = 5 * 60 * 1000; // 5 минут между отправками
var PAGE_LOAD_TIME      = Date.now();     // таймер загрузки

// ── Helpers ──

var $=function(sel,ctx){return(ctx||document).querySelector(sel);},$$=function(sel,ctx){return(ctx||document).querySelectorAll(sel);},setText=function(id,text){var el=$('#'+id);if(el)el.textContent=text;};

// ── Cached DOM ──

var header=$('#header'),contactTrigger=$('#contactTrigger'),mobileMenu=$('#mobileMenu'),sheet=$('#sheet'),sheetOverlay=$('#sheetOverlay'),stickyBar=$('#stickyBar'),formSection=$('#form');

// ── State ──

var ticking=false;

// ══════════════════════════════════════
// SCROLL LOCK (ПРЕДОТВРАЩЕНИЕ СДВИГА МАКЕТА)
// ══════════════════════════════════════

var scrollLocks=0;
function getScrollbarWidth(){return window.innerWidth-document.documentElement.clientWidth;}
function lockScroll(){if(scrollLocks===0){var scrollbarWidth=getScrollbarWidth();if(scrollbarWidth>0){var pad=scrollbarWidth+'px';document.body.style.paddingRight=pad;if(header)header.style.paddingRight=pad;if(stickyBar)stickyBar.style.paddingRight=pad;if(contactTrigger)contactTrigger.style.paddingRight=pad;}document.body.style.overflow='hidden';}scrollLocks++;}
function unlockScroll(){scrollLocks--;if(scrollLocks<=0){scrollLocks=0;document.body.style.paddingRight='';if(header)header.style.paddingRight='';if(stickyBar)stickyBar.style.paddingRight='';if(contactTrigger)contactTrigger.style.paddingRight='';document.body.style.overflow='';}}

// ══════════════════════════════════════
// SCROLL
// ══════════════════════════════════════

const smallScreen = matchMedia('(max-width: 768px)');
const mapFrame = $('.chart-frame');
const breakdown = $('#breakdown');
const calculatorInputs = $('.estimate-inputs');
function updateMobileTotal(){
    if (!breakdown || !stickyBar || innerWidth>768) return;
    const editing = calculatorInputs.getBoundingClientRect().top < innerHeight-190
        && breakdown.getBoundingClientRect().top > innerHeight-205;
    stickyBar.classList.toggle('show-estimate',editing && !$('#figures').hidden);
}
// Desktop controls only change at the two scroll thresholds.
let lastZone = -1;
function updateDesktopControls(y) {
    const zone = y>400 ? 2 : y>80 ? 1 : 0;
    if(zone===lastZone) return;
    lastZone=zone;
    if(header) header.classList.toggle('scrolled',zone>=1);
    if(contactTrigger) contactTrigger.classList.toggle('visible',zone===2);
}
function updateControls() {
    const y = window.scrollY;
    // Finish viewport reads before changing the fixed header or mobile bar.
    if(stickyBar && innerWidth<=768) {
        let show = y>600;
        if(show && mapFrame) {
            const rect = mapFrame.getBoundingClientRect();
            if(rect.top<window.innerHeight && rect.bottom>0) show=false;
        }
        if(show && formSection) {
            const rect=formSection.getBoundingClientRect();
            if(rect.top<window.innerHeight && rect.bottom>0) show=false;
        }
        updateMobileTotal();
        stickyBar.classList.toggle('visible',show);
    }
    updateDesktopControls(y);
    ticking=false;
}
window.addEventListener('scroll',function(){
    if(!smallScreen.matches) return updateDesktopControls(window.scrollY);
    if(ticking)return;
    ticking=true;
    requestAnimationFrame(updateControls);
},{passive:true});
window.addEventListener('resize',updateControls);
updateControls();

// ══════════════════════════════════════
// MOBILE MENU
// ══════════════════════════════════════

function toggleMenu(){if(!mobileMenu)return;mobileMenu.classList.toggle('active');var isOpen=mobileMenu.classList.contains('active');if(isOpen)lockScroll();else unlockScroll();if(burgerBtn){burgerBtn.classList.toggle('active',isOpen);burgerBtn.setAttribute('aria-expanded',isOpen);burgerBtn.setAttribute('aria-label',isOpen?'Закрыть меню':'Открыть меню');}}
var burgerBtn=$('#burgerBtn'),mobileClose=$('#mobileClose'),stickyContactBtn=$('#stickyContact');
if(burgerBtn) {
    burgerBtn.addEventListener('click',toggleMenu);
    window.matchMedia('(min-width:1081px)').addEventListener('change', e=>{
        if(e.matches && mobileMenu.classList.contains('active'))toggleMenu();
    });
}
if(mobileClose)mobileClose.addEventListener('click',toggleMenu);
if(stickyContactBtn)stickyContactBtn.addEventListener('click',openSheet);
if(mobileMenu)$$('a',mobileMenu).forEach(function(link){link.addEventListener('click',toggleMenu);});

// ══════════════════════════════════════
// FAQ
// ══════════════════════════════════════

var faqList=$('#faqList');
if (faqList) {
    const buttons = $$('.faq-q', faqList);
    buttons.forEach((button,index)=>{
        const item = button.parentElement;
        const answer = $('.faq-a',item);
        answer.id = 'answer-'+index;
        button.setAttribute('aria-controls', answer.id);
        button.setAttribute('aria-expanded', String(item.classList.contains('active')));
        button.addEventListener('click',()=>{
            const expand = !item.classList.contains('active');
            buttons.forEach(current=>{
                const active = expand && button===current;
                current.setAttribute('aria-expanded', String(active));
                current.parentElement.classList.toggle('active',active);
            });
        });
    });
}

// ══════════════════════════════════════
// The contract length is measured in paid months. Charge each expense once.
const estimate = $('#calc');
if (estimate) {
    const trip = window.crewTrip;
    const save = $('#saveEstimate');
    const feedback = $('#saveFeedback');
    const savedLink = $('#savedLink');
    const hint = feedback.textContent;
    const graph = window.createEarningsGraph?.($('#balanceGraph'));
    const rate = $('#incomeRate');
    const term = $('#incomeTerm');
    const fare = $('#incomeTravel');
    const presets = {
        rate: [100000,150000,200000],
        term: [3,4,6,9],
        crabRate: [300000,400000,500000],
        crabTerm: [2,3],
        fare: [0,30000,60000,100000]
    };
    const fields = [
        {input:rate, group:$('#chipSalary'), error:'rateError', min:1, digits:8, unit:'₽'},
        {input:term, group:$('#chipMonths'), error:'termError', min:1, digits:2, unit:'мес.'},
        {input:fare, group:$('#chipFlights'), error:'travelError', min:0, digits:8, unit:'₽'}
    ];
    const format = n => n.toLocaleString('ru-RU');
    const rub = n => format(n) + ' ₽';
    const dayForm = new Intl.PluralRules('ru');
    function duration(days) {
        const months = Math.floor(days/30);
        const part = days % 30;
        const word = {one:'день',few:'дня',many:'дней'}[dayForm.select(part)];
        return [months && format(months)+' мес.',part && part+' '+word].filter(Boolean).join(' ');
    }
    function read(field) {
        const raw = field.input.value.replace(/\s/g,'');
        const ok = /^\d+$/.test(raw) && raw.length<=field.digits && Number(raw)>=field.min;
        field.input.setAttribute('aria-invalid',String(!ok));
        const message = field.input===term ? 'Укажите от 1 до 99 полных месяцев.' :
            'Введите целую сумму от '+field.min+' до 99 999 999 ₽.';
        setText(field.error,ok?'':message);
        const n = ok ? Number(raw) : NaN;
        $$('.chip',field.group).forEach(button=>{
            const active = Number(button.dataset.value)===n;
            button.classList.toggle('active',active);
            button.setAttribute('aria-pressed',String(active));
        });
        return n;
    }
    function calculate() {
        const plan = $('#chipPackage .active');
        const cost = Number(plan.dataset.value);
        const [salary,months,travel] = fields.map(read);
        const invalid = [salary,months,travel].some(Number.isNaN);
        save.disabled = invalid;
        savedLink.hidden = true;
        feedback.textContent = invalid ? '' : hint;
        $('#figures').hidden = invalid;
        $('#balanceGraph').hidden = invalid || !graph;
        $('#calcNoResult').hidden = !invalid;
        updateMobileTotal();
        if (invalid) {
            setText('calcNoResult','Проверьте выделенные поля, чтобы увидеть расчёт.');
            return;
        }
        const gross = salary*months;
        const expense = cost+travel;
        const net = gross-expense;
        const days = Math.ceil(expense*30/salary);
        const loss = net < 0;
        graph?.update({salary,months,expense,days});
        const share = Math.min(99.9, Math.round(net*1000/gross)/10).toLocaleString('ru-RU');
        $('#figures').classList.toggle('shortfall',loss);
        setText('netLabel',loss?'Не хватит до окупаемости':'Останется за контракт');
        setText('calcProfit',rub(Math.abs(net)));
        $('#netShare').hidden = net<=0;
        setText('netShare',(share==='0'?'менее 0,1':share)+'% зарплаты');
        setText('quickLabel',loss?'Не хватит':'Останется за рейс');
        setText('quickValue',rub(Math.abs(net)));
        $('#calcProfit').classList.toggle('long-amount',Math.abs(net)>=100000000);
        setText('netNote',loss?'Расходы превысят зарплату за рейс.':net===0?
            'Вся зарплата уйдёт на пакет и дорогу.':
            'В среднем '+rub(Math.round(net/months))+' в месяц после расходов');
        setText('grossFormula',rub(salary)+' × '+months+' мес.');
        setText('calcEarnings',rub(gross));
        setText('planCost','Пакет «'+plan.firstChild.textContent.trim()+'»');
        setText('calcInvestment','−'+rub(cost));
        setText('travelCost',(travel?'−':'')+rub(travel));
        setText('payback',loss?'Расходы не окупятся за рейс':'Окупаемость за '+duration(days));
        setText('paybackText',loss?
            'При той же ставке понадобится ещё '+duration(days-months*30)+' оплачиваемой работы.':
            'За это время зарплата покроет '+rub(expense)+(travel?' за пакет и дорогу.':' за пакет услуг.'));
        // Segment widths reflect the share of total earnings.
        $('#shareBalance').style.flexGrow = Math.max(0,net);
        $('#sharePackage').style.flexGrow = cost;
        $('#shareTrip').style.flexGrow = travel;
    }
    function setPresets(field,values) {
        field.group.replaceChildren(...values.map(n=>{
            const el = document.createElement('button');
            el.type='button';
            el.className='chip';
            el.dataset.value=n;
            el.textContent=format(n)+' '+field.unit;
            el.addEventListener('click',()=>{
                field.edited=true;
                field.input.value=format(n);
                calculate();
            });
            return el;
        }));
    }
    const experienced = plan=>['crab','upgrade'].includes(plan);
    const isCrab = plan=>['crab','start-crab'].includes(plan);
    const chips = [...$$('#chipPackage .chip')];
    const experience = $$('#calc [data-exp]');
    const example = $('.estimate');
    const foreign = $('.foreign-estimate');
    let currentPlan;
    function choosePlan(plan,explicit=true) {
        const global = plan==='global';
        const selected = chips.find(button=>button.dataset.plan===plan);
        if (!selected && !global) return;
        currentPlan=plan;
        example.hidden = global;
        foreign.hidden = !global;
        $('#calc .fineprint').hidden = global;
        $('#calc .atlas-intro p').hidden = global;
        if (explicit) trip.selectPlan(plan,true);
        trip.onPlanChange?.(plan);
        if (global) {
            stickyBar?.classList.remove('show-estimate');
            return;
        }
        const sea = experienced(plan);
        for (const button of experience) {
            const active = (button.dataset.exp==='sea')===sea;
            button.classList.toggle('active',active);
            button.setAttribute('aria-pressed',String(active));
        }
        for(const button of chips) {
            button.hidden=experienced(button.dataset.plan)!==sea;
            button.classList.toggle('active',button===selected);
            button.setAttribute('aria-pressed',String(button===selected));
        }
        const crab = isCrab(plan);
        $('#calcPlan').dataset.choice=plan;
        const note = {
            docs:'Для тех, кто сам нашёл работу. Введите ставку из своей вакансии.',
            start:'Подготовка к первому рейсу. Уже нашли работодателя? Сравните с пакетом «Документы».',
            pro:'Сначала первый рейс, затем повышение. Из дохода за один рейс вычитаем стоимость обоих этапов.',
            upgrade:'Для моряков со стажем. Расчёт за один рейс вахтенным матросом после повышения.',
            crab:'Если у вас уже был рейс, учитываем подготовку к переходу на краболов и доход за одну путину.',
            'start-crab':'120 000 ₽ за старт и 150 000 ₽ за переход. Доход только за одну путину, без зарплаты за первый рейс на траулере.'
        }[plan];
        $('#planInfo').hidden = !note;
        setText('planInfo',note || '');
        // Set an example for each fleet, retaining any values set by the visitor.
        if (!fields[0].edited) rate.value = format(crab?300000:150000);
        if (!fields[1].edited) term.value = crab?'3':'6';
        setPresets(fields[0],crab?presets.crabRate:presets.rate);
        setPresets(fields[1],crab?presets.crabTerm:presets.term);
        calculate();
    }
    fields.forEach(field=>{
        const {input} = field;
        input.addEventListener('focus',()=>input.select());
        input.addEventListener('input',()=>{
            field.edited=true;
            calculate();
        });
        input.addEventListener('blur',()=>{
            if(input.getAttribute('aria-invalid')==='false') {
                input.value=format(Number(input.value.replace(/\s/g,'')));
            }
        });
    });
    const params = new URLSearchParams(location.search);
    const names = ['salary','months','travel'];
    if (trip.shared) fields.forEach((field,i)=>{
        const value = params.get(names[i]);
        if (value && /^\d+$/.test(value) && value.length<=field.digits && Number(value)>=field.min) {
            field.input.value = format(Number(value));
            field.edited=true;
        }
    });
    chips.forEach(button=>button.addEventListener('click',()=>choosePlan(button.dataset.plan)));
    experience.forEach(button=>button.addEventListener('click',()=>{
        const sea=button.dataset.exp==='sea';
        if (experienced(currentPlan)===sea) return;
        choosePlan(isCrab(currentPlan) ? (sea?'crab':'start-crab') : (sea?'upgrade':'pro'));
    }));
    $('#showRoubles').addEventListener('click',()=>{
        choosePlan('start');
        experience[0].focus({preventScroll:true});
    });
    save.addEventListener('click',async ()=>{
        if(save.disabled || currentPlan==='global') return;
        const url=new URL('details.html',location.href);
        url.hash='calc';
        // Never clone location.search or serialise the application.
        url.searchParams.set('plan',currentPlan);
        const codes=trip.codes();
        for (const key of ['vessel','station','cabin']) {
            if(codes[key]) url.searchParams.set(key,codes[key]);
        }
        fields.forEach((field,i)=>url.searchParams.set(names[i],String(read(field))));
        try {
            await navigator.clipboard.writeText(url.href);
            feedback.textContent='Ссылка скопирована. Откройте её на любом устройстве.';
        } catch {
            savedLink.value=url.href;
            savedLink.hidden=false;
            savedLink.select();
            feedback.textContent='Скопируйте выделенную ссылку.';
        }
    });
    setPresets(fields[2],presets.fare);
    choosePlan(trip.initialPlan(),false);
    trip.estimate = choosePlan;
    trip.currentPlan = ()=>currentPlan;
}

// FORM → TELEGRAM (через Cloudflare Worker)
// ══════════════════════════════════════

var FORM_PROXY_URL='https://crewpoint-form.pubgdix.workers.dev';

function showFormSuccess(){
    const form=$('#ctaForm'), panel=$('#formSuccess');
    const before=form.getBoundingClientRect();
    form.style.display='none';
    panel.classList.add('show');
    // Keep a late response from taking the reader back to a form they left.
    if(before.bottom<=0 || before.top>=innerHeight)return;
    const rect=panel.getBoundingClientRect();
    const top=header.getBoundingClientRect().bottom+14;
    if(rect.top<top || rect.bottom>innerHeight){
        panel.scrollIntoView({block:rect.top<top || rect.height>innerHeight-top?'start':'nearest'});
    }
}

function showFormError(){
    var form=$('#ctaForm');if(!form)return;
    var existing=$('#formError');if(existing){existing.style.display='block';return;}
    var errorEl=document.createElement('div');
    errorEl.id='formError';
    errorEl.setAttribute('role','alert');
    errorEl.style.cssText='margin-top:16px;padding:20px 24px;background:rgba(229,83,75,0.06);border:1px solid rgba(229,83,75,0.2);border-radius:12px;text-align:center';
    errorEl.innerHTML='<p style="font-size:.9rem;color:var(--red);font-weight:600;margin-bottom:12px">Не удалось отправить заявку</p><p style="font-size:.85rem;color:var(--text-secondary);line-height:1.6;margin-bottom:16px">Попробуйте ещё раз или свяжитесь с Ильёй напрямую.</p><div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><a data-channel="wa" target="_blank" rel="noopener noreferrer" style="padding:12px 20px;background:#25D366;color:#fff;border-radius:8px;font-weight:600;font-size:.85rem;text-decoration:none">📱 WhatsApp</a><a data-channel="tg" target="_blank" rel="noopener noreferrer" style="padding:12px 20px;background:#2AABEE;color:#fff;border-radius:8px;font-weight:600;font-size:.85rem;text-decoration:none">✈ Telegram</a><a data-channel="phone" style="padding:12px 20px;background:rgba(255,255,255,0.08);color:#fff;border:1px solid rgba(255,255,255,0.15);border-radius:8px;font-weight:600;font-size:.85rem;text-decoration:none">Позвонить</a></div>';
    // Reuse the active contact links even if the config script is unavailable.
    for(const [channel, prefix] of Object.entries({wa:'https://wa.me/',tg:'https://t.me/',phone:'tel:'})){
        const link=errorEl.querySelector('[data-channel="'+channel+'"]');
        const source=document.querySelector('footer a[href^="'+prefix+'"]');
        if(!source){link.remove();continue;}
        link.href=source.href;
        if(channel==='phone')link.textContent=source.textContent;
    }
    form.appendChild(errorEl);
    const rect=form.getBoundingClientRect();
    if(rect.bottom>innerHeight && rect.top<innerHeight && formSubmitBtn.getBoundingClientRect().top<innerHeight){
        errorEl.scrollIntoView({block:'nearest'});
    }
}

var formSubmitBtn=$('#formSubmitBtn');
if(formSubmitBtn){
    $('#ctaForm').addEventListener('submit',function(event){
        event.preventDefault();
        if (formSubmitBtn.disabled) return;
        setText('validation','');
        if ($('#formError')) $('#formError').remove();

        // 1. Honeypot: бот заполнил — тихо игнорируем
        var honeypot=$('#formWebsite');
        if(honeypot&&honeypot.value.trim()!==''){
            formSubmitBtn.disabled=true;
            showFormSuccess();
            return;
        }

        // 2. Тайминг: слишком быстро — это бот (< 2 секунд с момента загрузки)
        if(Date.now()-PAGE_LOAD_TIME < 2000){
            setText('validation','Повторите отправку через пару секунд.');
            return;
        }

        // 3. Rate limit: не чаще раза в 5 минут с одного браузера
        try{
            var lastSubmit=parseInt(sessionStorage.getItem(FORM_RATE_LIMIT_KEY)||'0',10);
            if(Date.now()-lastSubmit < FORM_RATE_LIMIT_MS){
                var minLeft=Math.ceil((FORM_RATE_LIMIT_MS-(Date.now()-lastSubmit))/60000);
                var name=$('#formName'),phone=$('#formPhone');
                if(name)name.style.borderColor='';
                if(phone)phone.style.borderColor='';
                var existing=$('#formError');
                if(existing)existing.remove();
                var rateEl=document.createElement('div');
                rateEl.id='formError';
                rateEl.style.cssText='margin-top:16px;padding:16px 20px;background:rgba(201,168,76,0.06);border:1px solid rgba(201,168,76,0.2);border-radius:12px;text-align:center';
                rateEl.innerHTML='<p style="font-size:.88rem;color:var(--gold)">Заявка уже отправлена. Повторно можно через '+minLeft+' мин.</p>';
                $('#ctaForm').appendChild(rateEl);
                return;
            }
        }catch(e){}

        // 4. Валидация имени (только буквы, минимум 2 символа)
        var name=$('#formName'),phone=$('#formPhone'),pkg=$('#formPackage'),city=$('#formCity');
        if(!name.value.trim()||name.value.trim().length<2){
            setText('validation','Укажите имя буквами, минимум два символа.');name.focus();return;
        }
        if(!/^[а-яёА-ЯЁa-zA-Z\s\-]+$/.test(name.value.trim())){
            setText('validation','Укажите имя буквами, минимум два символа.');name.focus();return;
        }

        // 5. Валидация телефона
        var cleanPhone=phone.value.replace(/\D/g,'');
        if(cleanPhone.length!==11){setText('validation','Введите полный номер телефона, начиная с +7.');phone.focus();return;}

        formSubmitBtn.disabled=true;formSubmitBtn.textContent='Отправка...';

        var now=new Date(),time=now.toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}),page=window.location.pathname.includes('details')?'details.html':'index.html';

        // Keep the existing endpoint contract, including when a package and a role are both selected.
        const position = $('#formRole');
        const parts = [pkg,position,$('#formVessel'),$('#formCabin')].filter(field=>field?.value)
            .map(field=>field.selectedOptions[0].textContent);
        const question=$('#formQuestion').value.trim().replace(/\s+/g,' ').replace(/[<>]/g,'');
        if (question) parts.push('Вопрос — '+question);
        if (window.crewTrip.invited) parts.push('По рекомендации друга');
        const interest=parts.join(' · ') || 'Не выбран';

        fetch(FORM_PROXY_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:name.value.trim(),phone:phone.value.trim(),package:interest,city:city.value.trim()||'Не указан',page:page,time:time,_hp:honeypot?honeypot.value:''})})
        .then(function(response){
            if(response.ok){
                // Сохраняем время успешной отправки
                try{sessionStorage.setItem(FORM_RATE_LIMIT_KEY,Date.now().toString());}catch(e){}
                showFormSuccess();
            }else throw new Error('Server error '+response.status);
        })
        .catch(function(error){
            console.error('Form send error:',error);
            formSubmitBtn.disabled=false;formSubmitBtn.textContent='Получить консультацию →';
            showFormError();
        });
    });
}
$$('#ctaForm input').forEach(function(input){input.addEventListener('focus',function(){input.style.borderColor='var(--border-subtle)';});input.addEventListener('input',function(){input.style.borderColor='var(--border-subtle)';});});
function applyPhoneMask(el){if(!el)return;function formatPhone(e){var v=e.target.value.replace(/\D/g,'');if(!v.length)return;if(v[0]==='8')v='7'+v.substring(1);if(v[0]!=='7')v='7'+v;var f='+7';if(v.length>1)f+=' ('+v.substring(1,4);if(v.length>4)f+=') '+v.substring(4,7);if(v.length>7)f+='-'+v.substring(7,9);if(v.length>9)f+='-'+v.substring(9,11);e.target.value=f;}el.addEventListener('input',formatPhone);el.addEventListener('paste',function(e){setTimeout(function(){el.dispatchEvent(new Event('input'));},0);});}
applyPhoneMask($('#formPhone'));

// ══════════════════════════════════════
// SCROLL REVEAL
// ══════════════════════════════════════

function revealVisibleFallback(){var buffer=140,viewH=window.innerHeight||document.documentElement.clientHeight;$$('.reveal').forEach(function(e){if(e.classList.contains('visible'))return;var rect=e.getBoundingClientRect();if(rect.top<viewH+buffer&&rect.bottom>-buffer)e.classList.add('visible');});}
function initReveal(){var els=$$('.reveal');if(!('IntersectionObserver' in window)){els.forEach(function(e){e.classList.add('visible');});return;}var obs=new IntersectionObserver(function(entries){entries.forEach(function(en){if(en.isIntersecting){en.target.classList.add('visible');obs.unobserve(en.target);}});},{threshold:0.01});els.forEach(function(e){obs.observe(e);});setTimeout(revealVisibleFallback,4000);}

// ══════════════════════════════════════
// CONTACTS
// ══════════════════════════════════════

var returnFocus;
function openSheet(){if(!sheet||!sheetOverlay||sheet.classList.contains('open'))return;
    returnFocus=document.activeElement;
    sheet.classList.add('open');
    sheet.setAttribute('aria-hidden','false');
    $('.sheet-exit',sheet)?.focus({preventScroll:true});
    sheetOverlay.classList.add('active');
    lockScroll();
    if(openSheetBtn)openSheetBtn.setAttribute('aria-expanded','true');
}
function closeSheet(){if(!sheet||!sheetOverlay)return;returnFocus?.focus({preventScroll:true});sheet.classList.remove('open');sheet.setAttribute('aria-hidden','true');sheetOverlay.classList.remove('active');unlockScroll();if(openSheetBtn)openSheetBtn.setAttribute('aria-expanded','false');}
var openSheetBtn=$('#openSheetBtn');if(openSheetBtn)openSheetBtn.addEventListener('click',openSheet);
if(sheet) {
    const exit=document.createElement('button');
    exit.className='sheet-exit';
    exit.setAttribute('aria-label','Закрыть контакты');
    exit.textContent='×';
    exit.addEventListener('click',closeSheet);
    $('.sheet-inner',sheet).prepend(exit);
    sheet.setAttribute('aria-modal','true');
    sheet.addEventListener('keydown', function(e){
        if(e.key!=='Tab')return;
        const buttons=$$('a[href],button',sheet).filter(el=>el.offsetWidth);
        const first=buttons[0],last=buttons[buttons.length-1];
        if(e.shiftKey && document.activeElement===first){ e.preventDefault(); last.focus(); }
        if(!e.shiftKey && document.activeElement===last){ e.preventDefault(); first.focus(); }
    });
}
if(sheetOverlay)sheetOverlay.addEventListener('click',closeSheet);
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&sheet&&sheet.classList.contains('open'))closeSheet();});
if(sheet){var startY=0,curY=0,dragging=false;sheet.addEventListener('touchstart',function(e){startY=e.touches[0].clientY;dragging=true;},{passive:true});sheet.addEventListener('touchmove',function(e){if(!dragging)return;curY=e.touches[0].clientY;var diff=curY-startY;if(diff>0){sheet.style.transform='translateY('+diff+'px)';sheet.style.transition='none';}},{passive:true});sheet.addEventListener('touchend',function(){if(!dragging)return;dragging=false;sheet.style.transition='';sheet.style.transform='';if(curY-startY>80)closeSheet();curY=startY=0;},{passive:true});}

// ══════════════════════════════════════
// CLIPBOARD & TOAST
// ══════════════════════════════════════

function showToast(msg){var t=$('#sheetToast');if(!t)return;t.textContent=msg;t.classList.add('show');setTimeout(function(){t.classList.remove('show');},2500);}
function fallbackCopy(text){var ta=document.createElement('textarea');ta.value=text;ta.style.cssText='position:fixed;opacity:0';document.body.appendChild(ta);ta.focus();ta.select();var ok=false;try{ok=document.execCommand('copy');}catch(e){}document.body.removeChild(ta);return ok;}
function copyToClipboard(text,msg){if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(function(){if(msg)showToast(msg);}).catch(function(){if(fallbackCopy(text)&&msg)showToast(msg);});else{if(fallbackCopy(text)&&msg)showToast(msg);else if(msg)showToast('Не удалось скопировать');}}
$$('.sheet-util-btn[data-copy]').forEach(function(btn){btn.addEventListener('click',function(){copyToClipboard(btn.dataset.copy,btn.dataset.toast);});});

// ══════════════════════════════════════
// REFERRAL
// ══════════════════════════════════════

(function(){
    var mainToggle=$('#referralMainToggle'),hiddenContent=$('#referralHiddenContent'),condToggle=$('#referralConditionsToggle'),conditions=$('#referralConditions'),shareBtn=$('#referralShareBtn');if(!mainToggle||!hiddenContent)return;
    mainToggle.addEventListener('click',function(){mainToggle.classList.toggle('active');hiddenContent.classList.toggle('open');mainToggle.querySelector('span').textContent=hiddenContent.classList.contains('open')?'Свернуть':'Подробнее';});
    if(condToggle&&conditions)condToggle.addEventListener('click',function(){condToggle.classList.toggle('active');conditions.classList.toggle('open');});
    if(!shareBtn)return;
    var brochureUrl='assets/images/crewpoint-brochure.png',shareText='Карьера в море за 1 месяц. Документы за 14 дней, подбор контракта, зарплата от 150 000 ₽/мес. Мне помогли — рекомендую.',shareUrl='https://crewpoint-hr.github.io/',shareBtnOrigHTML=shareBtn.innerHTML;
    shareBtn.addEventListener('click',function(){if(navigator.share)tryShareWithFile();else{copyToClipboard(shareText+'\n'+shareUrl);showShareFeedback();}});
    function tryShareWithFile(){fetch(brochureUrl).then(function(r){if(!r.ok)throw new Error();return r.blob();}).then(function(blob){var file=new File([blob],'CrewPoint-буклет.png',{type:'image/png'});if(navigator.canShare&&navigator.canShare({files:[file]}))return navigator.share({text:shareText,url:shareUrl,files:[file]});return shareTextOnly();}).catch(function(err){if(err.name!=='AbortError')shareTextOnly();});}
    function shareTextOnly(){return navigator.share({title:'CrewPoint — карьера в море',text:shareText,url:shareUrl}).catch(function(){});}
    function showShareFeedback(){shareBtn.innerHTML='✓ Ссылка скопирована';shareBtn.style.background='#4caf50';shareBtn.style.color='#fff';setTimeout(function(){shareBtn.innerHTML=shareBtnOrigHTML;shareBtn.style.background='';shareBtn.style.color='';},2000);}
})();

// ══════════════════════════════════════
// CURSOR GLOW
// ══════════════════════════════════════

function initGlow(){
    if (!matchMedia('(any-hover: hover)').matches) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    for (const card of $$('.logbook, .p-card, .branch, .g-item, .review-card')) {
        const mask = document.createElement('span');
        const light = document.createElement('span');
        mask.className = 'glow-effect';
        mask.setAttribute('aria-hidden','true');
        mask.append(light);
        card.classList.add('glow-card');
        card.append(mask);
        let frame=0, x, y;
        function move() {
            frame=0;
            const rect=mask.getBoundingClientRect();
            light.style.transform='translate3d('+(x-rect.left)+'px,'+(y-rect.top)+'px,0)';
            mask.classList.add('active');
        }
        card.addEventListener('pointermove',event=>{
            if(event.pointerType!=='mouse' || reduced.matches || (x===event.clientX && y===event.clientY)) return;
            x=event.clientX;
            y=event.clientY;
            if(!frame) frame=requestAnimationFrame(move);
        });
        card.addEventListener('pointerleave',()=>{
            cancelAnimationFrame(frame);
            frame=0;
            x=y=undefined;
            mask.classList.remove('active');
        });
    }
}

// ══════════════════════════════════════
// NAVIGATION
function initNavHighlight(){
    var navLinks=$$('.nav a:not(.btn)');if(!navLinks.length||!('IntersectionObserver' in window))return;
    var sectionMap=[];navLinks.forEach(function(link){var href=link.getAttribute('href');if(!href)return;var hash=href.indexOf('#')!==-1?href.substring(href.indexOf('#')):null;if(!hash)return;var section=$(hash);if(section)sectionMap.push({link:link,section:section});});
    if(!sectionMap.length)return;
    var currentActive=null,observer=new IntersectionObserver(function(entries){
        var visible=[];entries.forEach(function(entry){var match=null;for(var i=0;i<sectionMap.length;i++){if(sectionMap[i].section===entry.target){match=sectionMap[i];break;}}if(match){match._ratio=entry.intersectionRatio;match._intersecting=entry.isIntersecting;}});
        var best=null,bestRatio=0;sectionMap.forEach(function(item){if(item._intersecting&&item._ratio>bestRatio){bestRatio=item._ratio;best=item;}});
        if(!best && currentActive){currentActive.classList.remove('nav-active');currentActive=null;}
        if(best&&best.link!==currentActive){navLinks.forEach(function(l){l.classList.remove('nav-active');});best.link.classList.add('nav-active');currentActive=best.link;}
    },{threshold:[0,0.1,0.2,0.3,0.4,0.5],rootMargin:'-80px 0px -30% 0px'});
    sectionMap.forEach(function(item){item._ratio=0;item._intersecting=false;observer.observe(item.section);});
}

// ══════════════════════════════════════
// HOVER RIPPLE
// ══════════════════════════════════════

function initRipple(){var isTouch='ontouchstart' in window&&!window.matchMedia('(pointer: fine)').matches;if(isTouch)return;document.addEventListener('mousedown',function(e){var btn=e.target.closest('.btn');if(!btn)return;var existing=$$('.btn-ripple',btn);existing.forEach(function(r){r.remove();});var rect=btn.getBoundingClientRect(),size=Math.max(rect.width,rect.height)*2,x=e.clientX-rect.left-size/2,y=e.clientY-rect.top-size/2,ripple=document.createElement('div');ripple.className='btn-ripple';ripple.style.width=size+'px';ripple.style.height=size+'px';ripple.style.left=x+'px';ripple.style.top=y+'px';btn.appendChild(ripple);setTimeout(function(){ripple.remove();},800);});}

// ══════════════════════════════════════
// DYNAMIC ONLINE STATUS
// ══════════════════════════════════════

function initOnlineStatus(){
    var statusDot=$('.sheet-status-dot'),statusText=$('.sheet-status-text');if(!statusDot||!statusText)return;
    var now=new Date(),hour=now.getHours(),minute=now.getMinutes(),day=now.getDay(),isWeekday=day>=1&&day<=5,isSaturday=day===6,isSunday=day===0,online=false,message='';
    if(isWeekday&&hour>=9&&hour<20){online=true;if(hour<12)message='Онлайн · Ответим за 5–10 минут';else if(hour<17)message='Онлайн · Ответим за 5 минут';else message='Онлайн · Ответим до конца дня';}
    else if(isSaturday&&hour>=10&&hour<18){online=true;message='Онлайн · Работаем в субботу';}
    else{online=false;if(isSunday||(isSaturday&&hour>=18))message='Офлайн · Ответим в понедельник в 9:00';else if(isWeekday&&hour<9)message='Офлайн · Ответим сегодня в 9:00';else if(isWeekday&&hour>=20)message='Офлайн · Ответим '+(day===5?'в понедельник':'завтра')+' в 9:00';else message='Офлайн · Скоро будем онлайн';}
    statusDot.style.background=online?'var(--green)':'var(--text-muted)';statusDot.style.animationPlayState=online?'running':'paused';
    statusText.innerHTML='<span class="sheet-status-dot" style="background:'+(online?'var(--green)':'var(--text-muted)')+';animation-play-state:'+(online?'running':'paused')+'"></span>'+message;
}

// ══════════════════════════════════════
// CALC CTA → SHEET
// ══════════════════════════════════════

var calcCtaSheet=$('#calcCtaSheet');if(calcCtaSheet)calcCtaSheet.addEventListener('click',openSheet);

// ══════════════════════════════════════
// FOR-OWNERS: CALCULATOR
// ══════════════════════════════════════

(function(){
  var fleetSelect=$('#calcFleet'),daysRange=$('#calcDays'),daysDisplay=$('#calcDaysDisplay'),lossEl=$('#calcLoss'),costEl=$('#calcCost'),saveEl=$('#calcSave'),ourDaysEl=$('#calcOurDays'),saveInline=$('#calcSaveInline'),costInline=$('#calcCostInline');
  var costMap={100000:20000,150000:30000,200000:40000,300000:40000};
  var fmt=function(n){return n>=1000000?(n/1000000).toFixed(1).replace('.',',')+' млн ₽':n.toLocaleString('ru-RU')+' ₽';};
  var update=function(){
    var dailyLoss=parseInt(fleetSelect.value,10),days=parseInt(daysRange.value,10),ourDays=12,serviceCost=costMap[dailyLoss]||40000,totalLoss=dailyLoss*days,ourLoss=dailyLoss*ourDays,saved=totalLoss-ourLoss-serviceCost;
    daysDisplay.textContent=days+' '+(new Intl.PluralRules('ru').select(days)==='one'?'день':new Intl.PluralRules('ru').select(days)==='few'?'дня':'дней');
    lossEl.textContent=fmt(totalLoss); costEl.textContent='от '+fmt(serviceCost); saveEl.textContent=saved>0?fmt(saved):'0 ₽';
    if(ourDaysEl)ourDaysEl.textContent=ourDays+' дней';
    if(saveInline)saveInline.textContent=saved>0?fmt(saved):'0 ₽';
    if(costInline)costInline.textContent='от '+fmt(serviceCost);
  };
  if(fleetSelect&&daysRange){fleetSelect.addEventListener('change',update);daysRange.addEventListener('input',update);update();}
})();

// ══════════════════════════════════════
// FOR-OWNERS: TIMELINE REVEAL
// ══════════════════════════════════════

(function(){
  var steps=$$('.tl-step');
  if(!steps.length||!('IntersectionObserver' in window))return;
  var obs=new IntersectionObserver(function(entries){entries.forEach(function(x){if(x.isIntersecting){x.target.classList.add('visible');obs.unobserve(x.target);}});},{threshold:0.3});
  steps.forEach(function(s){obs.observe(s);});
})();

// ══════════════════════════════════════
// INIT
// ══════════════════════════════════════

function init(){
    applyConfig();
    initReveal();
    initOnlineStatus();
    initNavHighlight();
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        initGlow();
        initRipple();
    }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
window.addEventListener('load',revealVisibleFallback);

// ══════════════════════════════════════
// APPLY CONFIG — подставляет контакты из config.js
// ══════════════════════════════════════
function applyConfig(){
    var c=window.CREWPOINT;if(!c)return;
    var isOwners=window.location.pathname.indexOf('for-owners')!==-1;
    var phone=isOwners?c.phoneOwner:c.phone;
    var phoneDisplay=isOwners?c.phoneOwnerDisplay:c.phoneDisplay;
    var tg=isOwners?c.tgOwner:c.tg;
    var wa=isOwners?c.waOwner:c.wa;
    var waText=isOwners?c.waOwner:c.waText;

    // Телефоны — ссылки href
    $$('a[href^="tel:"]').forEach(function(el){
        el.href='tel:'+phone;
        if(el.textContent.trim().startsWith('+'))el.textContent=phoneDisplay;
    });

    // Email
    $$('a[href^="mailto:"]').forEach(function(el){

        el.href='mailto:'+c.email;
        el.style.cursor='pointer';
        if(el.textContent.includes('@'))el.textContent=c.email;

    });

    // WhatsApp
    $$('a[href*="wa.me"]').forEach(function(el){
        var hasText=el.href.includes('text=');
        el.href=hasText?waText:wa;
    });

    // Telegram
    if(isOwners){
        $$('a[href*="t.me/"]').forEach(function(el){
            var h=el.getAttribute('href')||'';
            if(h.indexOf('DXBiller')!==-1||h.indexOf('DXLR24')!==-1)el.href=tg;
        });
    }else{
        $$('a[href*="t.me/crewpoint"],a[href*="t.me/CrewPoint"]').forEach(function(el){
            el.href=tg;
        });
    }

    // Динамический год в футере
    var yr=new Date().getFullYear();
    $$('.footer-bottom div:first-child').forEach(function(el){
        el.innerHTML=el.innerHTML.replace(/(\d{4})(?:&ndash;|–|&#8211;|\u2013)(\d{4})/g,function(m,y1){return y1+'\u2013'+yr;});
    });

    // sheet-util — email текст
    $$('.sheet-util-value').forEach(function(el){
        if(el.textContent.includes('@'))el.textContent=c.email;
    });

    // data-copy для кнопок копирования
    $$('[data-copy]').forEach(function(el){
        var val=el.dataset.copy;
        if(val&&val.includes('@'))el.dataset.copy=c.email;
        if(val&&val.startsWith('+'))el.dataset.copy=phone;
    });
}

})();
