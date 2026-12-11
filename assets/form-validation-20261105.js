/* Shared visitor-form preflight. No requests, storage, or logging. */
(function () {
  'use strict';
  if (window.NSATSValidation) return;
  var serial = 0;
  var EMAIL_FORMAT = 'Enter a complete email address, for example name@example.com.';
  var EMAIL_CHARS = 'An email address can contain only letters, numbers, dots (.), dashes (-) and underscores (_), with one @.';
  // Owner, 17 November 2026: no special characters other than dot, dash and underscore.
  function charsOK(value) { return /^[A-Za-z0-9._-]+@[A-Za-z0-9.-]+$/.test(value); }
  var NAME_CHARS = "A name can contain only letters, spaces, dashes (-), apostrophes (') and dots (.).";
  var COMPANY_CHARS = "A company or organisation name can contain only letters, numbers, spaces, ampersands (&), dashes (-), apostrophes ('), dots (.) and commas (,).";
  // Owner, 18 November 2026. Letters include accented letters; ' and the typed apostrophe ’ count as one.
  // Browsers without Unicode classes in patterns fall back to Latin letters; the server checks every letter.
  function pattern(modern, older) { try { return new RegExp(modern, 'u'); } catch (_) { return new RegExp(older); } }
  var NAME_ALLOWED = pattern("^[\\p{L}\\p{M} '\u2019.\\-]+$", "^[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F '\u2019.\\-]+$");
  var NAME_LETTER = pattern("\\p{L}", "[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F]");
  var COMPANY_ALLOWED = pattern("^[\\p{L}\\p{M}\\p{Nd} &'\u2019.,\\-]+$", "^[A-Za-z0-9\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F &'\u2019.,\\-]+$");
  var COMPANY_LETTER = pattern("[\\p{L}\\p{Nd}]", "[A-Za-z0-9\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F]");
  function textRule(field) {
    if (field.tagName !== 'INPUT' || !/^(text|search)$/.test(field.type)) return '';
    if (field.name === 'name') return 'name';
    if (/^(company|organisation|organization)$/.test(field.name)) return 'company';
    return '';
  }
  function textMessage(field, value) {
    var rule = textRule(field);
    if (!value || !rule) return '';
    if (rule === 'name') return NAME_ALLOWED.test(value) && NAME_LETTER.test(value) ? '' : NAME_CHARS;
    return COMPANY_ALLOWED.test(value) && COMPANY_LETTER.test(value) ? '' : COMPANY_CHARS;
  }
  function bytes(s) { return unescape(encodeURIComponent(s)).length; }
  function emailOK(value) {
    var parts = value.split('@');
    if (value.length > 254 || parts.length !== 2 || parts[0].length > 64) return false;
    // Letters, numbers, dashes and underscores, with single dots between them (owner, 17 November 2026).
    if (!/^[a-z0-9_-]+(?:\.[a-z0-9_-]+)*$/i.test(parts[0])) return false;
    var labels = parts[1].split('.');
    return labels.length > 1 && !/^\d+$/.test(labels[labels.length - 1]) && labels.every(function (s) {
      return s.length <= 63 && /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(s);
    });
  }
  // Existing accounts and subscriptions may use the earlier address syntax.
  function legacyOK(value) {
    var parts = value.split('@');
    if (value.length > 254 || parts.length !== 2 || parts[0].length > 64) return false;
    if (!/^[a-z0-9!#$%&'*+\/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+\/=?^_`{|}~-]+)*$/i.test(parts[0])) return false;
    var labels = parts[1].split('.');
    return labels.length > 1 && !/^\d+$/.test(labels[labels.length - 1]) && labels.every(function (s) {
      return s.length <= 63 && /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(s);
    });
  }
  // Official list of domain endings (IANA version 2026110500). Refreshed with each build.
  var ENDINGS = '|aaa|aarp|abb|abbott|abbvie|abc|able|abogado|abudhabi|ac|academy|accenture|accountant|accountants|aco|actor|ad|ads|adult|ae|aeg|aero|aetna|af|afl|africa|ag|agakhan|agency|ai|aig|airbus|airforce|airtel|akdn|al|alibaba|alipay|allfinanz|allstate|ally|alsace|alstom|am|amazon|americanexpress|americanfamily|amex|amfam|amica|amsterdam|analytics|android|anquan|anz|ao|aol|apartments|app|apple|aq|aquarelle|ar|arab|aramco|archi|army|arpa|art|arte|as|asda|asia|associates|at|athleta|attorney|au|auction|audi|audible|audio|auspost|author|auto|autos|aw|aws|ax|axa|az|azure|ba|baby|baidu|banamex|band|bank|bar|barcelona|barclaycard|barclays|barefoot|bargains|baseball|basketball|bauhaus|bayern|bb|bbc|bbt|bbva|bcg|bcn|bd|be|beats|beauty|beer|berlin|best|bestbuy|bet|bf|bg|bh|bharti|bi|bible|bid|bike|bing|bingo|bio|biz|bj|black|blackfriday|blockbuster|blog|bloomberg|blue|bm|bms|bmw|bn|bnpparibas|bo|boats|boehringer|bofa|bom|bond|boo|book|booking|bosch|bostik|boston|bot|boutique|box|br|bradesco|bridgestone|broadway|broker|brother|brussels|bs|bt|build|builders|business|buy|buzz|bv|bw|by|bz|bzh|ca|cab|cafe|cal|call|calvinklein|cam|camera|camp|canon|capetown|capital|capitalone|car|caravan|cards|care|career|careers|cars|casa|case|cash|casino|cat|catering|catholic|cba|cbn|cbre|cc|cd|center|ceo|cern|cf|cfa|cfd|cg|ch|chanel|channel|charity|chase|chat|cheap|chintai|christmas|chrome|church|ci|cipriani|circle|cisco|citadel|citi|citic|city|ck|cl|claims|cleaning|click|clinic|clinique|clothing|cloud|club|clubmed|cm|cn|co|coach|codes|coffee|college|cologne|com|commbank|community|company|compare|computer|comsec|condos|construction|consulting|contact|contractors|cooking|cool|coop|corsica|country|coupon|coupons|courses|cpa|cr|credit|creditcard|creditunion|cricket|crown|crs|cruise|cruises|cu|cuisinella|cv|cw|cx|cy|cymru|cyou|cz|dad|dance|data|date|dating|datsun|day|dclk|dds|de|deal|dealer|deals|degree|delivery|dell|deloitte|delta|democrat|dental|dentist|desi|design|dev|dhl|diamonds|diet|digital|direct|directory|discount|discover|dish|diy|dj|dk|dm|dnp|do|docs|doctor|dog|domains|dot|download|drive|dtv|dubai|dupont|durban|dvag|dvr|dz|earth|eat|ec|eco|edeka|edu|education|ee|eg|email|emerck|energy|engineer|engineering|enterprises|epson|equipment|er|ericsson|erni|es|esq|estate|et|eu|eurovision|eus|events|exchange|expert|exposed|express|extraspace|fage|fail|fairwinds|faith|family|fan|fans|farm|farmers|fashion|fast|fedex|feedback|ferrari|ferrero|fi|fidelity|fido|film|final|finance|financial|fire|firestone|firmdale|fish|fishing|fit|fitness|fj|fk|flickr|flights|flir|florist|flowers|fly|fm|fo|foo|food|football|ford|forex|forsale|forum|foundation|fox|fr|free|fresenius|frl|frogans|frontier|ftr|fujitsu|fun|fund|furniture|futbol|fyi|ga|gal|gallery|gallo|gallup|game|games|gap|garden|gay|gb|gbiz|gd|gdn|ge|gea|gent|genting|george|gf|gg|ggee|gh|gi|gift|gifts|gives|giving|gl|glass|gle|global|globo|gm|gmail|gmbh|gmo|gmx|gn|godaddy|gold|goldpoint|golf|goodyear|goog|google|gop|got|gov|gp|gq|gr|grainger|graphics|gratis|green|gripe|grocery|group|gs|gt|gu|gucci|guge|guide|guitars|guru|gw|gy|hair|hamburg|hangout|haus|hbo|hdfc|hdfcbank|health|healthcare|help|here|hermes|hiphop|hisamitsu|hitachi|hiv|hk|hkt|hm|hn|hockey|holdings|holiday|homedepot|homegoods|homes|homesense|honda|horse|hospital|host|hosting|hot|hotels|hotmail|house|how|hr|hsbc|ht|hu|hughes|hyatt|hyundai|ibm|icbc|ice|icu|id|ie|ieee|ifm|ikano|il|im|imamat|imdb|immo|immobilien|in|inc|industries|infiniti|info|ing|ink|institute|insurance|insure|int|international|intuit|investments|io|ipiranga|iq|ir|irish|is|ismaili|ist|istanbul|it|itau|itv|jaguar|java|jcb|je|jeep|jetzt|jewelry|jio|jll|jm|jmp|jnj|jo|jobs|joburg|jot|joy|jp|jpmorgan|jprs|juegos|kaufen|kddi|ke|kerryhotels|kerryproperties|kfh|kg|kh|ki|kia|kids|kim|kindle|kitchen|kiwi|km|kn|koeln|komatsu|kosher|kp|kpmg|kpn|kr|krd|kred|kuokgroup|kw|ky|kyoto|kz|la|lacaixa|lamborghini|lamer|land|landrover|lanxess|lasalle|lat|latino|latrobe|law|lawyer|lb|lc|lds|lease|leclerc|lefrak|legal|lego|lexus|lgbt|li|lidl|life|lifeinsurance|lifestyle|lighting|like|lilly|limited|limo|lincoln|link|live|living|lk|llc|llp|loan|loans|locker|locus|lol|london|lotte|lotto|love|lpl|lplfinancial|lr|ls|lt|ltd|ltda|lu|lundbeck|luxe|luxury|lv|ly|ma|madrid|maif|maison|makeup|man|management|mango|map|market|marketing|markets|marriott|marshalls|mattel|mba|mc|mckinsey|md|me|med|media|meet|melbourne|meme|memorial|men|menu|merck|merckmsd|mg|mh|miami|microsoft|mil|mini|mint|mit|mitsubishi|mk|ml|mlb|mls|mm|mma|mn|mo|mobi|mobile|moda|moe|moi|mom|monash|money|monster|mormon|mortgage|moscow|moto|motorcycles|mov|movie|mp|mq|mr|ms|msd|mt|mtn|mtr|mu|museum|music|mv|mw|mx|my|mz|na|nab|nagoya|name|navy|nba|nc|ne|nec|net|netbank|netflix|network|neustar|new|news|next|nextdirect|nexus|nf|nfl|ng|ngo|nhk|ni|nico|nike|nikon|ninja|nissan|nissay|nl|no|nokia|norton|now|nowruz|nowtv|np|nr|nra|nrw|ntt|nu|nyc|nz|obi|observer|office|okinawa|olayan|olayangroup|ollo|om|omega|one|ong|onl|online|ooo|open|oracle|orange|org|organic|origins|osaka|otsuka|ott|ovh|pa|page|panasonic|paris|pars|partners|parts|party|pay|pccw|pe|pet|pf|pfizer|pg|ph|pharmacy|phd|philips|phone|photo|photography|photos|physio|pics|pictet|pictures|pid|pin|ping|pink|pioneer|pizza|pk|pl|place|play|playstation|plumbing|plus|pm|pn|pnc|pohl|poker|politie|porn|post|pr|praxi|press|prime|pro|prod|productions|prof|progressive|promo|properties|property|protection|pru|prudential|ps|pt|pub|pw|pwc|py|qa|qpon|quebec|quest|racing|radio|re|read|realestate|realtor|realty|recipes|red|redumbrella|rehab|reise|reisen|reit|reliance|ren|rent|rentals|repair|report|republican|rest|restaurant|review|reviews|rexroth|rich|richardli|ricoh|ril|rio|rip|ro|rocks|rodeo|rogers|room|rs|rsvp|ru|rugby|ruhr|run|rw|rwe|ryukyu|sa|saarland|safe|safety|sakura|sale|salon|samsclub|samsung|sandvik|sandvikcoromant|sanofi|sap|sarl|sas|save|saxo|sb|sbi|sbs|sc|scb|schaeffler|schmidt|scholarships|school|schule|schwarz|science|scot|sd|se|search|seat|secure|security|seek|select|sener|services|seven|sew|sex|sexy|sfr|sg|sh|shangrila|sharp|shell|shia|shiksha|shoes|shop|shopping|shouji|show|si|silk|sina|singles|site|sj|sk|ski|skin|sky|skype|sl|sling|sm|smart|smile|sn|sncf|so|soccer|social|softbank|software|sohu|solar|solutions|song|sony|soy|spa|space|sport|spot|sr|srl|ss|st|stada|staples|star|statebank|statefarm|stc|stcgroup|stockholm|storage|store|stream|studio|study|style|su|sucks|supplies|supply|support|surf|surgery|suzuki|sv|swatch|swiss|sx|sy|sydney|systems|sz|tab|taipei|talk|taobao|target|tatamotors|tatar|tattoo|tax|taxi|tc|tci|td|tdk|team|tech|technology|tel|temasek|tennis|teva|tf|tg|th|thd|theater|theatre|tiaa|tickets|tienda|tips|tires|tirol|tj|tjmaxx|tjx|tk|tkmaxx|tl|tm|tmall|tn|to|today|tokyo|tools|top|toray|toshiba|total|tours|town|toyota|toys|tr|trade|trading|training|travel|travelers|travelersinsurance|trust|trv|tt|tube|tui|tunes|tushu|tv|tvs|tw|tz|ua|ubank|ubs|ug|uk|unicom|university|uno|uol|ups|us|uy|uz|va|vacations|vana|vanguard|vc|ve|vegas|ventures|verisign|versicherung|vet|vg|vi|viajes|video|vig|viking|villas|vin|vip|virgin|visa|vision|viva|vivo|vlaanderen|vn|vodka|volvo|vote|voting|voto|voyage|vu|wales|walmart|walter|wang|wanggou|watch|watches|weather|weatherchannel|web|webcam|weber|website|wed|wedding|weibo|weir|wf|whoswho|wien|wiki|williamhill|win|windows|wine|winners|wme|woodside|work|works|world|wow|ws|wtc|wtf|xbox|xerox|xihuan|xin|xn--11b4c3d|xn--1ck2e1b|xn--1qqw23a|xn--2scrj9c|xn--30rr7y|xn--3bst00m|xn--3ds443g|xn--3e0b707e|xn--3hcrj9c|xn--3pxu8k|xn--42c2d9a|xn--45br5cyl|xn--45brj9c|xn--45q11c|xn--4dbrk0ce|xn--4gbrim|xn--54b7fta0cc|xn--55qw42g|xn--55qx5d|xn--5su34j936bgsg|xn--5tzm5g|xn--6frz82g|xn--6qq986b3xl|xn--80adxhks|xn--80ao21a|xn--80aqecdr1a|xn--80asehdb|xn--80aswg|xn--8y0a063a|xn--90a3ac|xn--90ae|xn--90ais|xn--9dbq2a|xn--9et52u|xn--9krt00a|xn--b4w605ferd|xn--bck1b9a5dre4c|xn--c1avg|xn--c2br7g|xn--cck2b3b|xn--cckwcxetd|xn--cg4bki|xn--clchc0ea0b2g2a9gcd|xn--czr694b|xn--czrs0t|xn--czru2d|xn--d1acj3b|xn--d1alf|xn--e1a4c|xn--eckvdtc9d|xn--efvy88h|xn--fct429k|xn--fhbei|xn--fiq228c5hs|xn--fiq64b|xn--fiqs8s|xn--fiqz9s|xn--fjq720a|xn--flw351e|xn--fpcrj9c3d|xn--fzc2c9e2c|xn--fzys8d69uvgm|xn--g2xx48c|xn--gckr3f0f|xn--gecrj9c|xn--gk3at1e|xn--h2breg3eve|xn--h2brj9c|xn--h2brj9c8c|xn--hxt814e|xn--i1b6b1a6a2e|xn--imr513n|xn--io0a7i|xn--j1aef|xn--j1amh|xn--j6w193g|xn--jlq480n2rg|xn--jvr189m|xn--kcrx77d1x4a|xn--kprw13d|xn--kpry57d|xn--kput3i|xn--l1acc|xn--lgbbat1ad8j|xn--mgb9awbf|xn--mgba3a3ejt|xn--mgba3a4f16a|xn--mgba7c0bbn0a|xn--mgbaam7a8h|xn--mgbab2bd|xn--mgbah1a3hjkrd|xn--mgbai9azgqp6j|xn--mgbayh7gpa|xn--mgbbh1a|xn--mgbbh1a71e|xn--mgbc0a9azcg|xn--mgbca7dzdo|xn--mgbcpq6gpa1a|xn--mgberp4a5d4ar|xn--mgbgu82a|xn--mgbi4ecexp|xn--mgbpl2fh|xn--mgbt3dhd|xn--mgbtx2b|xn--mgbx4cd0ab|xn--mix891f|xn--mk1bu44c|xn--mxtq1m|xn--ngbc5azd|xn--ngbe9e0a|xn--ngbrx|xn--node|xn--nqv7f|xn--nqv7fs00ema|xn--nyqy26a|xn--o3cw4h|xn--ogbpf8fl|xn--otu796d|xn--p1acf|xn--p1ai|xn--pgbs0dh|xn--pssy2u|xn--q7ce6a|xn--q9jyb4c|xn--qcka1pmc|xn--qxa6a|xn--qxam|xn--rhqv96g|xn--rovu88b|xn--rvc1e0am3e|xn--s9brj9c|xn--ses554g|xn--t60b56a|xn--tckwe|xn--tiq49xqyj|xn--unup4y|xn--vermgensberater-ctb|xn--vermgensberatung-pwb|xn--vhquv|xn--vuq861b|xn--w4r85el8fhu5dnra|xn--w4rs40l|xn--wgbh1c|xn--wgbl6a|xn--xhq521b|xn--xkc2al3hye2a|xn--xkc2dl3a5ee0h|xn--y9a3aq|xn--yfro4i67o|xn--ygbi2ammx|xn--zfr164b|xxx|xyz|yachts|yahoo|yamaxun|yandex|ye|yodobashi|yoga|yokohama|you|youtube|yt|yun|za|zappos|zara|zero|zip|zm|zone|zuerich|zw|';
  var meta = document.querySelector('meta[name="nsats-domain-check"]');
  var ENDPOINT = meta ? meta.content : 'https://forms.nsats.com/submit/check-domain';
  var known = {}, asking = {};
  function domainOf(value) { return value.slice(value.lastIndexOf('@') + 1).toLowerCase(); }
  function endingOK(domain) { return ENDINGS.indexOf('|' + domain.slice(domain.lastIndexOf('.') + 1) + '|') !== -1; }
  function domainMessage(domain) { return 'We could not find the email domain ' + domain + '. Please check your email address.'; }
  // Signing in and unsubscribing must keep working for an address whose domain has since gone.
  function acceptsLegacyAddress(form) {
    var path = new URL(form.action, location.href).pathname;
    return /\/(?:mynsats\/(?:sign-in|forgot-password|forgot-username|resend-verification)|newsletter\/unsubscribe)$/.test(path);
  }
  function checksDomain(form) {
    var path = '';
    try { path = new URL(form.action, location.href).pathname; } catch (_) {}
    return !/\/(mynsats\/sign-in|newsletter\/unsubscribe)$/.test(path);
  }
  // Asks NSATS's server about the domain only. No answer counts as acceptable; the server checks again on submission.
  function ask(domain) {
    if (known[domain]) return Promise.resolve(known[domain]);
    if (asking[domain]) return asking[domain];
    var finish = function (state) { known[domain] = state; delete asking[domain]; return state; };
    if (!window.fetch) return Promise.resolve(finish('ok'));
    var control = window.AbortController ? new AbortController() : null;
    var timer = control ? setTimeout(function () { control.abort(); }, 6000) : 0;
    asking[domain] = fetch(ENDPOINT, { method: 'POST', credentials: 'omit', cache: 'no-store', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'domain=' + encodeURIComponent(domain), signal: control ? control.signal : undefined })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (j) { clearTimeout(timer); return finish(j.result === 'invalid' ? 'bad' : 'ok'); })
      .catch(function () { clearTimeout(timer); return finish('ok'); });
    return asking[domain];
  }
  function unchecked(form) {
    if (!checksDomain(form)) return [];
    var out = [];
    Array.prototype.forEach.call(form.elements, function (field) {
      if (field.type !== 'email' || !field.value.trim()) return;
      var domain = domainOf(field.value.trim());
      if (!known[domain] && out.indexOf(domain) === -1) out.push(domain);
    });
    return out;
  }
  function eligible(form) { return form && form.tagName === 'FORM' && form.method.toLowerCase() === 'post' && !form.hasAttribute('data-nsats-local'); }
  function message(field, form) {
    if (!field.willValidate || /^(hidden|submit|button|reset)$/.test(field.type)) return '';
    var value = field.value, clean = value.trim(), path;
    try { path = new URL(form.action, location.href).pathname; } catch (_) { path = ''; }
    if (field.type === 'email' && clean) {
      field.value = clean;
      if (!acceptsLegacyAddress(form) && !charsOK(clean)) return EMAIL_CHARS;
      if (acceptsLegacyAddress(form) ? !legacyOK(clean) : !emailOK(clean)) return EMAIL_FORMAT;
      // The enquiry service does not support apostrophes, unlike the account service.
      if (form.hasAttribute('data-nsats-form') && clean.indexOf("'") !== -1) return 'This form cannot accept an apostrophe in an email address. Please use another address.';
      if (checksDomain(form)) {
        var domain = domainOf(clean);
        if (!endingOK(domain) || known[domain] === 'bad') return domainMessage(domain);
      }
    }
    var textError = textMessage(field, clean);
    if (textError) return textError;
    if (field.required && !/^(checkbox|radio|file)$/.test(field.type) && !clean) return 'Please complete this field.';
    // NSATS document terms: owner-approved message, 12 November 2026
    if (field.type === 'checkbox' && field.name === 'document_terms' && field.required && !field.checked) return 'Tick this box to continue.';
    if (field.required && field.type === 'checkbox' && !field.checked) return 'Tick this box to continue.';
    if (field.required && field.type === 'file' && !(field.files && field.files.length)) return 'Choose a file to upload.';
    if (field.type === 'password') {
      if (/\/mynsats\/(register|reset)$/.test(path) && Array.from(value).length < 12) return 'Use a password of at least 12 characters.';
      if (bytes(value) > 128) return 'This password exceeds the supported length (128 bytes). Please use a shorter password.';
    }
    if (/\/mynsats\/|\/careers\/apply$/.test(path) && /^(name|organisation)$/.test(field.name) && bytes(clean) > 200) return 'Please shorten this entry (maximum 200 bytes).';
    if (/\/careers\/apply$/.test(path) && field.name === 'experience' && bytes(clean) > 12000) return 'Please shorten this entry (maximum 12,000 bytes).';
    if (field.maxLength > 0 && value.length > field.maxLength) return 'Please use no more than ' + field.maxLength + ' characters.';
    if (field.type === 'file' && field.files && field.files.length) {
      var file = field.files[0];
      if (field.name === 'resume') {
        if (!/\.(pdf|docx)$/i.test(file.name)) return 'Choose a PDF or DOCX résumé.';
        if (!file.size || file.size > 10 * 1024 * 1024) return 'Choose a non-empty résumé no larger than 10 MB.';
      }
    }
    return field.validity.valid ? '' : field.validationMessage;
  }
  function clear(field) {
    if (!field._nsatsError) return;
    field.setCustomValidity('');
    field.removeAttribute('aria-invalid');
    var ids = (field.getAttribute('aria-describedby') || '').split(/\s+/).filter(function (id) { return id && id !== field._nsatsError.id; });
    if (ids.length) field.setAttribute('aria-describedby', ids.join(' ')); else field.removeAttribute('aria-describedby');
    field._nsatsError.remove(); field._nsatsError = null;
  }
  function flag(field, msg) {
    var error = document.createElement('p'); error.id = 'nsats-input-error-' + (++serial);
    error.className = 'nsats-input-error'; error.textContent = msg;
    // A wrapping label may contain the input; keep the message after that label.
    var anchor = field.closest('label') || field;
    anchor.parentNode.insertBefore(error, anchor.nextSibling);
    field._nsatsError = error;
    field.setCustomValidity(msg); field.setAttribute('aria-invalid', 'true');
    field.setAttribute('aria-describedby', ((field.getAttribute('aria-describedby') || '') + ' ' + error.id).trim());
  }
  // The words a visitor sees beside the field, without the Required/Optional marker.
  function labelOf(field) {
    var label = field.labels && field.labels[0], text = '';
    if (label) {
      var copy = label.cloneNode(true);
      Array.prototype.forEach.call(copy.querySelectorAll('.field-req, .nsats-input-error, input, select, textarea'), function (n) { n.remove(); });
      text = copy.textContent;
    }
    text = (text || field.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
    var stop = text.indexOf('. ');
    if (stop !== -1) text = text.slice(0, stop);
    return text.replace(/[.:]$/, '');
  }
  // Error panel above the first field: one link per field in error.
  function summarise(form, errors) {
    var panel = form.querySelector('[data-nsats-error-summary]');
    if (!errors.length) { if (panel) panel.remove(); return; }
    if (!panel) {
      panel = document.createElement('div'); panel.className = 'nsats-error-summary';
      panel.setAttribute('data-nsats-error-summary', ''); panel.setAttribute('role', 'alert');
    }
    panel.textContent = '';
    var title = document.createElement('p'); title.className = 'nsats-error-summary-title';
    title.textContent = 'Please correct ' + errors.length + (errors.length === 1 ? ' field' : ' fields') + '. Your form has not been sent.';
    var list = document.createElement('ul');
    errors.forEach(function (e) {
      if (!e.field.id) e.field.id = 'nsats-field-' + (++serial);
      var item = document.createElement('li'), link = document.createElement('a'), label = labelOf(e.field);
      link.href = '#' + e.field.id; link.textContent = (label ? label + ': ' : '') + e.msg;
      link.addEventListener('click', function (event) { event.preventDefault(); e.field.focus(); });
      item.appendChild(link); list.appendChild(item);
    });
    panel.appendChild(title); panel.appendChild(list);
    form.insertBefore(panel, form.firstChild);
  }
  function validate(form) {
    if (!eligible(form)) return true;
    var first = null, count = 0, errors = [];
    Array.prototype.forEach.call(form.elements, function (field) {
      clear(field);
      var msg = message(field, form);
      if (!msg) return;
      flag(field, msg);
      errors.push({ field: field, msg: msg });
      first = first || field; count++;
    });
    var summary = form.querySelector('[data-nsats-validation-status]');
    if (!summary) {
      summary = document.createElement('p'); summary.setAttribute('data-nsats-validation-status', ''); summary.setAttribute('role', 'alert'); form.appendChild(summary);
    }
    // The line at the end of the form now carries progress messages only; errors go in the panel at the top.
    summary.textContent = ''; summary.hidden = true;
    summarise(form, errors);
    if (first) first.focus();
    return !first;
  }
  function notify(form, text) {
    var summary = form.querySelector('[data-nsats-validation-status]');
    if (summary) { summary.textContent = text; summary.hidden = !text; }
  }
  function init() { Array.prototype.forEach.call(document.forms, function (f) { if (eligible(f)) f.noValidate = true; }); }
  document.addEventListener('submit', function (event) {
    var form = event.target;
    if (!eligible(form)) return;
    if (form.hasAttribute('data-nsats-checking') || !validate(form)) { event.preventDefault(); event.stopImmediatePropagation(); return; }
    var domains = unchecked(form);
    if (!domains.length) return;
    // Hold the form until the server has answered, then send it again through the normal route.
    event.preventDefault(); event.stopImmediatePropagation();
    var submitter = event.submitter;
    form.setAttribute('data-nsats-checking', '');
    notify(form, 'Checking your email address…');
    Promise.all(domains.map(ask)).then(function () {
      form.removeAttribute('data-nsats-checking');
      notify(form, '');
      if (!validate(form)) return;
      if (form.requestSubmit) form.requestSubmit(submitter && submitter.form === form ? submitter : undefined);
      else {
        // Older browsers: run the page's own submit steps first, then send only if none of them took over.
        var again = new Event('submit', { bubbles: true, cancelable: true });
        if (form.dispatchEvent(again)) HTMLFormElement.prototype.submit.call(form);
      }
    });
  }, true);
  // Tell the visitor as soon as they leave a name or company box.
  document.addEventListener('focusout', function (event) {
    var field = event.target, form = field && field.form;
    if (!form || !eligible(form) || !textRule(field)) return;
    var msg = textMessage(field, field.value.trim());
    if (msg) { clear(field); flag(field, msg); }
  }, true);
  // Tell the visitor as soon as they leave the email box.
  document.addEventListener('focusout', function (event) {
    var field = event.target, form = field && field.form;
    if (!form || field.type !== 'email' || !eligible(form)) return;
    var value = field.value.trim();
    if (!value) return;
    if (!checksDomain(form)) { if (!legacyOK(value)) { clear(field); flag(field, EMAIL_FORMAT); } return; }
    if (!acceptsLegacyAddress(form) && !charsOK(value)) { clear(field); flag(field, EMAIL_CHARS); return; }
    if (acceptsLegacyAddress(form) ? !legacyOK(value) : !emailOK(value)) { clear(field); flag(field, EMAIL_FORMAT); return; }
    var domain = domainOf(value);
    var show = function () { clear(field); flag(field, domainMessage(domain)); };
    if (!endingOK(domain)) { show(); return; }
    ask(domain).then(function (state) { if (state === 'bad' && field.value.trim() === value) show(); });
  }, true);
  ['input', 'change'].forEach(function (type) { document.addEventListener(type, function (event) { clear(event.target); }, true); });
  document.addEventListener('reset', function (event) {
    if (!eligible(event.target)) return;
    Array.prototype.forEach.call(event.target.elements, clear);
    var summary = event.target.querySelector('[data-nsats-validation-status]'); if (summary) summary.hidden = true;
    var panel = event.target.querySelector('[data-nsats-error-summary]'); if (panel) panel.remove();
  });
  window.NSATSValidation = { validate: validate, emailOK: emailOK, endingOK: endingOK };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.addEventListener('pageshow', init);
})();
