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

var $=function(sel,ctx){return(ctx||document).querySelector(sel);},$$=function(sel,ctx){return(ctx||document).querySelectorAll(sel);},getChipValue=function(id){var a=$('#'+id+' .chip.active');return a?parseInt(a.dataset.value):0;},formatRub=function(n){return n.toLocaleString('ru-RU')+' ₽';},setText=function(id,text){var el=$('#'+id);if(el)el.textContent=text;};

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

const mapFrame = $('.chart-frame');
function updateControls() {
    const y = window.scrollY;
    if(header) header.classList.toggle('scrolled',y>80);
    if(contactTrigger) contactTrigger.classList.toggle('visible',y>400);
    if(stickyBar) {
        let show = y>600;
        if(show && mapFrame) {
            const bottom = mapFrame.getBoundingClientRect().bottom;
            if(bottom>0 && bottom<window.innerHeight+120) show=false;
        }
        if(show && formSection) {
            const rect=formSection.getBoundingClientRect();
            if(rect.top<window.innerHeight && rect.bottom>0) show=false;
        }
        stickyBar.classList.toggle('visible',show);
    }
    ticking=false;
}
window.addEventListener('scroll',function(){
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
// PRICING TABS
// ══════════════════════════════════════

const pricingTabs = $('#pricingTabs');
if (pricingTabs) {
    const goal = $('#goal');
    const choices = {
        newbie: [['docs','Получить документы'],['start','Уйти в первый рейс'],['pro','Стать вахтенным матросом']],
        experienced: [['renew','Продлить документы'],['contract','Найти новый контракт'],['full','Продлить и найти контракт']]
    };
    function recommend() {
        const panel = $('.pricing-panel.active');
        const selected = goal.value && $('[data-choice="'+goal.value+'"]',panel).closest('.p-card');
        $$('.p-card').forEach(card=>card.classList.toggle('recommended',card===selected));
        $('.advice').textContent = selected ? 'Вам подойдёт «'+$('h3',selected).textContent+'»' : '';
        if (selected && window.matchMedia('(max-width:920px)').matches) {
            selected.scrollIntoView({block:'start'});
        }
    }
    function selectGroup(tab) {
        $$('.pricing-tab').forEach(t=>{
            t.classList.toggle('active', t===tab);
            t.setAttribute('aria-pressed',String(t===tab));
        });
        const panelId = tab.dataset.tab==='newbie' ? 'panelNewbie' : 'panelExperienced';
        $$('.pricing-panel').forEach(p=>p.classList.toggle('active',p.id===panelId));
        goal.replaceChildren(new Option('Сравнить все пакеты',''));
        choices[tab.dataset.tab].forEach(([key,title])=>goal.add(new Option(title,key)));
        recommend();
    }
    $$('.pricing-tab').forEach(tab=>tab.addEventListener('click',()=>selectGroup(tab)));
    goal.addEventListener('change',recommend);
    selectGroup($('.pricing-tab.active'));
}
$$('[data-choice]').forEach(link=>link.addEventListener('click',()=>{
    const field = $('#formPackage');
    if (field) field.value = link.dataset.choice;
}));

// One contract. Travel is an expense for this trip, not a yearly saving.
const estimate = $('#calc');
if (estimate) {
    const plans = {
        65000:  {key:'docs'},
        120000: {key:'start', salary:[100000,150000]},
        240000: {key:'pro', salary:[100000,150000,200000]},
        270000: {key:'start-crab', salary:[300000,500000]}
    };
    function calculate() {
        const cost = getChipValue('chipPackage');
        const plan = plans[cost];
        const docsOnly = !plan.salary;
        $('#calcPlan').dataset.choice = plan.key;
        $('#calcNoResult').hidden = !docsOnly;
        $('#figures').hidden = docsOnly;
        $$('.estimate-inputs fieldset:not(:first-child)').forEach(group=>group.hidden = docsOnly);
        $$('#chipPackage .chip').forEach(el=>el.setAttribute('aria-pressed',String(el.classList.contains('active'))));
        if (docsOnly) return;
        function restrict(id, values, fallback) {
            if (!values.includes(getChipValue(id))) {
                $$('#'+id+' .chip').forEach(el=>el.classList.toggle('active',Number(el.dataset.value)===fallback));
            }
            $$('#'+id+' .chip').forEach(el=>el.hidden = !values.includes(Number(el.dataset.value)));
        }
        const crab = plan.key==='start-crab';
        restrict('chipSalary',plan.salary, crab ? 300000 : 150000);
        restrict('chipMonths',crab?[2,3]:[3,4,6,9],crab?3:6);
        $$('.chip',estimate).forEach(el=>el.setAttribute('aria-pressed',String(el.classList.contains('active'))));
        const salary = getChipValue('chipSalary');
        const months = getChipValue('chipMonths');
        const flights = getChipValue('chipFlights');
        const gross = salary*months;
        const expense = cost + flights;
        const net = gross - expense;
        setText('calcInvestment',formatRub(cost));
        setText('travelCost',formatRub(flights));
        setText('calcEarnings',formatRub(gross));
        setText('calcProfit',formatRub(net));
        setText('payback', (expense/salary).toLocaleString('ru-RU',{maximumFractionDigits:2})+' мес.');
        // Show the cumulative balance in roubles, including a zero line.
        const scale = 120 / Math.max(gross, expense);
        const zero = 138-expense*scale;
        const end = 138-gross*scale;
        $('#zeroLine').setAttribute('d','M12 '+zero+' H372');
        $('#incomeLine').setAttribute('d','M12 138 L372 '+end);
        $('#incomeArea').setAttribute('d','M12 138 L372 '+end+' V138 Z');
        $('#endPoint').setAttribute('cy',end);
        $('#axis').replaceChildren(...Array.from({length:months+1},(_,i)=>{
            const tick = document.createElement('span');
            tick.textContent=i;
            return tick;
        }));
    }
    $$('.chip',estimate).forEach(chip=>chip.addEventListener('click',()=>{
        $$('.chip',chip.parentElement).forEach(el=>el.classList.toggle('active',el===chip));
        calculate();
    }));
    calculate();
}

// FORM → TELEGRAM (через Cloudflare Worker)
// ══════════════════════════════════════

var FORM_PROXY_URL='https://crewpoint-form.pubgdix.workers.dev';

function showFormError(){
    var form=$('#ctaForm');if(!form)return;
    var existing=$('#formError');if(existing){existing.style.display='block';return;}
    var errorEl=document.createElement('div');
    errorEl.id='formError';
    errorEl.style.cssText='margin-top:16px;padding:20px 24px;background:rgba(229,83,75,0.06);border:1px solid rgba(229,83,75,0.2);border-radius:12px;text-align:center';
    errorEl.innerHTML='<p style="font-size:.9rem;color:var(--red);font-weight:600;margin-bottom:12px">⚠ Не удалось отправить заявку — проблемы с сетью</p><p style="font-size:.85rem;color:var(--text-secondary);line-height:1.6;margin-bottom:16px">Напишите нам напрямую — ответим за 5 минут:</p><div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><a href="https://wa.me/79930728324" target="_blank" rel="noopener noreferrer" style="padding:12px 20px;background:#25D366;color:#fff;border-radius:8px;font-weight:600;font-size:.85rem;text-decoration:none">📱 WhatsApp</a><a href="https://t.me/CrewPoint_HR" target="_blank" rel="noopener noreferrer" style="padding:12px 20px;background:#2AABEE;color:#fff;border-radius:8px;font-weight:600;font-size:.85rem;text-decoration:none">✈ Telegram</a><a href="tel:+79930728324" style="padding:12px 20px;background:rgba(255,255,255,0.08);color:#fff;border:1px solid rgba(255,255,255,0.15);border-radius:8px;font-weight:600;font-size:.85rem;text-decoration:none">📞 +7 (993) 072-83-24</a></div>';
    form.appendChild(errorEl);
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
            $('#ctaForm').style.display='none';
            $('#formSuccess').classList.add('show');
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

        fetch(FORM_PROXY_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:name.value.trim(),phone:phone.value.trim(),package:pkg.value ? pkg.selectedOptions[0].textContent : 'Не выбран',city:city.value.trim()||'Не указан',page:page,time:time,_hp:honeypot?honeypot.value:''})})
        .then(function(response){
            if(response.ok){
                // Сохраняем время успешной отправки
                try{sessionStorage.setItem(FORM_RATE_LIMIT_KEY,Date.now().toString());}catch(e){}
                $('#ctaForm').style.display='none';
                $('#formSuccess').classList.add('show');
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
    var isTouch='ontouchstart' in window&&!window.matchMedia('(pointer: fine)').matches;if(isTouch)return;
    var cards=$$('.p-card, .branch, .g-item, .review-card');if(!cards.length)return;
    cards.forEach(function(card){
        var pos=getComputedStyle(card).position;if(pos==='static')card.style.position='relative';
        card.classList.add('glow-card');var glow=document.createElement('div');glow.className='glow-effect';card.appendChild(glow);
        card.addEventListener('mousemove',(function(){var pending=false;return function(e){if(pending)return;pending=true;requestAnimationFrame(function(){var rect=card.getBoundingClientRect();card.style.setProperty('--glow-x',(e.clientX-rect.left)+'px');card.style.setProperty('--glow-y',(e.clientY-rect.top)+'px');pending=false;});};})());
    });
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
