window.CREWPOINT = {
    // ── B2C (Моряки) ──
    phone:        "+79952337540",
    phoneDisplay: "+7 (995) 233-75-40",
    email:        "crewpoint_job@mail.ru",
    office:       {"timeZone": "Europe/Moscow", "label": "МСК", "weekdays": [9, 20], "saturday": [10, 18]},
    tg:           "https://t.me/crewpoint",
    wa:           "https://wa.me/79952337540",
    waText:       'https://wa.me/79952337540?text=%D0%97%D0%B4%D1%80%D0%B0%D0%B2%D1%81%D1%82%D0%B2%D1%83%D0%B9%D1%82%D0%B5!%20%D0%A0%D0%B0%D1%81%D1%81%D0%BC%D0%B0%D1%82%D1%80%D0%B8%D0%B2%D0%B0%D1%8E%20%D0%BA%D0%B0%D1%80%D1%8C%D0%B5%D1%80%D1%83%20%D0%B2%20%D0%BC%D0%BE%D1%80%D0%B5.%20%D0%A5%D0%BE%D1%82%D0%B5%D0%BB%20%D0%B1%D1%8B%20%D1%83%D0%B7%D0%BD%D0%B0%D1%82%D1%8C%20%D0%BE%20%D0%B2%D0%B0%D0%BA%D0%B0%D0%BD%D1%81%D0%B8%D1%8F%D1%85%20%D0%B8%20%D1%83%D1%81%D0%BB%D0%BE%D0%B2%D0%B8%D1%8F%D1%85.',

    // ── B2B (Судовладельцы) ──
    phoneOwner:        "+79522228327",
    phoneOwnerDisplay: "+7 (952) 222-83-27",
    waOwner:           "https://wa.me/79522228327",
    tgOwner:           "https://t.me/DXLR24",

    brandName: 'CrewPoint',

    // Заполните данные ИП здесь. ФИО указывается без префикса «ИП».
    entrepreneur: {
        fullName: '',
        inn: '',
        ogrnip: '',
        address: ''
    }
};

// Выводим реквизиты в блоке гарантий, политике и подвалах из одного источника.
(() => {
    const {fullName, inn, ogrnip, address} = window.CREWPOINT.entrepreneur;
    if (!fullName.trim() || !inn || !ogrnip) return;
    const line = ['ИП ' + fullName, 'ИНН ' + inn, 'ОГРНИП ' + ogrnip, address].filter(Boolean).join(' · ');
    document.querySelectorAll('[data-entrepreneur]').forEach(el => { el.textContent = line; });
})();
